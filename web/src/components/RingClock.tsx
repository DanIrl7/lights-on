import { useTheme } from '@emotion/react'
import styled from '@emotion/styled'
import { formatWeekday } from '../lib/date'
import { formatHours } from '../lib/format'
import { arcPath, DAY, lanes, pointAt, STEP } from '../lib/ring'
import type { Plan } from '../schemas/api'

// Radii in viewBox units, from the outside in: hour labels, ticks, the power band, the over-limit band, then task
// lanes down to the centre text.
const LABELS = 208
const TICKS = 186
const POWER = [160, 182] as const
const OVER_LIMIT = [150, 156] as const
const LANES = [60, 144] as const
const LANE_GAP = 4

const Svg = styled.svg`
  display: block;
  width: 100%;
  max-width: 28rem;
  margin: 0 auto;
  text {
    fill: ${(p) => p.theme.colors.muted};
    font-size: 12px;
  }
  .weekday {
    fill: ${(p) => p.theme.colors.text};
    font-size: 18px;
    font-weight: 600;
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

/**
 * The day as a 24-hour ring: midnight at the top, power windows around the outside, tasks inside. It is a picture
 * of the task table next to it, which carries the same information as text.
 */
export function RingClock({ plan }: { plan: Plan }) {
  const { colors } = useTheme()
  const laneOf = lanes(plan.tasks)
  const laneCount = Math.max(1, ...laneOf.map((lane) => lane + 1))
  const laneWidth = Math.min(24, (LANES[1] - LANES[0] - LANE_GAP * (laneCount - 1)) / laneCount)
  const powerMinutes = plan.powerOn.reduce((sum, span) => sum + span.end - span.start, 0)
  const tasks = plan.tasks.length === 1 ? '1 task' : `${plan.tasks.length} tasks`

  return (
    <figure style={{ margin: 0 }}>
      <Svg
        viewBox="-220 -220 440 440"
        role="img"
        aria-label={`24-hour clock: ${formatHours(powerMinutes)} of power, ${tasks}`}
      >
        {plan.outages.map((span) => (
          <path key={`outage-${span.start}`} d={arcPath(span.start, span.end, ...POWER)} fill={colors.outage} />
        ))}
        {plan.powerOn.map((span) => (
          <path key={`power-${span.start}`} d={arcPath(span.start, span.end, ...POWER)} fill={colors.powerOn} />
        ))}
        {plan.overLimit.map((span) => (
          <path key={`over-${span.start}`} d={arcPath(span.start, span.end, ...OVER_LIMIT)} fill={colors.warning} />
        ))}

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

        {plan.tasks.map((task, i) => {
          const outer = LANES[1] - laneOf[i] * (laneWidth + LANE_GAP)
          return (
            <path
              key={task.id}
              d={arcPath(task.start, task.start + task.minutes, outer - laneWidth, outer)}
              fill={task.status === 'ok' ? colors.task : colors.conflict}
            />
          )
        })}

        <text className="weekday" y={-6} textAnchor="middle">
          {formatWeekday(plan.date)}
        </text>
        <text y={16} textAnchor="middle">
          {formatHours(powerMinutes)} of power
        </text>
      </Svg>
      <Legend aria-label="Key">
        <li>
          <span style={{ background: colors.powerOn }} />
          Power on
        </li>
        <li>
          <span style={{ background: colors.outage }} />
          Outage
        </li>
        <li>
          <span style={{ background: colors.task }} />
          Task
        </li>
        <li>
          <span style={{ background: colors.conflict }} />
          Task in an outage
        </li>
        <li>
          <span style={{ background: colors.warning }} />
          Over the inverter limit
        </li>
      </Legend>
    </figure>
  )
}
