'use client'

import { useState } from 'react'
import { Check, MessageCircle } from 'lucide-react'
import { SectionHeading } from './section-heading'

const MEMBERS = [
  { name: 'Chat Employee', note: 'Talks with you. Assigns the work and replies where you asked.', tint: 'bg-sky' },
  { name: 'Orchestrator', note: 'Hands parts to the team and reviews what comes back.', tint: 'bg-primary text-primary-foreground', badge: 'Reviewing' },
  { name: 'Reader', note: 'Sorts new email and flags what is urgent.', tint: 'bg-lime', reports: 'Orchestrator' },
  { name: 'Writer', note: 'Drafts short replies in your style.', tint: 'bg-lime', reports: 'Orchestrator' },
]

const FLOW = [
  ['The lead shares out the job.', 'One part for each teammate.'],
  ['A result can go to multiple teammates.', 'One reads the new emails. One drafts the replies.'],
  ['A reviewer can combine the results.', 'Then brings them to you.'],
]

export function TeamSection() {
  const [approved, setApproved] = useState(false)
  return (
    <section id="team" className="scroll-mt-20 bg-secondary py-24 text-secondary-foreground">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading eyebrow="Visual workflows" title="Connect your specialists.">
          Give the team an overall prompt and wire the handoffs. Each specialist sees the results you route to it.
        </SectionHeading>

        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          <ol className="flex flex-col gap-4">
            {FLOW.map(([t, b], i) => (
              <li key={t} className="flex gap-4 rounded-3xl glass-dark p-5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lime font-heading font-bold text-ink">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-heading text-xl font-bold">{t}</h3>
                  <p className="mt-1 text-white/70">{b}</p>
                </div>
              </li>
            ))}
            <li className="flex items-center justify-between gap-4 rounded-3xl glass p-5 text-card-foreground">
              <div className="flex items-center gap-3">
                <MessageCircle className="size-5 text-primary" aria-hidden />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-primary">Workflow example</p>
                  <p className="font-medium">
                    {approved ? 'Three drafts reviewed.' : 'Three replies drafted. Mark them reviewed?'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setApproved(true)}
                disabled={approved}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:bg-lime disabled:text-ink"
              >
                {approved && <Check className="size-4" aria-hidden />}
                {approved ? 'Reviewed' : 'Review'}
              </button>
            </li>
            <li className="text-sm text-white/60">
              In the workspace, start a run from the workflow’s task form.
            </li>
          </ol>

          <ul className="grid gap-4 sm:grid-cols-2">
            {MEMBERS.map((m) => (
              <li key={m.name} className="flex flex-col gap-3 rounded-3xl glass p-5 text-card-foreground">
                <div className="flex items-center justify-between">
                  <span className={`inline-flex size-12 items-center justify-center rounded-[45%_55%_50%_50%/55%_45%_55%_45%] font-heading text-lg font-bold text-ink ${m.tint}`}>
                    {m.name[0]}
                  </span>
                  {m.badge && (
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                      {m.badge}
                    </span>
                  )}
                </div>
                <h3 className="font-heading text-lg font-bold">{m.name}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{m.note}</p>
                {m.reports && (
                  <p className="mt-auto text-xs font-semibold text-primary">Reports to {m.reports}</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
