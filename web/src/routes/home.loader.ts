import { getHealth } from '../api/client'

export async function homeLoader() {
  try {
    return { apiOnline: (await getHealth()).status === 'ok' }
  } catch {
    return { apiOnline: false }
  }
}
