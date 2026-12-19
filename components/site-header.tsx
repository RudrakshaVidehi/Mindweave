'use client'

import { useEffect, useRef, useState } from 'react'
import { Download, GitBranch, Menu, X } from 'lucide-react'
import { BRAND } from '@/lib/brand'

const LINKS = [
  { href: '#hire', label: 'How it works' },
  { href: '#team', label: 'Teams' },
  { href: '#tools', label: 'Tools' },
  { href: '#control', label: 'Control' },
  { href: '#roles', label: 'Roles' },
  { href: '#compare', label: 'Compare' },
  { href: '#faq', label: 'FAQ' },
]

export function Logo() {
  return (
    <span className="group flex items-center gap-2 font-heading text-xl font-bold tracking-tight">
      <span
        aria-hidden
        className="relative inline-block size-7 rounded-[55%_45%_52%_48%/50%_55%_45%_50%] bg-primary shadow-[inset_-3px_-4px_0_rgba(0,0,0,0.12),inset_3px_3px_0_rgba(255,255,255,0.35)] transition-all duration-500 group-hover:rotate-12 group-hover:rounded-[45%_55%_48%_52%/55%_45%_55%_45%]"
      >
        <span className="absolute left-[7px] top-[9px] size-1.5 rounded-full bg-card" />
        <span className="absolute left-[16px] top-[9px] size-1.5 rounded-full bg-card" />
      </span>
      {BRAND.name}
    </span>
  )
}

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [blob, setBlob] = useState<{ x: number; w: number; stretch: number } | null>(null)
  const navRef = useRef<HTMLElement>(null)
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({})
  const prevX = useRef(0)

  useEffect(() => {
    const sections = LINKS.map((l) => document.querySelector(l.href)).filter(Boolean) as Element[]
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(`#${e.target.id}`)
        }
      },
      { rootMargin: '-35% 0px -55% 0px' },
    )
    sections.forEach((s) => io.observe(s))
    const onScroll = () => {
      if (window.scrollY < 200) setActive(null)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      io.disconnect()
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  const target = hover ?? active

  useEffect(() => {
    const nav = navRef.current
    const el = target ? linkRefs.current[target] : null
    if (!nav || !el) {
      setBlob(null)
      return
    }
    const x = el.offsetLeft
    const dist = Math.abs(x - prevX.current)
    prevX.current = x
    setBlob({ x, w: el.offsetWidth, stretch: Math.min(dist / 40, 1.6) })
  }, [target])

  return (
    <header className="sticky top-3 z-50 px-3">
      <div className="glass mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 rounded-full pl-6 pr-3">
        <a href="#top" aria-label={`${BRAND.name} home`}>
          <Logo />
        </a>
        <nav
          ref={navRef}
          aria-label="Main"
          onMouseLeave={() => setHover(null)}
          className="relative hidden items-center lg:flex"
        >
          {blob && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 my-auto h-10 rounded-full bg-gradient-to-b from-white to-white/40 shadow-[0_8px_24px_-8px_rgba(225,29,106,0.55),inset_0_1px_0_#fff,inset_0_-2px_6px_rgba(225,29,106,0.18)] ring-1 ring-white/90"
              style={{
                left: 0,
                width: blob.w,
                transform: `translateX(${blob.x}px) scaleX(${1 + blob.stretch * 0.08}) scaleY(${1 - blob.stretch * 0.06})`,
                transition:
                  'transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1), width 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)',
              }}
            />
          )}
          {LINKS.map((l) => (
            <a
              key={l.href}
              ref={(n) => {
                linkRefs.current[l.href] = n
              }}
              href={l.href}
              onMouseEnter={() => setHover(l.href)}
              onFocus={() => setHover(l.href)}
              onBlur={() => setHover(null)}
              aria-current={active === l.href ? 'true' : undefined}
              className={`nav-link relative z-10 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors duration-300 ${
                target === l.href ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {BRAND.github && (<a
            href={BRAND.github}
            className="inline-flex items-center gap-2 rounded-full bg-card/70 px-4 py-2 text-sm font-semibold ring-1 ring-white/80"
          >
            <GitBranch className="size-4" aria-hidden />
            GitHub
          </a>)}
          <a
            href="#download"
            className="inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground"
          >
            <Download className="size-4" aria-hidden />
            Download
          </a>
        </div>
        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-full bg-card/70 ring-1 ring-white/80 lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <nav
          id="mobile-nav"
          aria-label="Mobile"
          className="glass mx-auto mt-2 flex max-w-6xl flex-col gap-1 rounded-3xl p-3 lg:hidden"
        >
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="nav-link rounded-2xl px-4 py-2.5 text-base font-semibold hover:bg-white/70"
            >
              {l.label}
            </a>
          ))}
          <div className="mt-2 flex gap-2">
            {BRAND.github && (<a
              href={BRAND.github}
              className="flex-1 rounded-full bg-card/80 px-4 py-2.5 text-center text-sm font-semibold"
            >
              GitHub
            </a>)}
            <a
              href="#download"
              className="flex-1 rounded-full bg-secondary px-4 py-2.5 text-center text-sm font-semibold text-secondary-foreground"
            >
              Download
            </a>
          </div>
        </nav>
      )}
    </header>
  )
}
