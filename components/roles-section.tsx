import { Banknote, Hammer, Headphones, Inbox, Megaphone, Microscope } from 'lucide-react'
import { SectionHeading } from './section-heading'

const ROLES = [
  {
    icon: Hammer,
    name: 'Builder',
    blurb: 'Builds and updates your software.',
    say: 'Update our opening hours and put the site live.',
    does: ['Writes and runs code', 'Prepares changes for you to review', 'Puts new versions live'],
    apps: ['GitHub', 'Vercel', 'Cloudflare', 'Google Cloud'],
    tint: 'bg-sky',
  },
  {
    icon: Megaphone,
    name: 'Grower',
    blurb: 'Grows your audience and your business.',
    say: 'Draft three posts every Monday for me to review.',
    does: ['Researches your market', 'Writes posts in your voice', 'Publishes and replies for you'],
    apps: ['X', 'Discord', 'Telegram', 'WhatsApp', 'The web'],
    tint: 'bg-lime',
  },
  {
    icon: Inbox,
    name: 'Chief of Staff',
    blurb: 'Keeps your inbox, calendar and day in order.',
    say: 'Draft replies to my new emails and ask before sending.',
    does: ['Drafts email replies', 'Manages your calendar', 'Sends a daily briefing'],
    apps: ['Gmail', 'Outlook', 'Google Calendar', 'Google Drive', 'Google Sheets'],
    tint: 'bg-primary text-primary-foreground',
  },
  {
    icon: Headphones,
    name: 'Front Desk',
    blurb: 'Looks after your customers.',
    say: 'Answer customers on WhatsApp and note their bookings.',
    does: ['Answers customer messages', 'Books appointments', 'Replies in the customer’s language'],
    apps: ['WhatsApp', 'Telegram', 'Discord', 'Email', 'Google Calendar'],
    tint: 'bg-sky',
  },
  {
    icon: Microscope,
    name: 'Researcher',
    blurb: 'Finds things out and writes them up.',
    say: 'Send me a short news briefing every weekday morning.',
    does: ['Searches the web', 'Reads documents and PDFs', 'Writes short reports'],
    apps: ['The web', 'Your documents', 'A knowledge base'],
    tint: 'bg-lime',
  },
  {
    icon: Banknote,
    name: 'Treasurer',
    blurb: 'Keeps an eye on your money.',
    say: 'Remind customers with overdue invoices.',
    does: ['Tracks payments', 'Chases late invoices', 'Brings disputes to you'],
    apps: ['Stripe', 'Dodo Payments'],
    tint: 'bg-primary text-primary-foreground',
  },
]

const READY = ['Receptionist', 'Inbox assistant', 'Social media helper', 'Daily briefer']

export function RolesSection() {
  return (
    <section id="roles" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <SectionHeading eyebrow="Roles" title="Hire for the role you need.">
        Start from a role, then adapt its instructions and tools to your work. What an employee can
        do depends on the apps, tools, AI model and instructions you give it.
      </SectionHeading>
      <ul className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {ROLES.map((r) => (
          <li key={r.name} className="group flex flex-col gap-4 rounded-3xl glass p-6">
            <span className={`inline-flex size-14 items-center justify-center rounded-[42%_58%_52%_48%/55%_45%_55%_45%] text-ink transition-all duration-300 group-hover:rounded-[58%_42%_48%_52%/45%_55%_45%_55%] ${r.tint}`}>
              <r.icon className="size-6" aria-hidden />
            </span>
            <div>
              <h3 className="font-heading text-2xl font-bold">{r.name}</h3>
              <p className="text-muted-foreground">{r.blurb}</p>
            </div>
            <div className="rounded-2xl bg-muted px-4 py-3 text-sm">
              <span className="block text-xs font-semibold uppercase tracking-widest text-primary">You say</span>
              <span className="font-medium">{r.say}</span>
            </div>
            <ul className="flex flex-col gap-1.5 text-sm">
              {r.does.map((d) => (
                <li key={d} className="flex gap-2">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  {d}
                </li>
              ))}
            </ul>
            <ul className="mt-auto flex flex-wrap gap-1.5 border-t border-border pt-4">
              {r.apps.map((a) => (
                <li key={a} className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                  {a}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap items-center gap-3 rounded-3xl bg-secondary p-6 text-secondary-foreground">
        <p className="mr-2 font-heading text-lg font-bold">Ready-made jobs:</p>
        {READY.map((j) => (
          <span key={j} className="rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium">
            {j}
          </span>
        ))}
        <span className="text-sm text-white/70">Or describe your own job in plain words.</span>
      </div>
    </section>
  )
}
