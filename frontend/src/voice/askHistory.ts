// Questions she asked and the answers given, for the chat-style Ask screen.
// Kept for this browser session only (sessionStorage), newest last.
import type { AskResult } from '../api/types'

export interface AskEntry {
  at: number
  question: string
  lang: string
  result: AskResult
}

const KEY = 'bol-register.ask.v1'
const MAX = 20

export function loadAsks(): AskEntry[] {
  try {
    return JSON.parse(window.sessionStorage.getItem(KEY) ?? '[]') as AskEntry[]
  } catch {
    return []
  }
}

export function saveAsk(entry: AskEntry): AskEntry[] {
  const next = [...loadAsks(), entry].slice(-MAX)
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // storage blocked: the answer was still spoken and shown
  }
  return next
}
