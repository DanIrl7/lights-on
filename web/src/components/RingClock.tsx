import { useTheme } from '@emotion/react'
import styled from '@emotion/styled'
import { memo, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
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
}

/** One task on the ring: a slider whose value is its start time. */
function TaskArc({ task, inner, outer, powerOn, helpId, announce, onDelete, onProbe }: TaskArcProps) {
  const { colors } = useTheme()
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
    }
  }, [fetcher.state, fetcher.data, announce, name, task])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const onKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const step = STEPS[e.key]
    let next: Placement
    if (step && e.shiftKey) next = resizeBy(shown, step)
    else if (step) next = moveBy(shown, step)
    else if (e.key === 'PageUp' || e.key === 'PageDown') next = moveBy(shown, e.key === 'PageUp' ? 60 : -60)
    else if (e.key === 'Home' || e.key === 'End') next = moveBy(shown, e.key === 'End' ? DAY : -DAY)
    else if (e.key.toLowerCase() === 's') {
      e.preventDefault()
      announce(`Finding a time with power for ${name}…`)
      send('suggest', shown)
      return
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      onDelete()
      send('delete', shown)
      return
    } else return

    e.preventDefault()
    setDraft(next)
    onProbe(next.start)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => send('move', next), SAVE_DELAY)
  }

  const handle = pointAt(shown.start + shown.minutes, (inner + outer) / 2)

  return (
    <g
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
        className="arc"
        d={arcPath(shown.start, shown.start + shown.minutes, inner, outer)}
        fill={status === 'ok' ? colors.task : colors.conflict}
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
  )
}

/**
 * The day as a 24-hour ring: midnight at the top, power windows around the outside, tasks inside. Each task is a
 * slider that the keyboard can move; the task table next to it carries the same information as text.
 */
export function RingClock({ plan }: { plan: Plan }) {
  const { colors } = useTheme()
  const svgRef = useRef<SVGSVGElement>(null)
  const helpId = useId()
  const [message, setMessage] = useState('')
  // The time the load bar shows: under the pointer, or where the focused task starts.
  const [probe, setProbe] = useState<number | null>(null)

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
        <g aria-hidden="true">
          {plan.outages.map((span) => (
            <path key={`outage-${span.start}`} d={arcPath(span.start, span.end, ...POWER)} fill={colors.outage} />
          ))}
          {plan.powerOn.map((span) => (
            <path key={`power-${span.start}`} d={arcPath(span.start, span.end, ...POWER)} fill={colors.powerOn} />
          ))}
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
              onDelete={() => svgRef.current?.focus()}
              onProbe={setProbe}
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
      <LoadBar plan={plan} at={probe} />
      <Help id={helpId}>
        Drag a task around the clock to move it, or drag the dot at its end to change how long it runs. With a keyboard,
        Tab to a task, then <kbd>←</kbd> <kbd>→</kbd> move it, <kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> change its
        length, <kbd>S</kbd> finds a time with power and <kbd>Delete</kbd> removes it.
      </Help>
      <p role="status" className="visually-hidden">
        {message}
      </p>
      <Legend aria-label="Key">
        <li>
          <span style={{ background: colors.powerOn }} />
          Power on
        </li>
        <li>
          <span style={{ background: colors.outage }} />
          Power off
        </li>
        <li>
          <span style={{ background: colors.task }} />
          Task
        </li>
        <li>
          <span style={{ background: colors.conflict }} />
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
