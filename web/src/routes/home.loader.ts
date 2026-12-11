import { listAreas } from '../api/endpoints'

export async function homeLoader() {
  return { areas: await listAreas() }
}
