// Pinned quick logs, kept in localStorage (per device).
import { ref } from 'vue'
import { isSameLog } from '../lib/quickLogs.js'

const KEY = 'garten:pinnedLogs'

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(saved) ? saved.filter((p) => p && p.languageId && p.type) : []
  } catch {
    return []
  }
}

export function usePinnedLogs() {
  const pins = ref(read())

  function save(next) {
    pins.value = next
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // Storage full or blocked: the pin still holds until reload.
    }
  }

  const pin = ({ languageId, type, hours, minutes }) => save([...pins.value, { languageId, type, hours, minutes }])
  const unpin = (log) => save(pins.value.filter((p) => !isSameLog(p, log)))

  return { pins, pin, unpin }
}
