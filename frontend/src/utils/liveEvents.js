import { getApiUrl } from './api'

// Simple SSE manager that exposes connect/disconnect and event callbacks
export const createLiveEvents = () => {
  let src = null
  let isConnected = false
  const listeners = new Map()

  const on = (type, cb) => {
    if (!listeners.has(type)) listeners.set(type, new Set())
    listeners.get(type).add(cb)
    return () => off(type, cb)
  }

  const off = (type, cb) => {
    const set = listeners.get(type)
    if (set) set.delete(cb)
  }

  const emit = (type, detail) => {
    const set = listeners.get(type)
    if (set) for (const cb of set) try { cb(detail) } catch {}
  }

  const connect = () => {
    if (src) return src
    src = new EventSource(getApiUrl('/api/stream'))
    src.onopen = () => { isConnected = true; emit('open') }
    src.onerror = () => { isConnected = false; emit('error') }
    const forwards = ['ping','session-started','session-ended','site-updated','status-update']
    forwards.forEach(evt => src.addEventListener(evt, (e) => emit(evt, e)))
    return src
  }

  const disconnect = () => {
    if (src) { src.close(); src = null; isConnected = false; emit('close') }
  }

  const connected = () => isConnected

  return { connect, disconnect, on, off, connected }
}




