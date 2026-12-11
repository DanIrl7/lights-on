import type { ActionFunctionArgs } from 'react-router'
import { z } from 'zod'
import { ApiError } from '../api/client'
import { createAppliance, deleteAppliance, updateAppliance } from '../api/endpoints'
import { apiFieldErrors, formErrors, type FieldErrors } from '../lib/forms'
import { showToast } from '../lib/toast'

// Mirrors the API's rules so most mistakes are caught before a round trip.
const ApplianceForm = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(100, 'Use at most 100 characters.'),
  watts: z.coerce
    .number({ error: 'Enter a number of watts, like 1200.' })
    .int('Use a whole number.')
    .min(1, 'Must be more than 0.')
    .max(50_000, 'Use 50,000 or less.'),
  defaultMinutes: z.coerce
    .number({ error: 'Enter minutes as a number.' })
    .int('Use whole minutes.')
    .min(15, 'At least 15 minutes.')
    .max(1440, 'At most 24 hours.')
    .multipleOf(15, 'Use 15-minute steps.'),
  // An unticked checkbox isn't submitted at all.
  essential: z
    .literal('on')
    .optional()
    .transform((value) => value === 'on'),
})

type Result = { ok: true; errors?: undefined } | { ok?: undefined; errors: FieldErrors }

export async function appliancesAction({ request }: ActionFunctionArgs): Promise<Result> {
  const form = await request.formData()
  const intent = form.get('intent')
  const id = Number(form.get('id'))
  try {
    if (intent === 'delete') {
      await deleteAppliance(id)
      // Only an appliance without tasks can be deleted, so adding it again restores everything.
      const text = (name: string) => String(form.get(name) ?? '')
      showToast(`Removed ${text('name')}.`, {
        undo: {
          action: '/appliances',
          data: {
            intent: 'create',
            name: text('name'),
            watts: text('watts'),
            defaultMinutes: text('defaultMinutes'),
            ...(form.has('essential') ? { essential: 'on' } : {}),
          },
        },
      })
      return { ok: true }
    }
    const parsed = ApplianceForm.safeParse(Object.fromEntries(form))
    if (!parsed.success) return { errors: formErrors(parsed.error) }
    const saved = await (intent === 'update' ? updateAppliance(id, parsed.data) : createAppliance(parsed.data))
    showToast(intent === 'update' ? `Saved ${saved.name}.` : `Added ${saved.name}.`)
    return { ok: true }
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      return { errors: { form: ['It’s still in your plans. Remove those tasks first, then try again.'] } }
    }
    return { errors: apiFieldErrors(error) }
  }
}
