import styled from '@emotion/styled'
import { Link, useLoaderData } from 'react-router'
import { formatHours, formatWatts } from '../lib/format'
import { formatMinutes } from '../lib/time'
import { weekdays, type Weekday } from '../schemas/api'
import type { areaLoader } from './area.loader'

const dayNames: Record<Weekday, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
}

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  caption {
    text-align: left;
    color: ${(p) => p.theme.colors.muted};
    padding-bottom: ${(p) => p.theme.space(2)};
  }
  th,
  td {
    text-align: left;
    padding: ${(p) => p.theme.space(2)} ${(p) => p.theme.space(3)};
    border-bottom: 1px solid ${(p) => p.theme.colors.surface};
  }
  td:last-of-type {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
`

export function AreaSchedule() {
  const { area } = useLoaderData<typeof areaLoader>()
  return (
    <section aria-labelledby="area-title">
      <p>
        <Link to="/">← All areas</Link>
      </p>
      <h2 id="area-title">{area.name}</h2>
      <p>
        {area.inverterLimitWatts === null
          ? 'No inverter limit set.'
          : `Inverter limit: ${formatWatts(area.inverterLimitWatts)}.`}
      </p>
      <Table>
        <caption>When the power is on, by weekday</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Power on</th>
            <th scope="col">Hours</th>
          </tr>
        </thead>
        <tbody>
          {weekdays.map((day) => {
            const windows = area.windows.filter((w) => w.weekday === day)
            return (
              <tr key={day}>
                <th scope="row">{dayNames[day]}</th>
                <td>
                  {windows.length === 0
                    ? 'No power'
                    : windows.map((w) => `${formatMinutes(w.start)}–${formatMinutes(w.end)}`).join(', ')}
                </td>
                <td>{formatHours(windows.reduce((sum, w) => sum + w.end - w.start, 0))}</td>
              </tr>
            )
          })}
        </tbody>
      </Table>
    </section>
  )
}
