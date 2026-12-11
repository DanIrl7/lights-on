import styled from '@emotion/styled'
import { formatWatts } from '../lib/format'
import { formatMinutes } from '../lib/time'
import type { Plan } from '../schemas/api'

const Wrap = styled.section`
  margin-top: ${(p) => p.theme.space(3)};
  font-size: 0.875rem;
  p {
    margin: 0 0 ${(p) => p.theme.space(1)};
  }
  .over {
    color: ${(p) => p.theme.colors.warning};
  }
  .bar {
    position: relative;
    display: flex;
    height: 0.75rem;
    background: ${(p) => p.theme.colors.surface};
    border: 1px solid ${(p) => p.theme.colors.border};
    border-radius: 2px;
  }
  /* Each appliance running is a glowing amber segment; rose when together they're too much. */
  .bar span {
    background: linear-gradient(${(p) => p.theme.colors.accent}, ${(p) => p.theme.colors.accentDeep});
    border-right: 2px solid ${(p) => p.theme.colors.bg};
    box-shadow: 0 0 10px rgb(245 158 11 / 0.4);
  }
  .bar.over span {
    background: ${(p) => p.theme.colors.warning};
    box-shadow: 0 0 10px rgb(251 113 133 / 0.4);
  }
  .limit {
    position: absolute;
    top: -3px;
    bottom: -3px;
    width: 2px;
    background: ${(p) => p.theme.colors.text};
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0 ${(p) => p.theme.space(3)};
    margin: ${(p) => p.theme.space(1)} 0 0;
    padding: 0;
    list-style: none;
    color: ${(p) => p.theme.colors.muted};
  }
`

/**
 * What is drawing power at one time of the day, stacked against the inverter limit. With no time picked it shows
 * the busiest time. The bar is drawn to one scale for the whole day, so it doesn't jump as the time changes.
 */
export function LoadBar({ plan, at }: { plan: Plan; at: number | null }) {
  const busiest = plan.load.reduce((most, span) => (span.watts > most.watts ? span : most), plan.load[0])
  const time = at ?? busiest?.start ?? 0
  const running = plan.tasks.filter((task) => task.start <= time && time < task.start + task.minutes)
  const total = running.reduce((sum, task) => sum + task.appliance.watts, 0)
  const limit = plan.area.inverterLimitWatts
  const over = limit !== null && total > limit
  const scale = Math.max(limit ?? 0, busiest?.watts ?? 0, 1)
  const share = (watts: number) => `${(watts / scale) * 100}%`

  return (
    <Wrap aria-label="Power use">
      <p>
        {at === null && !busiest?.watts ? (
          <strong>Nothing planned to run.</strong>
        ) : (
          <>
            <strong>{at === null ? `Busiest time, ${formatMinutes(time)}` : `At ${formatMinutes(time)}`}:</strong> using{' '}
            {formatWatts(total)}.
          </>
        )}
        {limit !== null && ` Your inverter can run ${formatWatts(limit)}`}
        {limit !== null && (over ? <span className="over">, so that’s too much.</span> : '.')}
      </p>
      <div className={over ? 'bar over' : 'bar'} aria-hidden="true">
        {running.map((task) => (
          <span key={task.id} style={{ width: share(task.appliance.watts) }} />
        ))}
        {limit !== null && <i className="limit" style={{ left: share(limit) }} />}
      </div>
      <ul aria-label="Running then">
        {running.length === 0 ? (
          <li>Nothing running.</li>
        ) : (
          running.map((task) => (
            <li key={task.id}>
              {task.appliance.name} {formatWatts(task.appliance.watts)}
            </li>
          ))
        )}
      </ul>
    </Wrap>
  )
}
