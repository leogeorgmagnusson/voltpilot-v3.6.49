import React, { useEffect, useState } from 'react'
import { onRateLimitEvent } from '../utils/api'

export default function RateLimitBanner() {
  const [visible, setVisible] = useState(false)
  const [info, setInfo] = useState({ remaining: null, reset: null })

  useEffect(() => {
    const off = onRateLimitEvent((payload) => {
      setInfo(payload)
      setVisible(true)
      if (payload.reset) {
        setTimeout(() => setVisible(false), Math.min(payload.reset * 1000, 15000))
      } else {
        setTimeout(() => setVisible(false), 8000)
      }
    })
    return () => off()
  }, [])

  if (!visible) return null

  return (
    <div className="w-full px-4 py-2 bg-yellow-100 text-yellow-800 border-b border-yellow-200 text-sm">
      API rate limit is nearing: remaining {info.remaining ?? '—'}
      {info.reset ? ` • resets in ~${info.reset}s` : ''}
    </div>
  )
}




