import styled from '@emotion/styled'
import { useEffect, useRef } from 'react'
import { useFetcher, useLoaderData } from 'react-router'
import { Field } from '../components/Field'
import type { Appliance } from '../schemas/api'
import type { appliancesAction } from './appliances.action'
import type { appliancesLoader } from './appliances.loader'

const List = styled.ul`
  list-style: none;
  padding: 0;
  display: grid;
  gap: ${(p) => p.theme.space(3)};
`

const Card = styled.div`
  display: grid;
  gap: ${(p) => p.theme.space(3)};
  padding: ${(p) => p.theme.space(4)};
  background: ${(p) => p.theme.colors.surface};
  border-radius: ${(p) => p.theme.radius};
  ${(p) => p.theme.breakpoints.md} {
    grid-template-columns: 2fr 1fr 1fr auto auto;
    align-items: end;
  }
  .essential {
    display: flex;
    gap: ${(p) => p.theme.space(2)};
    align-items: center;
    padding-bottom: ${(p) => p.theme.space(2)};
  }
  .actions {
    display: flex;
    gap: ${(p) => p.theme.space(2)};
  }
  /* Destructive, so it must not look like the green primary button. */
  button.delete {
    background: transparent;
    border-color: ${(p) => p.theme.colors.conflict};
    color: ${(p) => p.theme.colors.text};
    font-weight: normal;
  }
  [role='alert'] {
    grid-column: 1 / -1;
    margin: 0;
    color: ${(p) => p.theme.colors.conflict};
  }
`

/** Edits one appliance, or adds a new one when none is given. Each form saves on its own. */
function ApplianceEditor({ appliance }: { appliance?: Appliance }) {
  const fetcher = useFetcher<typeof appliancesAction>()
  const formRef = useRef<HTMLFormElement>(null)
  const errors = fetcher.data?.errors
  const busy = fetcher.state !== 'idle'

  useEffect(() => {
    if (!appliance && fetcher.state === 'idle' && fetcher.data?.ok) formRef.current?.reset()
  }, [appliance, fetcher.state, fetcher.data])

  return (
    <fetcher.Form method="post" ref={formRef} noValidate aria-label={appliance?.name ?? 'New appliance'}>
      {/* Remount the inputs when the saved values change, so they show what the API stored. */}
      <Card key={JSON.stringify(appliance)}>
        <input type="hidden" name="id" value={appliance?.id ?? ''} />
        <Field label="Name" name="name" defaultValue={appliance?.name} required errors={errors?.name} />
        <Field
          label="Power (W)"
          name="watts"
          inputMode="numeric"
          defaultValue={appliance?.watts}
          required
          errors={errors?.watts}
        />
        <Field
          label="Usual run (min)"
          name="defaultMinutes"
          type="number"
          min={15}
          max={1440}
          step={15}
          defaultValue={appliance?.defaultMinutes ?? 60}
          required
          errors={errors?.defaultMinutes}
        />
        <label className="essential">
          <input type="checkbox" name="essential" defaultChecked={appliance?.essential} />
          Essential
        </label>
        <div className="actions">
          {appliance ? (
            <>
              <button type="submit" name="intent" value="update" disabled={busy}>
                Save
              </button>
              <button type="submit" name="intent" value="delete" disabled={busy} className="delete">
                Delete
              </button>
            </>
          ) : (
            <button type="submit" name="intent" value="create" disabled={busy}>
              {busy ? 'Adding…' : 'Add'}
            </button>
          )}
        </div>
        {errors?.form && <p role="alert">{errors.form.join(' ')}</p>}
      </Card>
    </fetcher.Form>
  )
}

export function Appliances() {
  const { appliances } = useLoaderData<typeof appliancesLoader>()
  return (
    <section aria-labelledby="appliances-title">
      <h2 id="appliances-title">Appliances</h2>
      <p>
        What you run at home, how much power it draws and how long a typical run takes. Essential appliances get first
        pick when a time slot is suggested.
      </p>
      {appliances.length === 0 ? (
        <p>No appliances yet.</p>
      ) : (
        <List>
          {appliances.map((appliance) => (
            <li key={appliance.id}>
              <ApplianceEditor appliance={appliance} />
            </li>
          ))}
        </List>
      )}
      <h3>Add an appliance</h3>
      <ApplianceEditor />
    </section>
  )
}
