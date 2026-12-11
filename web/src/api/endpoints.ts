import { z } from 'zod'
import { Appliance, Area, AreaDetail, Plan, Task, type PowerWindow } from '../schemas/api'
import { api } from './client'

export type AreaInput = { name: string; inverterLimitWatts: number | null }
export type ApplianceInput = Omit<Appliance, 'id'>
export type TaskInput = { applianceId: number; date: string; start: number; minutes: number; note: string }

export const listAreas = () => api.get('/areas').then((r) => z.array(Area).parse(r.data))
export const getArea = (id: number) => api.get(`/areas/${id}`).then((r) => AreaDetail.parse(r.data))
export const createArea = (input: AreaInput) => api.post('/areas', input).then((r) => Area.parse(r.data))
export const replaceWindows = (areaId: number, windows: PowerWindow[]) =>
  api.put(`/areas/${areaId}/windows`, { windows }).then((r) => AreaDetail.parse(r.data))

export const listAppliances = () => api.get('/appliances').then((r) => z.array(Appliance).parse(r.data))
export const createAppliance = (input: ApplianceInput) =>
  api.post('/appliances', input).then((r) => Appliance.parse(r.data))
export const updateAppliance = (id: number, input: ApplianceInput) =>
  api.put(`/appliances/${id}`, input).then((r) => Appliance.parse(r.data))
export const deleteAppliance = (id: number) => api.delete(`/appliances/${id}`).then(() => undefined)

export const getPlan = (areaId: number, date: string) =>
  api.get(`/areas/${areaId}/plan`, { params: { date } }).then((r) => Plan.parse(r.data))
export const createTask = (areaId: number, input: TaskInput) =>
  api.post(`/areas/${areaId}/tasks`, input).then((r) => Task.parse(r.data))
export const deleteTask = (id: number) => api.delete(`/tasks/${id}`).then(() => undefined)
export const moveTask = (id: number, placement: { start: number; minutes: number }) =>
  api.patch(`/tasks/${id}`, placement).then((r) => Task.parse(r.data))
/** The earliest start with power and room under the inverter limit, or null. Not saved: confirm with moveTask. */
export const suggestSlot = (id: number) =>
  api.post(`/tasks/${id}/suggest`).then((r) => z.object({ start: z.number().int().nullable() }).parse(r.data).start)
