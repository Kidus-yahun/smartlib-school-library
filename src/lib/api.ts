export type AppState = {
  books: any[]
  transactions: any[]
  members: any[]
  notices: any[]
  config: { school: string; loanDays: number; holdDays: number }
}

export async function loadState(): Promise<AppState | null> {
  try {
    const res = await fetch('/api/state')
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

export async function saveState(state: AppState): Promise<void> {
  try {
    await fetch('/api/state', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(state) })
  } catch {
    // keep local demo usable offline
  }
}
