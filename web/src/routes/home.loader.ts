import { listAppliances, listAreas } from '../api/endpoints'

export async function homeLoader() {
  // The appliances are only counted, to tick off the getting-started steps.
  const [areas, appliances] = await Promise.all([listAreas(), listAppliances()])
  return { areas, appliances }
}
