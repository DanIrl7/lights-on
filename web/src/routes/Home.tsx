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
      <p>Pick the area whose load-shedding schedule you follow.</p>
      {areas.length === 0 ? (
        <p>No areas yet.</p>
      ) : (
        <AreaList>
          {areas.map((area) => (
            <li key={area.id}>
              <Link to={`/areas/${area.id}/plan`}>{area.name}</Link>
              <Muted>
                {area.inverterLimitWatts === null
                  ? 'No inverter limit'
                  : `${formatWatts(area.inverterLimitWatts)} inverter`}
              </Muted>
            </li>
          ))}
        </AreaList>
      )}
      <AddForm method="post" noValidate aria-labelledby="add-area-title">
        <h3 id="add-area-title">Add an area</h3>
        <Field label="Name" name="name" placeholder="e.g. Kabulonga, Group B" required errors={errors?.name} />
        <Field
          label="Inverter limit (watts)"
          name="inverterLimitWatts"
          inputMode="numeric"
          hint="Optional. Leave it empty if you have no inverter."
          errors={errors?.inverterLimitWatts}
        />
        <button type="submit" disabled={adding}>
          {adding ? 'Adding…' : 'Add area'}
        </button>
      </AddForm>
    </section>
  )
}
