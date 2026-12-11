import { z } from 'zod'

// Response shapes of the Symfony API. Endpoint functions parse every response with these,
// so a contract change fails loudly at the boundary instead of deep in a component.

export const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export const Weekday = z.enum(weekdays)
export type Weekday = z.infer<typeof Weekday>

/** A power-on window: minutes since midnight, inside one day (end may be 1440). */
export const PowerWindow = z.object({
  weekday: Weekday,
  start: z.number().int(),
  end: z.number().int(),
})
export type PowerWindow = z.infer<typeof PowerWindow>

export const Area = z.object({
  id: z.number().int(),
  name: z.string(),
  inverterLimitWatts: z.number().int().nullable(),
  createdAt: z.string(),
})
export type Area = z.infer<typeof Area>

export const AreaDetail = Area.extend({ windows: z.array(PowerWindow) })
export type AreaDetail = z.infer<typeof AreaDetail>

export const Appliance = z.object({
  id: z.number().int(),
  name: z.string(),
  watts: z.number().int(),
  defaultMinutes: z.number().int(),
  essential: z.boolean(),
})
export type Appliance = z.infer<typeof Appliance>

/** A stretch of one day in minutes since midnight; end may be 1440. */
export const Span = z.object({ start: z.number().int(), end: z.number().int() })
export type Span = z.infer<typeof Span>

/** How much of a task falls in an outage. */
export const ConflictStatus = z.enum(['ok', 'partial', 'outage'])
export type ConflictStatus = z.infer<typeof ConflictStatus>

export const Task = z.object({
  id: z.number().int(),
  appliance: Appliance,
  date: z.string(),
  start: z.number().int(),
  minutes: z.number().int(),
  note: z.string(),
  status: ConflictStatus,
  outageMinutes: z.number().int(),
})
export type Task = z.infer<typeof Task>

/** One day for one area: everything the ring clock draws. */
export const Plan = z.object({
  date: z.string(),
  area: Area,
  powerOn: z.array(Span),
  outages: z.array(Span),
  tasks: z.array(Task),
  load: z.array(Span.extend({ watts: z.number().int() })),
  overLimit: z.array(Span),
})
export type Plan = z.infer<typeof Plan>
