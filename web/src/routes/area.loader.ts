import type { LoaderFunctionArgs } from 'react-router'
import { getArea } from '../api/endpoints'
import { orAreaNotFound } from './notFound'

export async function areaLoader({ params }: LoaderFunctionArgs) {
  return { area: await orAreaNotFound(getArea(Number(params.id))) }
}
