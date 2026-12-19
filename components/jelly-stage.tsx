'use client'

import { useEffect, useRef, useState } from 'react'
import { Hand, RotateCcw, Sparkles } from 'lucide-react'
import { JellySim, MAX_PIECES, type PieceInfo } from '@/lib/jelly-engine'

export function JellyHero({ children }: { children: React.ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const simRef = useRef<JellySim | null>(null)
  const [pieces, setPieces] = useState<PieceInfo[]>([])
  const [pulling, setPulling] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const sim = new JellySim(canvas, setPieces, setPulling)
    simRef.current = sim
    const ro = new ResizeObserver(() => sim.resize())
    ro.observe(canvas)
    return () => {
      ro.disconnect()
      sim.destroy()
    }
  }, [])

  return (
    <section id="top" className="relative overflow-hidden">
      <div className="mx-auto grid max-w-6xl px-5 pb-8 pt-10 lg:min-h-[calc(100vh-5rem)] lg:grid-cols-[1.02fr_1fr] lg:items-center lg:pb-16 lg:pt-12">
        <div className="relative z-10 lg:pr-6">
          {children}
          <div className="mt-8 flex flex-col gap-4" aria-live="polite">
            <div className="flex flex-wrap items-center gap-2">
              {pieces.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No teammates yet. Pull the jelly&apos;s edge, or press the button.
                </p>
              ) : (
                pieces.map((p) => (
                  <span
                    key={p.id}
                    style={{ backgroundColor: p.color }}
                    className="inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold text-ink shadow-sm"
                  >
                    {p.role}
                  </span>
                ))
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => simRef.current?.spawnPiece()}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
              >
                <Sparkles className="size-4" aria-hidden />
                Hire the next role
              </button>
              <button
                type="button"
                onClick={() => simRef.current?.meltAll()}
                disabled={pieces.length === 0}
                className="glass inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
              >
                <RotateCcw className="size-4" aria-hidden />
                Melt back into one
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="relative h-[460px] w-full lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[56%] lg:[mask-image:linear-gradient(to_right,transparent,black_14%)]">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="An interactive jelly. Hover to squish it, drag its edge to pull a piece off. Each piece becomes a teammate with a job."
          className="block size-full cursor-grab touch-none font-sans active:cursor-grabbing"
        />
        <div className="glass pointer-events-none absolute left-4 top-6 flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold lg:left-auto lg:right-[45%] lg:top-10">
          <Hand className="size-3.5 text-primary" aria-hidden />
          {pulling ? 'Keep pulling, then let go!' : 'Pull the jelly hard and a piece comes off'}
        </div>
        <div className="glass pointer-events-none absolute right-5 top-6 rounded-full px-3 py-1.5 text-xs font-semibold lg:top-10">
          {pieces.length} / {MAX_PIECES} teammates
        </div>
      </div>
    </section>
  )
}
