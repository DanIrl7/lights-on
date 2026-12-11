import { useSyncExternalStore } from 'react'

/** A form to send to an action to undo what a message reports, such as adding back a removed task. */
export type Undo = { action: string; data: Record<string, string | number> }
type Options = { undo?: Undo; error?: boolean }
export type Toast = Options & { id: number; message: string }

// One message at a time: a new one replaces the last. Actions post them after a change has saved.
let current: Toast | null = null
let lastId = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())

export function showToast(message: string, options: Options = {}) {
  current = { ...options, id: ++lastId, message }
  emit()
}

/** Hides the message with this id, or whatever is showing when no id is given. */
export function hideToast(id?: number) {
  if (!current || (id !== undefined && current.id !== id)) return
  current = null
  emit()
}

export function useToast() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    () => current,
  )
}
