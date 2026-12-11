import type { ActionFunctionArgs } from 'react-router'
import { z } from 'zod'
import { ApiError } from '../api/client'
import { createTask, deleteTask, moveTask, suggestSlot } from '../api/endpoints'
import { apiFieldErrors, formErrors, type FieldErrors } from '../lib/forms'
import { formatMinutes, parseTime } from '../lib/time'
import { showToast } from '../lib/toast'
import type { Task } from '../schemas/api'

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
  .refine((task) => task.start + task.minutes <= 1440, {
    error: 'The task has to finish by midnight.',
    path: ['minutes'],
  })

/** Sent with a delete, so the message can name the task and Undo can add it back. */
export const restoreFields = (task: Task) => ({
  name: task.appliance.name,
  applianceId: task.appliance.id,
  date: task.date,
  note: task.note,
})

type Result = { ok: true; suggested?: Task; errors?: undefined } | { ok?: undefined; errors: FieldErrors }

export async function planAction({ request, params }: ActionFunctionArgs): Promise<Result> {
  const form = await request.formData()
  const intent = form.get('intent')
  const id = Number(form.get('id'))
  // Moves come from the ring, already kept inside the day; the API still validates them.
  const placement = { start: Number(form.get('start')), minutes: Number(form.get('minutes')) }
  try {
    if (intent === 'delete') {
      await deleteTask(id)
      const { start, minutes } = placement
      const { pathname, search } = new URL(request.url)
      showToast(`Removed ${form.get('name')} (${formatMinutes(start)}–${formatMinutes(start + minutes)}).`, {
        undo: {
          action: pathname + search,
          data: {
            applianceId: String(form.get('applianceId')),
            date: String(form.get('date')),
            start: formatMinutes(start),
            minutes,
            note: String(form.get('note') ?? ''),
          },
        },
      })
      return { ok: true }
    }
    if (intent === 'move') {
      await moveTask(id, placement)
      return { ok: true }
    }
    if (intent === 'suggest') {
      // Save what the ring shows first, so the slot is found for the task's current length.
      await moveTask(id, placement)
      const start = await suggestSlot(id)
      if (start === null) return { errors: { form: ['There’s no time with power long enough for it on this day.'] } }
      return { ok: true, suggested: await moveTask(id, { start, minutes: placement.minutes }) }
    }
    const parsed = TaskForm.safeParse(Object.fromEntries(form))
    if (!parsed.success) return { errors: formErrors(parsed.error) }
    const task = await createTask(Number(params.id), parsed.data)
    showToast(`Added ${task.appliance.name} at ${formatMinutes(task.start)}.`)
    return { ok: true }
  } catch (error) {
    // The task left the page when Delete was pressed and is back now, so say why.
    if (intent === 'delete') showToast(`${form.get('name')} couldn’t be removed. Please try again.`, { error: true })
    if (intent === 'move' || intent === 'suggest') {
      // A failed move rolls back on the ring and is announced there, instead of replacing the page.
      return {
        errors:
          error instanceof ApiError && error.status === 422
            ? error.fields
            : { form: ['The change couldn’t be saved. Please try again.'] },
      }
    }
    return { errors: apiFieldErrors(error) }
  }
}
