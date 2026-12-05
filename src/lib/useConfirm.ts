import { useEffect, useState } from 'react'

// Akcja usuwająca wymaga dwóch tapnięć w ciągu 3 sekund.
export function useConfirm() {
  const [armed, setArmed] = useState<string | null>(null)
  useEffect(() => {
    if (!armed) return
    const id = setTimeout(() => setArmed(null), 3000)
    return () => clearTimeout(id)
  }, [armed])
  return {
    armed,
    ask: (key: string, action: () => void) => {
      if (armed === key) { setArmed(null); action() } else setArmed(key)
    },
  }
}
