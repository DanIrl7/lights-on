import { listAppliances } from '../api/endpoints'

export async function appliancesLoader() {
  return { appliances: await listAppliances() }
}
