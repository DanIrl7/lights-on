import type { LoaderFunctionArgs } from 'react-router'
import { getPlan, listAppliances } from '../api/endpoints'
import { isIsoDate, today } from '../lib/date'
import { orAreaNotFound } from './notFound'

/** The day comes from ?date=, so it can be linked and survives a reload. A missing or bad date means today. */
export async function planLoader({ params, request }: LoaderFunctionArgs) {
  const asked = new URL(request.url).searchParams.get('date')
  const [plan, appliances] = await Promise.all([
    orAreaNotFound(getPlan(Number(params.id), isIsoDate(asked) ? asked : today())),
    listAppliances(),
  ])
  return { plan, appliances }
}
