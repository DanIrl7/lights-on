import styled from '@emotion/styled'
import { useEffect, useId, useRef, useState } from 'react'
import { Form, Link, useFetcher, useFetchers, useLoaderData } from 'react-router'
import { Field } from '../components/Field'
import { RingClock } from '../components/RingClock'
import { addDays, formatDate } from '../lib/date'
import { capitalise, formatWatts, statusText } from '../lib/format'
import { planToIcs } from '../lib/ics'
import { formatMinutes } from '../lib/time'
import { showToast } from '../lib/toast'
import type { Appliance, Plan, Span, Task } from '../schemas/api'
import { restoreFields, type planAction } from './plan.action'
import type { planLoader } from './plan.loader'

const and = new Intl.ListFormat('en-GB', { type: 'conjunction' })
/** "05:00–09:00 and 17:00–21:00" */
const spans = (list: Span[]) => and.format(list.map((s) => `${formatMinutes(s.start)}–${formatMinutes(s.end)}`))

// Previous and next on one line with the date picker under them on phones; all three in a row on wider screens.
const DayNav = styled.nav`
  display: grid;
  grid-template-areas: 'prev next' 'form form';
  align-items: center;
  gap: ${(p) => p.theme.space(3)} ${(p) => p.theme.space(4)};
  > a:first-of-type {
    grid-area: prev;
  }
  > a:last-of-type {
    grid-area: next;
    justify-self: end;
  }
  form {
    grid-area: form;
    display: flex;
    align-items: center;
    gap: ${(p) => p.theme.space(2)};
  }
  ${(p) => p.theme.breakpoints.md} {
    grid-template-areas: 'prev form next';
    justify-content: start;
  }
`

// The ring and the task list side by side on wide screens, the ring on top otherwise.
const PlanGrid = styled.div`
  display: grid;
  /* Lets the clock and table shrink to a phone's width instead of the table's widest row. */
  grid-template-columns: minmax(0, 1fr);
  gap: ${(p) => p.theme.space(6)};
  align-items: start;
  ${(p) => p.theme.breakpoints.lg} {
    grid-template-columns: minmax(20rem, 2fr) 3fr;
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
    padding: ${(p) => p.theme.space(2)};
    border-bottom: 1px solid ${(p) => p.theme.colors.border};
  }
  /* Only the task's name wraps; times, power and status stay on one line. */
  td {
    white-space: nowrap;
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
  .actions {
    display: flex;
    gap: ${(p) => p.theme.space(2)};
  }
  /* On phones each task is a card: its name, then time, power use and status, then its buttons. */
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
      grid-template-columns: auto auto 1fr;
      grid-template-areas: 'name name name' 'time uses power' 'actions actions actions';
      gap: ${(p) => p.theme.space(1)} ${(p) => p.theme.space(3)};
      padding: ${(p) => p.theme.space(3)} 0;
      border-bottom: 1px solid ${(p) => p.theme.colors.border};
    }
    th,
    td {
      display: block;
      padding: 0;
      border: none;
    }
    tbody th {
      grid-area: name;
    }
    td:nth-of-type(1) {
      grid-area: time;
    }
    td:nth-of-type(2) {
      grid-area: uses;
    }
    td:nth-of-type(3) {
      grid-area: power;
    }
    td:nth-of-type(4) {
      grid-area: actions;
      margin-top: ${(p) => p.theme.space(2)};
    }
  }
`

const AddCard = styled.section`
  margin-top: ${(p) => p.theme.space(6)};
  padding: ${(p) => p.theme.space(4)};
  background: ${(p) => p.theme.colors.surface};
  border-radius: ${(p) => p.theme.radius};
  h3 {
    margin-top: 0;
  }
  form {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
    gap: ${(p) => p.theme.space(3)};
    align-items: start;
  }
  .field {
    display: grid;
    gap: ${(p) => p.theme.space(1)};
    label {
      font-weight: 600;
    }
  }
  .error {
    margin: 0;
    color: ${(p) => p.theme.colors.conflict};
    font-size: 0.875rem;
  }
  button {
    grid-column: 1 / -1;
    justify-self: start;
  }
`

function AddTask({ plan, appliances }: { plan: Plan; appliances: Appliance[] }) {
  const fetcher = useFetcher<typeof planAction>()
  const formRef = useRef<HTMLFormElement>(null)
  const id = useId()
  const errors = fetcher.data?.errors
  const busy = fetcher.state !== 'idle'

  useEffect(() => {
    if (fetcher.state === 'idle' && fetcher.data?.ok) formRef.current?.reset()
  }, [fetcher.state, fetcher.data])

  if (appliances.length === 0) {
    return (
      <p>
        To plan a task, first <Link to="/appliances">add an appliance</Link>.
      </p>
    )
  }

  return (
    <AddCard aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`}>Add a task</h3>
      {/* Keyed on the day so the start time defaults to that day's first power window. */}
      <fetcher.Form method="post" ref={formRef} noValidate key={plan.date} aria-labelledby={`${id}-title`}>
        <input type="hidden" name="date" value={plan.date} />
        <div className="field">
          <label htmlFor={`${id}-appliance`}>Appliance</label>
          <select
            id={`${id}-appliance`}
            name="applianceId"
            defaultValue=""
            required
            aria-invalid={errors?.applianceId ? true : undefined}
            aria-describedby={errors?.applianceId ? `${id}-appliance-error` : undefined}
            onChange={(e) => {
              // Start from the appliance's usual run time.
              const chosen = appliances.find((a) => String(a.id) === e.target.value)
              const minutes = e.target.form?.elements.namedItem('minutes')
              if (chosen && minutes instanceof HTMLInputElement) minutes.value = String(chosen.defaultMinutes)
            }}
          >
            <option value="" disabled>
              Choose…
            </option>
            {appliances.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({formatWatts(a.watts)})
              </option>
            ))}
          </select>
          {errors?.applianceId && (
            <p className="error" id={`${id}-appliance-error`}>
              {errors.applianceId.join(' ')}
            </p>
          )}
        </div>
        <Field
          label="Start"
          name="start"
          type="time"
          step={900}
          required
          defaultValue={formatMinutes(plan.powerOn[0]?.start ?? 360)}
          errors={errors?.start}
        />
        <Field
          label="How long (minutes)"
          name="minutes"
          type="number"
          min={15}
          max={1440}
          step={15}
          required
          defaultValue={60}
          errors={errors?.minutes}
        />
        <Field label="Note" name="note" hint="Optional." maxLength={200} errors={errors?.note} />
        <button type="submit" disabled={busy}>
          {busy ? 'Adding…' : 'Add task'}
        </button>
      </fetcher.Form>
    </AddCard>
  )
}

const CalendarCard = styled.div`
  display: grid;
  gap: ${(p) => p.theme.space(1)};
  margin: ${(p) => p.theme.space(4)} 0;
  button {
    justify-self: start;
  }
  p {
    margin: 0;
    color: ${(p) => p.theme.colors.muted};
    font-size: 0.875rem;
  }
`

/** Downloads the day as a calendar file that a phone or computer calendar can open. */
function SaveToCalendar({ plan }: { plan: Plan }) {
  const id = useId()
  const save = () => {
    const file = `lights-on-${plan.date}.ics`
    const url = URL.createObjectURL(new Blob([planToIcs(plan)], { type: 'text/calendar' }))
    const link = document.createElement('a')
    link.href = url
    link.download = file
    link.click()
    // Give the browser time to start the download before letting the file go.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    showToast(`Downloaded ${file}. Open it to add this day to your calendar.`)
  }
  return (
    <CalendarCard>
      <button type="button" onClick={save} aria-describedby={id}>
        Add this day to my calendar
      </button>
      <p id={id}>Saves a file your phone or computer calendar can open, with a reminder 10 minutes before each task.</p>
    </CalendarCard>
  )
}

function DeleteTask({ task }: { task: Task }) {
  const fetcher = useFetcher<typeof planAction>()
  return (
    <fetcher.Form method="post">
      {Object.entries({ id: task.id, start: task.start, minutes: task.minutes, ...restoreFields(task) }).map(
        ([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ),
      )}
      <button
        type="submit"
        name="intent"
        value="delete"
        className="delete"
        disabled={fetcher.state !== 'idle'}
        aria-label={`Remove ${task.appliance.name} at ${formatMinutes(task.start)}`}
      >
        Remove
      </button>
    </fetcher.Form>
  )
}

export function AreaPlan() {
  const { plan, appliances } = useLoaderData<typeof planLoader>()
  const { area, date } = plan
  // A task leaves the ring and the table as soon as Delete is pressed, and comes back if that fails.
  const deleting = useFetchers()
    .filter((f) => f.formData?.get('intent') === 'delete' && f.formAction?.startsWith(`/areas/${area.id}/plan`))
    .map((f) => Number(f.formData?.get('id')))
  const tasks = plan.tasks.filter((task) => !deleting.includes(task.id))

  // The task whose buttons are open under the clock. Change in the list opens them too, and moves focus there.
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const focusPanel = useRef(false)
  const focusPanelButton = () => {
    const first = document.querySelector<HTMLElement>('section[aria-label^="Change "] button')
    first?.closest('section')?.scrollIntoView({ block: 'nearest' })
    first?.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!focusPanel.current) return
    focusPanel.current = false
    focusPanelButton()
  }, [selectedId])
  const change = (id: number) => {
    if (id === selectedId) return focusPanelButton()
    focusPanel.current = true
    setSelectedId(id)
  }

  return (
    <section aria-labelledby="plan-title">
      <p>
        <Link to="/">← All areas</Link>
      </p>
      <title>{`${area.name}, ${formatDate(date)} · Lights On`}</title>
      <h2 id="plan-title">{area.name}</h2>
      <DayNav aria-label="Choose a day">
        <Link to={`?date=${addDays(date, -1)}`}>← Previous day</Link>
        <Form method="get">
          <label htmlFor="plan-date">Day</label>
          <input id="plan-date" type="date" name="date" defaultValue={date} key={date} required />
          <button type="submit" className="quiet">
            Show
          </button>
        </Form>
        <Link to={`?date=${addDays(date, 1)}`}>Next day →</Link>
      </DayNav>

      <h3>{formatDate(date)}</h3>
      <p>
        {plan.powerOn.length === 0 ? 'No power all day.' : `Power on ${spans(plan.powerOn)}.`}{' '}
        <Link to={`/areas/${area.id}/schedule`}>Change the power times</Link>
      </p>
      {area.inverterLimitWatts !== null && plan.overLimit.length > 0 && (
        <Warning>
          Too much running at once {spans(plan.overLimit)}: more than the {formatWatts(area.inverterLimitWatts)} your
          inverter can run.
        </Warning>
      )}

      <PlanGrid>
        <RingClock plan={{ ...plan, tasks }} selectedId={selectedId} onSelect={setSelectedId} />
        <div>
          {tasks.length === 0 ? (
            <p>Nothing planned for this day yet. Add a task below, then move it around the clock.</p>
          ) : (
            // The roles keep it a table for screen readers when phones show the rows as cards.
            <Table role="table">
              <caption>Tasks</caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" role="columnheader">
                    Task
                  </th>
                  <th scope="col" role="columnheader">
                    Time
                  </th>
                  <th scope="col" role="columnheader">
                    Uses
                  </th>
                  <th scope="col" role="columnheader">
                    Power
                  </th>
                  <th scope="col" role="columnheader">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {tasks.map((task) => (
                  <tr key={task.id} role="row">
                    <th scope="row" role="rowheader">
                      {task.appliance.name}
                      {task.note && <span className="note">{task.note}</span>}
                    </th>
                    <td role="cell">
                      {formatMinutes(task.start)}–{formatMinutes(task.start + task.minutes)}
                    </td>
                    <td role="cell">{formatWatts(task.appliance.watts)}</td>
                    <td role="cell" className={task.status}>
                      {capitalise(statusText(task.status, task.outageMinutes))}
                    </td>
                    <td role="cell">
                      <div className="actions">
                        <button
                          type="button"
                          aria-label={`Change ${task.appliance.name} at ${formatMinutes(task.start)}`}
                          onClick={() => change(task.id)}
                        >
                          Change
                        </button>
                        <DeleteTask task={task} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <SaveToCalendar plan={{ ...plan, tasks }} />
          <AddTask plan={plan} appliances={appliances} />
        </div>
      </PlanGrid>
    </section>
  )
}
