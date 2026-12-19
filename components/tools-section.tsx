import { AppWindow, FolderOpen, Globe, LayoutDashboard, Smartphone } from 'lucide-react'
import { SectionHeading } from './section-heading'

const TOOLS = [
  {
    icon: Globe,
    title: 'Browser',
    line: 'Uses the web like you do.',
    items: ['Watching live'],
    tint: 'bg-sky',
  },
  {
    icon: FolderOpen,
    title: 'Your computer',
    line: 'Works with your files.',
    items: ['Files', 'Web search', 'Other languages'],
    tint: 'bg-lime',
  },
  {
    icon: AppWindow,
    title: 'Apps',
    line: 'Works in the apps you already use.',
    items: ['Gmail', 'Outlook', 'Google Calendar', 'WhatsApp', 'Telegram', 'Discord', 'Stripe', 'and more'],
    tint: 'bg-primary text-primary-foreground',
  },
  {
    icon: Smartphone,
    title: 'Phone',
    line: 'Uses phone apps too.',
    items: ['Android apps', 'Play Store', 'Windows PCs only'],
    tint: 'bg-sky',
  },
  {
    icon: LayoutDashboard,
    title: 'Workspace',
    line: 'Everything in one place.',
    items: ['Live view', 'Reports', 'Files'],
    tint: 'bg-lime',
  },
]

export function ToolsSection() {
  return (
    <section id="tools" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <SectionHeading eyebrow="Tools" title="Real tools, not a chat box.">
        Connect services in Settings, then choose which apps and tools each employee may use.
      </SectionHeading>
      <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
        {TOOLS.map((t, i) => (
          <li
            key={t.title}
            className={`flex flex-col gap-4 rounded-3xl glass p-6 ${
              i < 2 ? 'lg:col-span-3' : 'lg:col-span-2'
            } ${i === 4 ? 'sm:col-span-2 lg:col-span-2' : ''}`}
          >
            <span className={`inline-flex size-12 items-center justify-center rounded-[40%_60%_50%_50%/55%_45%_55%_45%] text-ink ${t.tint}`}>
              <t.icon className="size-6" aria-hidden />
            </span>
            <div>
              <h3 className="font-heading text-xl font-bold">{t.title}</h3>
              <p className="text-muted-foreground">{t.line}</p>
            </div>
            <ul className="mt-auto flex flex-wrap gap-2">
              {t.items.map((it) => (
                <li key={it} className="rounded-full bg-muted px-3 py-1 text-sm font-medium">
                  {it}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}
