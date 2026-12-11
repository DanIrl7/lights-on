import styled from '@emotion/styled'
import type { ReactNode } from 'react'
import { Form, Link, useActionData, useLoaderData, useNavigation } from 'react-router'
import { Field } from '../components/Field'
import { formatWatts } from '../lib/format'
import type { homeAction } from './home.action'
import type { homeLoader } from './home.loader'

const AreaList = styled.ul`
  list-style: none;
  padding: 0;
  display: grid;
  gap: ${(p) => p.theme.space(2)};
  li {
    display: flex;
    justify-content: space-between;
    gap: ${(p) => p.theme.space(4)};
    padding: ${(p) => p.theme.space(3)} ${(p) => p.theme.space(4)};
    ${(p) => p.theme.card}
    transition:
      border-color 0.15s,
      box-shadow 0.15s;
  }
  /* The area you point at, or Tab to, lights up. */
  li:hover,
  li:focus-within {
    border-color: rgb(245 158 11 / 0.6);
    box-shadow:
      0 10px 30px rgb(0 0 0 / 0.35),
      0 0 20px rgb(245 158 11 / 0.12);
  }
  a {
    color: inherit;
    font-weight: 600;
  }
`

const Guide = styled.details`
  margin: ${(p) => p.theme.space(4)} 0 ${(p) => p.theme.space(6)};
  padding: ${(p) => p.theme.space(3)} ${(p) => p.theme.space(4)};
  ${(p) => p.theme.card}
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  ol {
    display: grid;
    gap: ${(p) => p.theme.space(2)};
    margin: ${(p) => p.theme.space(3)} 0 0;
  }
  .done {
    color: ${(p) => p.theme.colors.muted};
  }
  .tick {
    color: ${(p) => p.theme.colors.powerOn};
    font-weight: 600;
  }
`

const Muted = styled.span`
  color: ${(p) => p.theme.colors.muted};
`

const AddForm = styled(Form)`
  display: grid;
  gap: ${(p) => p.theme.space(3)};
  max-width: 28rem;
  margin-top: ${(p) => p.theme.space(8)};
  h3 {
    margin: 0;
  }
  button {
    justify-self: start;
  }
`

function Step({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <li className={done ? 'done' : undefined}>
      {children}
      {done && <span className="tick"> ✓ Done</span>}
    </li>
  )
}

export function Home() {
  const { areas, appliances } = useLoaderData<typeof homeLoader>()
  const errors = useActionData<typeof homeAction>()?.errors
  const adding = useNavigation().state === 'submitting'
  return (
    <section aria-labelledby="areas-title">
      <title>Your areas · Lights On</title>
      <h2 id="areas-title">Your areas</h2>
      <p>Choose your area to see when you’ll have power, and plan your day around it.</p>
      <p>
        <Muted>
          This is a shared demo: other visitors see your changes, and each day it goes back to the sample plan.
        </Muted>
      </p>
      {/* Open until the first two steps are done; a returning visitor can still open it. */}
      <Guide open={areas.length === 0 || appliances.length === 0}>
        <summary>How Lights On works</summary>
        <ol>
          <Step done={areas.length > 0}>
            <strong>Choose your area.</strong> Add it below if it isn’t listed, then set the times it has power.
          </Step>
          <Step done={appliances.length > 0}>
            <strong>Add your appliances.</strong> On the <Link to="/appliances">appliances page</Link>, say what each
            one uses and how long it runs.
          </Step>
          <Step done={false}>
            <strong>Plan your day.</strong> Open your area and put tasks on the 24-hour clock. You’ll see straight away
            if a task would have no power, or if too much would run at once.
          </Step>
        </ol>
      </Guide>
      {areas.length === 0 ? (
        <p>No areas yet. Add yours below to get started.</p>
      ) : (
        <AreaList>
          {areas.map((area) => (
            <li key={area.id}>
              <Link to={`/areas/${area.id}/plan`}>{area.name}</Link>
              <Muted>
                {area.inverterLimitWatts === null ? 'No inverter' : `${formatWatts(area.inverterLimitWatts)} inverter`}
              </Muted>
            </li>
          ))}
        </AreaList>
      )}
      <AddForm method="post" noValidate aria-labelledby="add-area-title">
        <h3 id="add-area-title">Add an area</h3>
        <Field
          label="Area name"
          name="name"
          placeholder="For example, Kabulonga or Group B"
          required
          errors={errors?.name}
        />
        <Field
          label="Inverter size (watts)"
          name="inverterLimitWatts"
          inputMode="numeric"
          hint="Optional. The most your inverter or solar system can run at once, such as 3000. Leave it empty if you don’t have one."
          errors={errors?.inverterLimitWatts}
        />
        <button type="submit" disabled={adding}>
          {adding ? 'Adding…' : 'Add area'}
        </button>
      </AddForm>
    </section>
  )
}
