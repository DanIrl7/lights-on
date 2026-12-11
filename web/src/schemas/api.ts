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
