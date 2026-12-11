import { redirect, type ActionFunctionArgs } from 'react-router'
import { z } from 'zod'
import { createArea } from '../api/endpoints'
import { apiFieldErrors, formErrors, optionalWatts } from '../lib/forms'
import { showToast } from '../lib/toast'

const AreaForm = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(100, 'Use at most 100 characters.'),
  inverterLimitWatts: optionalWatts,
})

export async function homeAction({ request }: ActionFunctionArgs) {
  const parsed = AreaForm.safeParse(Object.fromEntries(await request.formData()))
  if (!parsed.success) return { errors: formErrors(parsed.error) }
  try {
    const area = await createArea(parsed.data)
    // Next step for a new area: its power schedule.
    showToast(`Added ${area.name}. Next, set when it has power.`)
    return redirect(`/areas/${area.id}/schedule`)
  } catch (error) {
    return { errors: apiFieldErrors(error) }
  }
}
