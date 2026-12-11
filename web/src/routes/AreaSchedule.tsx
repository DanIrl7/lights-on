import styled from '@emotion/styled'
import { useState } from 'react'
import { Link, useFetcher, useLoaderData } from 'react-router'
import { ScheduleImport } from '../components/ScheduleImport'
import { dayNames, formatHours, formatWatts } from '../lib/format'
import { formatMinutes, parseTime } from '../lib/time'
import { weekdays, type AreaDetail, type PowerWindow, type Weekday } from '../schemas/api'
import type { areaLoader } from './area.loader'
import type { scheduleAction } from './schedule.action'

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
    vertical-align: top;
    padding: ${(p) => p.theme.space(2)} ${(p) => p.theme.space(3)};
    border-bottom: 1px solid ${(p) => p.theme.colors.surface};
  }
  td:last-of-type {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  ul {
    list-style: none;
    margin: 0 0 ${(p) => p.theme.space(2)};
    padding: 0;
    display: grid;
    gap: ${(p) => p.theme.space(2)};
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${(p) => p.theme.space(2)};
  }
  .error {
    flex-basis: 100%;
    margin: 0;
    color: ${(p) => p.theme.colors.conflict};
    font-size: 0.875rem;
  }
  .none {
    display: block;
    color: ${(p) => p.theme.colors.muted};
    margin-bottom: ${(p) => p.theme.space(2)};
  }
  /* On phones each day is a heading line with its hours, and its times get the full width underneath. */
  ${(p) => p.theme.breakpoints.phone} {
    thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    tbody tr {
      display: grid;
      grid-template-columns: 1fr auto;
      grid-template-areas: 'day hours' 'times times';
      gap: ${(p) => p.theme.space(2)};
      padding: ${(p) => p.theme.space(3)} 0;
      border-bottom: 1px solid ${(p) => p.theme.colors.surface};
    }
    th,
    td {
      display: block;
      padding: 0;
      border: none;
    }
    tbody th {
      grid-area: day;
    }
    td:nth-of-type(1) {
      grid-area: times;
    }
    td:nth-of-type(2) {
      grid-area: hours;
    }
  }
`

const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: ${(p) => p.theme.space(4)};
  margin-top: ${(p) => p.theme.space(4)};
  p {
    margin: 0;
  }
`

/** One editable window. Times stay as the inputs' "HH:MM" text until saved. */
type Row = { key: number; weekday: Weekday; start: string; end: string }

let nextKey = 0
const toRows = (windows: PowerWindow[]): Row[] =>
  // A time input can't show 24:00, so the end of the day appears as 00:00.
  windows.map((w) => ({
    key: nextKey++,
    weekday: w.weekday,
    start: formatMinutes(w.start),
    end: formatMinutes(w.end % 1440),
  }))

const startOf = (row: Row) => parseTime(row.start)
const endOf = (row: Row) => {
  const end = parseTime(row.end)
  return end === 0 ? 1440 : end
}

function ScheduleEditor({
  area,
  fetcher,
}: {
  area: AreaDetail
  fetcher: ReturnType<typeof useFetcher<typeof scheduleAction>>
}) {
  const [rows, setRows] = useState(() => toRows(area.windows))
  // Set by an import; it stays until the imported week is saved.
  const [notice, setNotice] = useState('')
  const errors = fetcher.data?.errors ?? {}
  const saving = fetcher.state !== 'idle'

  const update = (key: number, change: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)))

  const save = () => {
    setNotice('')
    void fetcher.submit(
      { windows: rows.map((row) => ({ weekday: row.weekday, start: startOf(row), end: endOf(row) })) },
      { method: 'put', encType: 'application/json' },
    )
  }

  return (
    <>
      <ScheduleImport
        onUse={(windows) => {
          setRows(toRows(windows))
          setNotice('The times below now come from your pasted schedule. Check them, then save to keep them.')
        }}
      />
      {/* The roles keep it a table for screen readers when phones lay the rows out as blocks. */}
      <Table role="table">
        <caption>
          When you have power on each day of the week. To have power until midnight, end at 00:00 (12:00 AM).
        </caption>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">
              Day
            </th>
            <th scope="col" role="columnheader">
              Power on
            </th>
            <th scope="col" role="columnheader">
              Hours
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {weekdays.map((day) => {
            // Keep each row's index in the full list: the API's errors refer to it.
            const dayRows = rows.map((row, index) => ({ row, index })).filter(({ row }) => row.weekday === day)
            const minutes = dayRows.reduce(
              (sum, { row }) => sum + Math.max(0, (endOf(row) ?? 0) - (startOf(row) ?? 0)),
              0,
            )
            return (
              <tr key={day} role="row">
                <th scope="row" role="rowheader">
                  {dayNames[day]}
                </th>
                <td role="cell">
                  {dayRows.length === 0 ? (
                    <span className="none">No power</span>
                  ) : (
                    <ul>
                      {dayRows.map(({ row, index }, n) => {
                        const label = `${dayNames[day]} power time ${n + 1}`
                        const error = [
                          ...(errors[`windows[${index}]`] ?? []),
                          ...(errors[`windows[${index}].start`] ?? []),
                          ...(errors[`windows[${index}].end`] ?? []),
                        ].join(' ')
                        const errorId = `window-${row.key}-error`
                        const invalid = error !== '' || undefined
                        return (
                          <li key={row.key}>
                            <input
                              type="time"
                              step={900}
                              aria-label={`${label} starts`}
                              value={row.start}
                              onChange={(e) => update(row.key, { start: e.target.value })}
                              aria-invalid={invalid}
                              aria-describedby={invalid && errorId}
                            />
                            <span aria-hidden="true">–</span>
                            <input
                              type="time"
                              step={900}
                              aria-label={`${label} ends`}
                              value={row.end}
                              onChange={(e) => update(row.key, { end: e.target.value })}
                              aria-invalid={invalid}
                              aria-describedby={invalid && errorId}
                            />
                            <button
                              type="button"
                              aria-label={`Remove ${label}`}
                              onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                            >
                              Remove
                            </button>
                            {error && (
                              <p className="error" id={errorId}>
                                {error}
                              </p>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  <button
                    type="button"
                    aria-label={`Add a power time on ${dayNames[day]}`}
                    onClick={() =>
                      setRows((current) => [...current, { key: nextKey++, weekday: day, start: '06:00', end: '10:00' }])
                    }
                  >
                    Add a time
                  </button>
                </td>
                <td role="cell">{formatHours(minutes)}</td>
              </tr>
            )
          })}
        </tbody>
      </Table>
      <Actions>
        <button type="submit" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save schedule'}
        </button>
        <p role="status">{notice || (fetcher.state === 'idle' && fetcher.data?.ok ? 'Schedule saved.' : '')}</p>
      </Actions>
    </>
  )
}

export function AreaSchedule() {
  const { area } = useLoaderData<typeof areaLoader>()
  const fetcher = useFetcher<typeof scheduleAction>()
  return (
    <section aria-labelledby="area-title">
      <p>
        <Link to="/">← All areas</Link>
      </p>
      <title>{`${area.name} weekly schedule · Lights On`}</title>
      <h2 id="area-title">{area.name}</h2>
      <p>
        {area.inverterLimitWatts === null ? 'No inverter.' : `Inverter size: ${formatWatts(area.inverterLimitWatts)}.`}{' '}
        <Link to={`/areas/${area.id}/plan`}>Plan a day here →</Link>
      </p>
      {/* After a save the loader returns the stored, sorted schedule; start the editor over from it. */}
      <ScheduleEditor key={JSON.stringify(area.windows)} area={area} fetcher={fetcher} />
    </section>
  )
}
