import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useSyncExternalStore } from 'react'
import { getSettings, loadSession, loadSessions } from '../db/actions'
import { db } from '../db/db'

export const useSettings = () => useLiveQuery(getSettings)
export const useSessions = () => useLiveQuery(loadSessions)
export const useSession = (id: number) => useLiveQuery(() => loadSession(id), [id])

export function useExercises() {
  const list = useLiveQuery(() => db.exercises.toArray())
  return useMemo(() => (list ? new Map(list.map((e) => [e.id, e])) : undefined), [list])
}

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}
export const useRoute = () => useSyncExternalStore(subscribe, () => location.hash.slice(1) || '/')

export function go(path: string, replace = false) {
  if (replace) location.replace(`#${path}`)
  else location.hash = path
  window.scrollTo(0, 0)
}
