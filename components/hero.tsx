import { ArrowRight, Download } from 'lucide-react'
import { BRAND } from '@/lib/brand'
import { JellyHero } from './jelly-stage'

export function Hero() {
  return (
    <JellyHero>
      <p className="glass mb-5 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium text-muted-foreground">
        <span className="size-2 rounded-full bg-primary" aria-hidden />
        Runs on your own computer.
      </p>
      <h1 className="text-balance text-5xl font-extrabold leading-[1.02] sm:text-6xl lg:text-7xl">
        Self-improving AI employees,{' '}
        <span className="bg-gradient-to-r from-primary to-[#ff7ab0] bg-clip-text text-transparent">
          pulled
        </span>{' '}
        out of one jelly.
      </h1>
      <p className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-muted-foreground">
        Give each specialist a job, connect them into workflows, and teach them with feedback as they work.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <a
          href="#download"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-base font-semibold text-primary-foreground shadow-[0_12px_30px_-10px_rgba(225,29,106,0.7)]"
        >
          <Download className="size-5" aria-hidden />
          Download Mindweave
        </a>
        <a
          href="#hire"
          className="glass inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-base font-semibold"
        >
          See how it works
          <ArrowRight className="size-5" aria-hidden />
        </a>
      </div>
    </JellyHero>
  )
}
