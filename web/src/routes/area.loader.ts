import { data, type LoaderFunctionArgs } from 'react-router'
import { ApiError } from '../api/client'
import { getArea } from '../api/endpoints'

export async function areaLoader({ params }: LoaderFunctionArgs) {
  try {
    return { area: await getArea(Number(params.id)) }
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) throw data('Area not found', { status: 404 })
    throw error
  }
}
