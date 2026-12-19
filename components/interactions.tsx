'use client'

import { useEffect, useRef } from 'react'

const REVEAL_SELECTOR = 'main h2, main ul.grid > li, main ol > li, main ul.flex-col > li, main table, #download > div'
const INTERACTIVE = 'a, button, .glass, .glass-dark'

export function Interactions() {
  const glowRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let raf = 0
    let tx = -100
    let ty = -100
    let cx = -100
    let cy = -100
    let last: HTMLElement | null = null

    const onMove = (e: PointerEvent) => {
      tx = e.clientX
      ty = e.clientY
      const target = e.target as HTMLElement | null
      const el = target?.closest?.<HTMLElement>(INTERACTIVE) ?? null

      if (last && last !== el) {
        last.style.removeProperty('--rx')
        last.style.removeProperty('--ry')
      }
      last = el
      if (el) {
        const r = el.getBoundingClientRect()
        const x = e.clientX - r.left
        const y = e.clientY - r.top
        el.style.setProperty('--mx', `${x}px`)
        el.style.setProperty('--my', `${y}px`)
        if (el.matches('.glass, .glass-dark') && r.width < 560 && r.height > 40) {
          const px = x / r.width - 0.5
          const py = y / r.height - 0.5
          el.style.setProperty('--ry', `${(px * 7).toFixed(2)}deg`)
          el.style.setProperty('--rx', `${(-py * 7).toFixed(2)}deg`)
        }
      }
    }

    const tick = () => {
      cx += (tx - cx) * 0.2
      cy += (ty - cy) * 0.2
      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${cx - 300}px, ${cy - 300}px, 0)`
      }
      raf = requestAnimationFrame(tick)
    }

    document.addEventListener('pointermove', onMove, { passive: true })
    raf = requestAnimationFrame(tick)

    // scroll reveal with stagger inside each parent
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue
          const el = en.target as HTMLElement
          io.unobserve(el)
          const siblings = Array.from(el.parentElement?.children ?? [])
          const delay = Math.min(siblings.indexOf(el), 8) * 70
          el.style.transitionDelay = `${delay}ms`
          requestAnimationFrame(() => {
            el.classList.remove('reveal-init')
            el.classList.add('reveal-in')
          })
          window.setTimeout(() => {
            el.style.transitionDelay = ''
            el.classList.remove('reveal-in')
          }, 1000 + delay)
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    )
    document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR).forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return
      el.classList.add('reveal-init')
      io.observe(el)
    })

    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('pointermove', onMove)
      io.disconnect()
    }
  }, [])

  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="ambient-blob left-[-10%] top-[5%] size-[46vw] bg-sky" />
        <div
          className="ambient-blob right-[-8%] top-[30%] size-[40vw] bg-primary/60"
          style={{ animationDelay: '-9s' }}
        />
        <div
          className="ambient-blob bottom-[-12%] left-[25%] size-[38vw] bg-lime"
          style={{ animationDelay: '-17s' }}
        />
        <div
          ref={glowRef}
          className="absolute left-0 top-0 size-[600px] rounded-full opacity-60"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.9), rgba(255,255,255,0) 65%)',
          }}
        />
      </div>
    </>
  )
}
