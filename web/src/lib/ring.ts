import type { ConflictStatus, Span } from '../schemas/api'

/**
 * Geometry for the 24-hour ring. Times are minutes since midnight, midnight is at the top and the day runs
 * clockwise. The ring is drawn around the origin (an SVG viewBox centred on 0 0), so no centre is passed around.
 */

export const DAY = 1440
export const STEP = 15

export type Point = { x: number; y: number }

/** Radians clockwise from the top. */
export const angleOf = (minutes: number) => (minutes / DAY) * 2 * Math.PI

/** Where a time sits on a circle of this radius. SVG's y axis points down, hence the minus. */
export function pointAt(minutes: number, radius: number): Point {
  const angle = angleOf(minutes)
  return { x: radius * Math.sin(angle), y: -radius * Math.cos(angle) }
}

const round = (n: number) => Number(n.toFixed(2))
const xy = ({ x, y }: Point) => `${round(x)} ${round(y)}`

/** The band between two radii from start to end, as an SVG path. A whole day draws as a full ring. */
export function arcPath(start: number, end: number, inner: number, outer: number): string {
  // An SVG arc can't start and end on the same point, so a full ring is two half rings.
  if (end - start >= DAY) return `${arcPath(0, DAY / 2, inner, outer)} ${arcPath(DAY / 2, DAY, inner, outer)}`
  const large = end - start > DAY / 2 ? 1 : 0
  return [
    `M ${xy(pointAt(start, outer))}`,
    `A ${outer} ${outer} 0 ${large} 1 ${xy(pointAt(end, outer))}`,
    `L ${xy(pointAt(end, inner))}`,
    `A ${inner} ${inner} 0 ${large} 0 ${xy(pointAt(start, inner))}`,
    'Z',
  ].join(' ')
}

/** The time under a point (relative to the centre), snapped to the nearest 15 minutes. Midnight comes back as 0. */
export function minutesAt({ x, y }: Point): number {
  const turn = Math.atan2(x, -y) / (2 * Math.PI)
  const minutes = (((turn * DAY) % DAY) + DAY) % DAY
  return (Math.round(minutes / STEP) * STEP) % DAY
}

/**
 * Spreads overlapping tasks over concentric lanes so none hides another: in start order, each task takes the
 * first lane that is free by then. Returns each task's lane, in the order given.
 */
export function lanes(tasks: { start: number; minutes: number }[]): number[] {
  const order = tasks.map((_, i) => i).sort((a, b) => tasks[a].start - tasks[b].start)
  const ends: number[] = []
  const result: number[] = []
  for (const i of order) {
    const free = ends.findIndex((end) => end <= tasks[i].start)
    const lane = free === -1 ? ends.length : free
    ends[lane] = tasks[i].start + tasks[i].minutes
    result[i] = lane
  }
  return result
}

/** The shortest way round from one time to another, in minutes: dragging across midnight is a small step. */
export const turnBetween = (from: number, to: number) => ((((to - from + DAY / 2) % DAY) + DAY) % DAY) - DAY / 2

/** Where a task sits in the day. A task must end by midnight. */
export type Placement = { start: number; minutes: number }

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max)

/** Shifts a task by some minutes, keeping it inside the day. */
export const moveBy = ({ start, minutes }: Placement, delta: number): Placement => ({
  start: clamp(start + delta, 0, DAY - minutes),
  minutes,
})

/** Lengthens or shortens a task from its end: at least 15 minutes, and done by midnight. */
export const resizeBy = ({ start, minutes }: Placement, delta: number): Placement => ({
  start,
  minutes: clamp(minutes + delta, STEP, DAY - start),
})

/**
 * How much of a task would fall in an outage, worked out in the browser so a task being moved can be coloured and
 * announced before the API answers. The API's ConflictDetector has the last word once the move is saved.
 */
export function conflictOf(
  { start, minutes }: Placement,
  powerOn: Span[],
): { status: ConflictStatus; outageMinutes: number } {
  const end = start + minutes
  const powered = powerOn.reduce(
    (sum, span) => sum + Math.max(0, Math.min(end, span.end) - Math.max(start, span.start)),
    0,
  )
  const outageMinutes = minutes - powered
  return { status: outageMinutes === 0 ? 'ok' : powered === 0 ? 'outage' : 'partial', outageMinutes }
}
