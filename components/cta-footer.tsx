import { GitBranch, Monitor } from 'lucide-react'
import { BRAND } from '@/lib/brand'
import { Logo } from './site-header'

const OS = [
  { name: 'Download for Windows x64', icon: Monitor, url: BRAND.download },
  { name: 'macOS · Apple silicon', icon: Monitor, url: 'https://github.com/RudrakshaVidehi/Mindweave/releases/download/v0.2.0/Mindweave-mac-arm64.tar.gz' },
  { name: 'macOS · Intel', icon: Monitor, url: 'https://github.com/RudrakshaVidehi/Mindweave/releases/download/v0.2.0/Mindweave-mac-x64.tar.gz' },
  { name: 'Linux · Debian / Ubuntu x64', icon: Monitor, url: 'https://github.com/RudrakshaVidehi/Mindweave/releases/download/v0.2.0/Mindweave-linux-x64.deb' },
]

export function CtaFooter() {
  return (
    <>
      <section id="download" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-24">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-primary px-6 py-16 text-center text-primary-foreground sm:px-12">
          <h2 className="mx-auto max-w-2xl text-balance text-4xl font-extrabold leading-tight sm:text-5xl">
            Your computer. Your choice of AI.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-primary-foreground/85">
            Run on your computer with your own model provider. Your workspace is stored locally, and keys
            and logins are stored encrypted.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {OS.map((o) => (
              <a
                key={o.name}
                href={o.url} download
                className="inline-flex items-center gap-2 rounded-full bg-card px-6 py-3.5 font-semibold text-ink transition hover:-translate-y-0.5"
              >
                <o.icon className="size-5" aria-hidden />
                {o.name}
              </a>
            ))}
            {BRAND.github && (<a
              href={BRAND.github}
              className="inline-flex items-center gap-2 rounded-full bg-secondary px-6 py-3.5 font-semibold text-secondary-foreground transition hover:-translate-y-0.5"
            >
              <GitBranch className="size-5" aria-hidden />
              View on GitHub
            </a>)}
          </div>
          <p className="mt-6 text-sm text-primary-foreground/80">
            On Windows, open the installer. On Mac, extract the app into Applications. On Debian or Ubuntu, open the package with your installer.
          </p>
        </div>
      </section>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 sm:flex-row">
          <Logo />
          <p className="text-sm text-muted-foreground">
            {BRAND.name} is a product of {BRAND.company}. &copy; {BRAND.year} {BRAND.company}.
          </p>
          <a href={`mailto:${BRAND.email}`} className="text-sm font-semibold text-primary hover:underline">
            {BRAND.email}
          </a>
        </div>
      </footer>
    </>
  )
}
