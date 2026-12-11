import styled from '@emotion/styled'
import { Form, Link, useLoaderData } from 'react-router'
import { addDays, formatDate } from '../lib/date'
import { formatWatts, statusText } from '../lib/format'
import { formatMinutes } from '../lib/time'
import type { Span } from '../schemas/api'
import type { planLoader } from './plan.loader'

const spans = (list: Span[]) => list.map((s) => `${formatMinutes(s.start)}–${formatMinutes(s.end)}`).join(', ')
const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const DayNav = styled.nav`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${(p) => p.theme.space(4)};
  form {
    display: flex;
    align-items: center;
    gap: ${(p) => p.theme.space(2)};
  }
`

const Warning = styled.p`
  color: ${(p) => p.theme.colors.warning};
`

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  caption {
    text-align: left;
    font-weight: 600;
    margin-bottom: ${(p) => p.theme.space(2)};
  }
  th,
  td {
    text-align: left;
    padding: ${(p) => p.theme.space(2)} ${(p) => p.theme.space(3)};
    border-bottom: 1px solid ${(p) => p.theme.colors.surface};
  }
  .note {
    display: block;
    color: ${(p) => p.theme.colors.muted};
    font-size: 0.875rem;
  }
  .ok {
    color: ${(p) => p.theme.colors.powerOn};
  }
  .partial,
  .outage {
    color: ${(p) => p.theme.colors.conflict};
  }
`

export function AreaPlan() {
  const { plan } = useLoaderData<typeof planLoader>()
  const { area, date } = plan

  return (
    <section aria-labelledby="plan-title">
      <p>
        <Link to="/">← All areas</Link>
      </p>
      <h2 id="plan-title">{area.name}</h2>
      <DayNav aria-label="Choose a day">
        <Link to={`?date=${addDays(date, -1)}`}>← Previous day</Link>
        <Form method="get">
          <label htmlFor="plan-date">Day</label>
          <input id="plan-date" type="date" name="date" defaultValue={date} key={date} required />
          <button type="submit">Show</button>
        </Form>
        <Link to={`?date=${addDays(date, 1)}`}>Next day →</Link>
      </DayNav>

      <h3>{formatDate(date)}</h3>
      <p>
        {plan.powerOn.length === 0 ? 'No power all day.' : `Power on ${spans(plan.powerOn)}.`}{' '}
        <Link to={`/areas/${area.id}/schedule`}>Edit the weekly schedule</Link>
      </p>
      {area.inverterLimitWatts !== null && plan.overLimit.length > 0 && (
        <Warning>
          Over the {formatWatts(area.inverterLimitWatts)} inverter limit {spans(plan.overLimit)}.
        </Warning>
      )}

      {plan.tasks.length === 0 ? (
        <p>No tasks planned for this day.</p>
      ) : (
        <Table>
          <caption>Tasks</caption>
          <thead>
            <tr>
              <th scope="col">Task</th>
              <th scope="col">Time</th>
              <th scope="col">Draw</th>
              <th scope="col">Power</th>
            </tr>
          </thead>
          <tbody>
            {plan.tasks.map((task) => (
              <tr key={task.id}>
                <th scope="row">
                  {task.appliance.name}
                  {task.note && <span className="note">{task.note}</span>}
                </th>
                <td>
                  {formatMinutes(task.start)}–{formatMinutes(task.start + task.minutes)}
                </td>
                <td>{formatWatts(task.appliance.watts)}</td>
                <td className={task.status}>{capitalise(statusText(task.status, task.outageMinutes))}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </section>
  )
}
