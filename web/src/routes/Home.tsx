import styled from '@emotion/styled'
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
    background: ${(p) => p.theme.colors.surface};
    border-radius: ${(p) => p.theme.radius};
  }
  a {
    color: inherit;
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

export function Home() {
  const { areas } = useLoaderData<typeof homeLoader>()
  const errors = useActionData<typeof homeAction>()?.errors
  const adding = useNavigation().state === 'submitting'
  return (
    <section aria-labelledby="areas-title">
      <title>Your areas · Lights On</title>
      <h2 id="areas-title">Your areas</h2>
      <p>Choose your area to see when you’ll have power, and plan your day around it.</p>
      {areas.length === 0 ? (
        <p>No areas yet.</p>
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
