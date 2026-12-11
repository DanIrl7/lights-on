import type { ActionFunctionArgs } from 'react-router'
import { z } from 'zod'
import { createTask, deleteTask } from '../api/endpoints'
import { apiFieldErrors, formErrors, type FieldErrors } from '../lib/forms'
import { parseTime } from '../lib/time'

const steps = (what: string) =>
  z
    .number({ error: `Enter ${what}.` })
    .int()
    .multipleOf(15, 'Use 15-minute steps.')

// Mirrors the API's rules so most mistakes are caught before a round trip.
const TaskForm = z
  .object({
    applianceId: z.coerce.number().int().positive('Choose an appliance.'),
    date: z.iso.date(),
    start: z
      .string()
      .transform((text) => parseTime(text) ?? Number.NaN)
      .pipe(steps('a time like 06:00').max(1425, 'Start before midnight.')),
    minutes: z.coerce.number().pipe(steps('minutes as a number').min(15, 'At least 15 minutes.')),
    note: z.string().trim().max(200, 'Use at most 200 characters.'),
  })
  .refine((task) => task.start + task.minutes <= 1440, { error: 'The task must end by midnight.', path: ['minutes'] })

type Result = { ok: true; errors?: undefined } | { ok?: undefined; errors: FieldErrors }

export async function planAction({ request, params }: ActionFunctionArgs): Promise<Result> {
  const form = await request.formData()
  try {
    if (form.get('intent') === 'delete') {
      await deleteTask(Number(form.get('id')))
      return { ok: true }
    }
    const parsed = TaskForm.safeParse(Object.fromEntries(form))
    if (!parsed.success) return { errors: formErrors(parsed.error) }
    await createTask(Number(params.id), parsed.data)
    return { ok: true }
  } catch (error) {
    return { errors: apiFieldErrors(error) }
  }
}
