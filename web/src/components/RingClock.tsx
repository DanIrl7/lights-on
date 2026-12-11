import { useTheme } from '@emotion/react'
import styled from '@emotion/styled'
import { memo, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { useFetcher } from 'react-router'
import { formatWeekday } from '../lib/date'
import { capitalise, formatHours, statusText } from '../lib/format'
import {
  arcPath,
  conflictOf,
  DAY,
  lanes,
  minutesAt,
  moveBy,
  pointAt,
  resizeBy,
  STEP,
  turnBetween,
  type Placement,
} from '../lib/ring'
import { formatMinutes } from '../lib/time'
import { LoadBar } from './LoadBar'
import { restoreFields, type planAction } from '../routes/plan.action'
import type { Plan, Span, Task } from '../schemas/api'

// Radii in viewBox units, from the outside in: hour labels, ticks, the power band, the over-limit band, then task
// lanes down to the centre text.
const LABELS = 208
const TICKS = 186
const POWER = [160, 182] as const
const OVER_LIMIT = [150, 156] as const
const LANES = [60, 144] as const
const LANE_GAP = 4

/** Keys move a task right away; the API hears about it once they pause, so a held arrow key is one request. */
const SAVE_DELAY = 400
const STEPS: Record<string, number> = { ArrowRight: STEP, ArrowUp: STEP, ArrowLeft: -STEP, ArrowDown: -STEP }

const Svg = styled.svg`
  display: block;
  width: 100%;
  max-width: 28rem;
  margin: 0 auto;
  text {
    fill: ${(p) => p.theme.colors.muted};
    font-size: 12px;
  }
  .weekday,
  .readout .name {
    fill: ${(p) => p.theme.colors.text};
    font-size: 16px;
    font-weight: 600;
  }
  .readout .partial,
  .readout .outage {
    fill: ${(p) => p.theme.colors.conflict};
  }
  [role='slider'] {
    cursor: grab;
    outline: none;
    /* Dragging a task must not scroll the page on a touch screen. */
    touch-action: none;
    user-select: none;
  }
  .handle {
    cursor: ew-resize;
    fill: ${(p) => p.theme.colors.text};
    stroke: ${(p) => p.theme.colors.bg};
    stroke-width: 2px;
    opacity: 0;
  }
  [role='slider']:hover .handle,
  [role='slider']:focus .handle {
    opacity: 1;
  }
  /* A task with no power for some of it is unlit: dark, with a dashed red edge. */
  .unlit {
    stroke: ${(p) => p.theme.colors.conflict};
    stroke-width: 2px;
    stroke-dasharray: 5 3;
  }
  .selected .arc {
    stroke: ${(p) => p.theme.colors.text};
    stroke-width: 2px;
  }
  .selected .handle {
    opacity: 1;
  }
  [role='slider']:focus .arc {
    stroke: ${(p) => p.theme.colors.focus};
    stroke-width: 3px;
  }
  /* The focused task's details replace the day summary in the middle. */
  .readout {
    display: none;
    pointer-events: none;
  }
  [role='slider']:focus .readout {
    display: inline;
  }
  &:has([role='slider']:focus) .summary {
    display: none;
  }
`

const Panel = styled.section`
  margin-top: ${(p) => p.theme.space(3)};
  padding: ${(p) => p.theme.space(3)} ${(p) => p.theme.space(4)};
  ${(p) => p.theme.card}
  border-left: 4px solid ${(p) => p.theme.colors.accent};
  h3 {
    margin: 0;
    font-size: 1rem;
  }
  p {
    margin: ${(p) => p.theme.space(1)} 0 0;
  }
  .ok {
    color: ${(p) => p.theme.colors.powerOn};
  }
  .partial,
  .outage {
    color: ${(p) => p.theme.colors.conflict};
  }
  .buttons {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: ${(p) => p.theme.space(2)};
    margin-top: ${(p) => p.theme.space(3)};
  }
  /* Big enough to hit with a thumb. */
  .buttons button {
    min-height: 44px;
  }
  .wide {
    grid-column: 1 / -1;
  }
  .said {
    color: ${(p) => p.theme.colors.muted};
    font-size: 0.875rem;
  }
`

const Help = styled.p`
  margin: ${(p) => p.theme.space(3)} 0 0;
  color: ${(p) => p.theme.colors.muted};
  font-size: 0.875rem;
  text-align: center;
  kbd {
    font-family: inherit;
    font-weight: 600;
    color: ${(p) => p.theme.colors.text};
  }
`

const Legend = styled.ul`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: ${(p) => p.theme.space(1)} ${(p) => p.theme.space(4)};
  margin: ${(p) => p.theme.space(3)} 0 0;
  padding: 0;
  list-style: none;
  font-size: 0.875rem;
  color: ${(p) => p.theme.colors.muted};
  span {
    display: inline-block;
    width: 0.75rem;
    height: 0.75rem;
    margin-right: ${(p) => p.theme.space(1)};
    border-radius: 2px;
    vertical-align: -1px;
  }
  .power {
    background: linear-gradient(${(p) => p.theme.colors.powerOn}, ${(p) => p.theme.colors.accent});
    box-shadow: 0 0 6px rgb(252 211 77 / 0.5);
  }
  .task {
    background: linear-gradient(${(p) => p.theme.colors.accent}, ${(p) => p.theme.colors.accentDeep});
    box-shadow: 0 0 6px rgb(245 158 11 / 0.5);
  }
  .unlit {
    background: rgb(248 113 113 / 0.18);
    border: 1px dashed ${(p) => p.theme.colors.conflict};
  }
`

/** The time under the pointer: its angle around the centre of the ring, whatever size the ring is drawn at. */
function pointerMinutes(e: PointerEvent<SVGElement>): number {
  const box = (e.currentTarget.ownerSVGElement ?? e.currentTarget).getBoundingClientRect()
  return minutesAt({ x: e.clientX - box.left - box.width / 2, y: e.clientY - box.top - box.height / 2 })
}

const between = ({ start, minutes }: Placement, separator = '–') =>
  `${formatMinutes(start)}${separator}${formatMinutes(start + minutes)}`

/** Ticks every 15 minutes and labels every 3 hours. Never changes, so it never re-renders as the pointer moves. */
const Dial = memo(function Dial() {
  const { colors } = useTheme()
  return (
    <>
      {Array.from({ length: DAY / STEP }, (_, i) => {
        const minutes = i * STEP
        const hour = minutes % 60 === 0
        const from = pointAt(minutes, TICKS)
        const to = pointAt(minutes, TICKS + (hour ? 10 : 4))
        return (
          <line
            key={minutes}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke={hour ? colors.text : colors.muted}
            strokeWidth={hour ? 2 : 1}
          />
        )
      })}
      {Array.from({ length: 8 }, (_, i) => {
        const { x, y } = pointAt(i * 180, LABELS)
        return (
          <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="central">
            {String(i * 3).padStart(2, '0')}
          </text>
        )
      })}
    </>
  )
})

type TaskArcProps = {
  task: Task
  inner: number
  outer: number
  powerOn: Span[]
  helpId: string
  announce: (message: string) => void
  onDelete: () => void
  /** Tells the load bar which time to show: where this task starts while it is focused. */
  onProbe: (minutes: number | null) => void
  /** Whether its panel of buttons is open, and where that panel goes. */
  selected: boolean
  panel: HTMLElement | null
  onSelect: () => void
  onClose: () => void
  /** The last thing said about this task, shown in its panel too. */
  message: string
}

/** One task on the ring: a slider whose value is its start time. */
function TaskArc(props: TaskArcProps) {
  const { task, inner, outer, powerOn, helpId, announce, onDelete, onProbe } = props
  const { selected, panel, onSelect, onClose, message } = props
  const { colors } = useTheme()
  const arcRef = useRef<SVGGElement>(null)
  const focusPanel = useRef(false)
  const fetcher = useFetcher<typeof planAction>()
  const [draft, setDraft] = useState<Placement | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const handled = useRef<unknown>(undefined)
  const name = task.appliance.name

  // Show an unsaved move first, then one on its way to the API, then what the API last said.
  const sent = fetcher.formData
  const intent = sent?.get('intent')
  const sending =
    sent && intent !== 'delete' ? { start: Number(sent.get('start')), minutes: Number(sent.get('minutes')) } : null
  const shown = draft ?? sending ?? task
  const { status, outageMinutes } = draft || sending ? conflictOf(shown, powerOn) : task

  const send = (intent: 'move' | 'suggest' | 'delete', placement: Placement) => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    // A delete also says what the task was, so it can be put back.
    const restore = intent === 'delete' ? restoreFields(task) : {}
    void fetcher.submit({ intent, id: task.id, ...restore, ...placement }, { method: 'post' })
  }

  // Dragging: the arc moves the task, the handle at its end resizes it. The pointer's angle gives a time; adding up
  // the short way round between readings lets a drag cross midnight without jumping.
  const drag = useRef<{ resize: boolean; origin: Placement; last: number; turned: number } | null>(null)
  const dragged = ({ resize, origin, turned }: NonNullable<typeof drag.current>) =>
    resize ? resizeBy(origin, turned) : moveBy(origin, turned)

  const onPointerDown = (resize: boolean) => (e: PointerEvent<SVGElement>) => {
    if (e.button !== 0) return
    onSelect()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    drag.current = { resize, origin: shown, last: pointerMinutes(e), turned: 0 }
  }
  const onPointerMove = (e: PointerEvent<SVGElement>) => {
    const current = drag.current
    if (!current) return
    const now = pointerMinutes(e)
    current.turned += turnBetween(current.last, now)
    current.last = now
    setDraft(dragged(current))
  }
  const onPointerUp = () => {
    const current = drag.current
    drag.current = null
    if (current && current.turned !== 0) send('move', dragged(current))
  }

  // Once a save is back (and the plan reloaded), the API's answer replaces the draft: that is the rollback when it
  // failed. A newer move still waiting to be sent keeps its draft.
  useEffect(() => {
    const result = fetcher.data
    if (fetcher.state !== 'idle' || !result || result === handled.current || timer.current !== undefined) return
    handled.current = result
    setDraft(null)
    if (result.errors) {
      announce(
        `${name} couldn’t be moved. ${Object.values(result.errors).flat().join(' ')} It stays at ${between(task, ' to ')}.`,
      )
    } else if (result.suggested) {
      const { suggested } = result
      announce(
        `${name} moved to ${between(suggested, ' to ')}, ${statusText(suggested.status, suggested.outageMinutes)}.`,
      )
      // The power-use bar follows the task to its new time, as it does for other moves.
      onProbe(suggested.start)
    }
  }, [fetcher.state, fetcher.data, announce, name, task, onProbe])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  // Opened from the keyboard: start on the panel's first button.
  useEffect(() => {
    if (!selected || !focusPanel.current) return
    focusPanel.current = false
    panel?.querySelector('button')?.focus()
  }, [selected, panel])

  /** Shows a move at once and saves it after a pause, so several quick steps are sent as one. */
  const stage = (next: Placement) => {
    setDraft(next)
    onProbe(next.start)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => send('move', next), SAVE_DELAY)
  }
  const suggest = () => {
    announce(`Finding a time with power for ${name}…`)
    send('suggest', shown)
  }
  const remove = () => {
    onDelete()
    send('delete', shown)
  }
  const close = () => {
    onClose()
    arcRef.current?.focus()
  }
  /** A panel button: a move like a key press, said out loud, since focus stays on the button. */
  const press = (next: Placement) => {
    stage(next)
    const conflict = conflictOf(next, powerOn)
    announce(`${name}, ${between(next, ' to ')}, ${statusText(conflict.status, conflict.outageMinutes)}.`)
  }

  const onKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Escape' && selected) return close()
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      focusPanel.current = true
      onSelect()
      return
    }
    const step = STEPS[e.key]
    let next: Placement
    if (step && e.shiftKey) next = resizeBy(shown, step)
    else if (step) next = moveBy(shown, step)
    else if (e.key === 'PageUp' || e.key === 'PageDown') next = moveBy(shown, e.key === 'PageUp' ? 60 : -60)
    else if (e.key === 'Home' || e.key === 'End') next = moveBy(shown, e.key === 'End' ? DAY : -DAY)
    else if (e.key.toLowerCase() === 's') {
      e.preventDefault()
      suggest()
      return
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      remove()
      return
    } else return

    e.preventDefault()
    stage(next)
  }

  const handle = pointAt(shown.start + shown.minutes, (inner + outer) / 2)
  const finding = fetcher.state !== 'idle' && intent === 'suggest'

  return (
    <>
      <g
        ref={arcRef}
        className={selected ? 'selected' : undefined}
        role="slider"
        tabIndex={0}
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={DAY - shown.minutes}
        aria-valuenow={shown.start}
        aria-valuetext={`${between(shown, ' to ')}, ${statusText(status, outageMinutes)}`}
        aria-describedby={helpId}
        onKeyDown={onKeyDown}
        onFocus={() => onProbe(shown.start)}
        onBlur={() => {
          onProbe(null)
          // Leaving the task saves a waiting move straight away.
          if (timer.current !== undefined && draft) send('move', draft)
        }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <path
          className={status === 'ok' ? 'arc' : 'arc unlit'}
          d={arcPath(shown.start, shown.start + shown.minutes, inner, outer)}
          fill={status === 'ok' ? 'url(#ring-task)' : colors.conflict}
          fillOpacity={status === 'ok' ? undefined : 0.18}
          filter={status === 'ok' ? 'url(#ring-glow)' : undefined}
          onPointerDown={onPointerDown(false)}
        />
        <circle className="handle" cx={handle.x} cy={handle.y} r={7} onPointerDown={onPointerDown(true)} />
        <g className="readout" aria-hidden="true">
          <text className="name" y={-16} textAnchor="middle">
            {name}
          </text>
          <text y={4} textAnchor="middle">
            {between(shown)}
          </text>
          <text className={status} y={22} textAnchor="middle">
            {capitalise(statusText(status, outageMinutes))}
          </text>
        </g>
      </g>
      {selected &&
        panel &&
        createPortal(
          <Panel aria-label={`Change ${name}`} onKeyDown={(e) => e.key === 'Escape' && close()}>
            <h3>{name}</h3>
            <p>
              {between(shown)} · <span className={status}>{capitalise(statusText(status, outageMinutes))}</span>
            </p>
            <div className="buttons">
              <button type="button" onClick={() => press(moveBy(shown, -STEP))}>
                ← 15 min earlier
              </button>
              <button type="button" onClick={() => press(moveBy(shown, STEP))}>
                15 min later →
              </button>
              <button type="button" onClick={() => press(resizeBy(shown, -STEP))}>
                − 15 min shorter
              </button>
              <button type="button" onClick={() => press(resizeBy(shown, STEP))}>
                + 15 min longer
              </button>
              <button type="button" className="wide" disabled={finding} onClick={suggest}>
                {finding ? 'Finding a time…' : 'Find a time with power'}
              </button>
              <button type="button" className="delete" onClick={remove}>
                Remove
              </button>
              <button type="button" onClick={close}>
                Done
              </button>
            </div>
            {/* Screen readers already heard it from the clock's status line. */}
            {message && (
              <p className="said" aria-hidden="true">
                {message}
              </p>
            )}
          </Panel>,
          panel,
        )}
    </>
  )
}

/**
 * The day as a 24-hour ring: midnight at the top, power windows around the outside, tasks inside. Each task is a
 * slider that the keyboard can move; the task table next to it carries the same information as text.
 */
type RingClockProps = {
  plan: Plan
  /** The task whose buttons are open under the clock. */
  selectedId: number | null
  onSelect: (id: number | null) => void
}

export function RingClock({ plan, selectedId, onSelect }: RingClockProps) {
  const { colors } = useTheme()
  const svgRef = useRef<SVGSVGElement>(null)
  const helpId = useId()
  const [message, setMessage] = useState('')
  // The time the load bar shows: under the pointer, or where the focused task starts.
  const [probe, setProbe] = useState<number | null>(null)
  // Where the selected task's buttons go.
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)

  // Creation order, not time order: a task moved past another must not move in the DOM, or it would lose focus.
  const tasks = [...plan.tasks].sort((a, b) => a.id - b.id)
  const laneOf = lanes(tasks)
  const laneCount = Math.max(1, ...laneOf.map((lane) => lane + 1))
  const laneWidth = Math.min(24, (LANES[1] - LANES[0] - LANE_GAP * (laneCount - 1)) / laneCount)
  const powerMinutes = plan.powerOn.reduce((sum, span) => sum + span.end - span.start, 0)
  const count = tasks.length === 1 ? '1 task' : `${tasks.length} tasks`

  return (
    <figure style={{ margin: 0 }}>
      <Svg
        ref={svgRef}
        viewBox="-220 -220 440 440"
        role="group"
        aria-label={`24-hour clock: ${formatHours(powerMinutes)} of power, ${count}`}
        tabIndex={-1}
        onPointerMove={(e) => setProbe(pointerMinutes(e))}
        onPointerLeave={() => setProbe(null)}
      >
        {/* Fixed ids: there is one clock per page. */}
        <defs>
          <radialGradient id="ring-ambient">
            <stop offset="0" stopColor={colors.accent} stopOpacity={0.12} />
            <stop offset="1" stopColor={colors.accent} stopOpacity={0} />
          </radialGradient>
          <linearGradient id="ring-power" gradientUnits="userSpaceOnUse" x1="0" y1="-182" x2="0" y2="182">
            <stop offset="0" stopColor={colors.powerOn} />
            <stop offset="1" stopColor={colors.accent} />
          </linearGradient>
          <linearGradient id="ring-task" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={colors.accent} />
            <stop offset="1" stopColor={colors.accentDeep} />
          </linearGradient>
          {/* A soft glow in the shape's own colour. The whole clock is the region, so thin arcs aren't clipped. */}
          <filter id="ring-glow" filterUnits="userSpaceOnUse" x="-220" y="-220" width="440" height="440">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g aria-hidden="true">
          <circle r={POWER[0]} fill="url(#ring-ambient)" />
          {plan.outages.map((span) => (
            <path key={`outage-${span.start}`} d={arcPath(span.start, span.end, ...POWER)} fill={colors.outage} />
          ))}
          <g filter="url(#ring-glow)">
            {plan.powerOn.map((span) => (
              <path key={`power-${span.start}`} d={arcPath(span.start, span.end, ...POWER)} fill="url(#ring-power)" />
            ))}
          </g>
          {plan.overLimit.map((span) => (
            <path key={`over-${span.start}`} d={arcPath(span.start, span.end, ...OVER_LIMIT)} fill={colors.warning} />
          ))}
          <Dial />
        </g>

        {tasks.map((task, i) => {
          const outer = LANES[1] - laneOf[i] * (laneWidth + LANE_GAP)
          return (
            <TaskArc
              key={task.id}
              task={task}
              inner={outer - laneWidth}
              outer={outer}
              powerOn={plan.powerOn}
              helpId={helpId}
              announce={setMessage}
              onDelete={() => {
                onSelect(null)
                svgRef.current?.focus()
              }}
              onProbe={setProbe}
              selected={selectedId === task.id}
              panel={panel}
              onSelect={() => {
                if (selectedId === task.id) return
                onSelect(task.id)
                setMessage('')
              }}
              onClose={() => onSelect(null)}
              message={selectedId === task.id ? message : ''}
            />
          )
        })}

        <g className="summary" aria-hidden="true">
          <text className="weekday" y={-6} textAnchor="middle">
            {formatWeekday(plan.date)}
          </text>
          <text y={16} textAnchor="middle">
            {formatHours(powerMinutes)} of power
          </text>
        </g>
      </Svg>
      <div ref={setPanel} />
      <LoadBar plan={plan} at={probe} />
      <Help id={helpId}>
        Tap or click a task to change it, or drag it around the clock. With a keyboard, Tab to a task and press{' '}
        <kbd>Enter</kbd> for its buttons, or use <kbd>←</kbd> <kbd>→</kbd> to move it, <kbd>Shift</kbd> + <kbd>←</kbd>{' '}
        <kbd>→</kbd> to change its length, <kbd>S</kbd> to find a time with power and <kbd>Delete</kbd> to remove it.
      </Help>
      <p role="status" className="visually-hidden">
        {message}
      </p>
      <Legend aria-label="Key">
        <li>
          <span className="power" />
          Power on
        </li>
        <li>
          <span style={{ background: colors.outage }} />
          Power off
        </li>
        <li>
          <span className="task" />
          Task
        </li>
        <li>
          <span className="unlit" />
          Task without power
        </li>
        <li>
          <span style={{ background: colors.warning }} />
          Too much at once
        </li>
      </Legend>
    </figure>
  )
}
