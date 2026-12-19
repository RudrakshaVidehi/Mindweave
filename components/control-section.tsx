'use client'

import { Brain, MessageSquareQuote, Puzzle, ShieldCheck, Sparkles } from 'lucide-react'
import { SectionHeading } from './section-heading'

const RULES = [
  'Choose the credentials and apps each agent can use.',
  'Inspect what each agent returned in Run history.',
  'Pause learning or forget an individual example.',
  'Add an explicit WhatsApp step to send a workflow result.',
]

export function ControlSection() {
  return (
    <section id="control" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <div className="grid gap-12 lg:grid-cols-2">
        <div>
          <SectionHeading eyebrow="Safety" title="You stay the boss.">
            Choose what the agent can access when you set it up. Review its output in the workspace.
          </SectionHeading>
          <ul className="mt-8 flex flex-col gap-3">
            {RULES.map((r) => (
              <li key={r} className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <span className="text-lg">{r}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted-foreground">
            Keep the workspace service running while tasks are in progress.
          </p>
        </div>
        <div className="rounded-[2rem] glass p-6">
          <h3 className="font-heading text-2xl font-bold">Run history</h3>
          <p className="mt-3 text-muted-foreground">Follow each handoff. Review the final result and open the agent’s Experience panel to give feedback.</p>
        </div>
      </div>

      <div className="mt-24 grid gap-12 lg:grid-cols-[1.1fr_1fr]">
        <div className="order-2 rounded-[2rem] glass p-6 lg:order-1">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-2xl font-bold">Chief of Staff</h3>
            <span className="rounded-full bg-lime px-3 py-1 text-xs font-bold text-ink">Memory on</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">What it has learned</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Learn icon={Brain} title="Memory" items={['Replies are short and signed with your first name.', 'No meetings before 10:00.']} />
            <Learn icon={MessageSquareQuote} title="Coaching" items={['“Shorter, and never promise a date.”', 'Used in related tasks.']} />
            <Learn icon={Puzzle} title="Examples" items={['Invoice reply', 'Weekly briefing', 'Inbox summary']} />
          </div>
        </div>
        <div className="order-1 lg:order-2">
          <SectionHeading eyebrow="Self-improving" title="They get better at the job.">
            The Experience panel saves successful examples. Add a correction once and the agent can apply it on similar work.
          </SectionHeading>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-muted px-4 py-2 text-sm font-medium">
            <Sparkles className="size-4 text-primary" aria-hidden />
            Feedback stays attached to the agent.
          </p>
        </div>
      </div>
    </section>
  )
}

function Learn({
  icon: Icon,
  title,
  items,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  items: string[]
}) {
  return (
    <div className="rounded-2xl bg-muted p-4">
      <Icon className="size-5 text-primary" />
      <h4 className="mt-2 font-heading font-bold">{title}</h4>
      <ul className="mt-2 flex flex-col gap-2 text-sm text-muted-foreground">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  )
}
