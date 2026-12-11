import type { Appliance, Plan } from '../schemas/api'

// Monday in Roma: two power windows, a pump in one and an iron running into the outage, together over 1.5 kW.
export const pump: Appliance = { id: 1, name: 'Borehole pump', watts: 750, defaultMinutes: 60, essential: true }
export const iron: Appliance = { id: 5, name: 'Iron', watts: 1200, defaultMinutes: 45, essential: false }

export const mondayPlan: Plan = {
  date: '2026-12-14',
  area: { id: 1, name: 'Roma, Lusaka', inverterLimitWatts: 1500, createdAt: '2026-12-11T13:21:37+00:00' },
  powerOn: [
    { start: 300, end: 540 },
    { start: 1020, end: 1260 },
  ],
  outages: [
    { start: 0, end: 300 },
    { start: 540, end: 1020 },
    { start: 1260, end: 1440 },
  ],
  tasks: [
    {
      id: 7,
      appliance: pump,
      date: '2026-12-14',
      start: 360,
      minutes: 60,
      note: 'Fill the tank',
      status: 'ok',
      outageMinutes: 0,
    },
    {
      id: 8,
      appliance: iron,
      date: '2026-12-14',
      start: 375,
      minutes: 180,
      note: '',
      status: 'partial',
      outageMinutes: 15,
    },
  ],
  load: [
    { start: 0, end: 360, watts: 0 },
    { start: 360, end: 375, watts: 750 },
    { start: 375, end: 420, watts: 1950 },
    { start: 420, end: 555, watts: 1200 },
    { start: 555, end: 1440, watts: 0 },
  ],
  overLimit: [{ start: 375, end: 420 }],
}
