import { useEffect, useRef, useState } from 'react'

/** Counts from the value it last showed up to `to`. */
export function useCountUp(to: number, ms = 600) {
  const [n, setN] = useState(to)
  const from = useRef(to)
  useEffect(() => {
    const start = from.current
    if (start === to || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      from.current = to
      setN(to)
      return
    }
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms)
      const eased = 1 - (1 - k) ** 3
      setN(Math.round(start + (to - start) * eased))
      if (k < 1) raf = requestAnimationFrame(step)
      else from.current = to
    }
    raf = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(raf)
      from.current = to
    }
  }, [to, ms])
  return n
}
