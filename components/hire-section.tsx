'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { SectionHeading } from './section-heading'

const STEPS = [
  { title: 'Connect an AI.', body: 'An online AI account, or an AI model on your computer.' },
  {
    title: 'Describe the job.',
    body: 'Read my new emails and draft short replies in my style.',
  },
  { title: 'Check the setup.', body: 'Choose the role, instructions, and connections.' },
  { title: 'Hire.', body: 'Create the agent and start its first assignment.' },
  { title: 'Work together.', body: 'Check the output, leave feedback or combine agents.' },
]

const DRAFT = [
  ['Instructions', 'Read each new email. Draft a short reply in the owner’s style.'],
  ['Apps', 'Gmail'],
  ['Routine', 'When you run the task.'],
  ['Ground rules', 'Draft replies for review.'],
  ['Team', 'Reader → Writer → Reviewer.'],
]

export function HireSection() {
  const [active, setActive] = useState(1)
  return (
    <section id="hire" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <SectionHeading eyebrow="Step by step" title="Hire in plain words.">
        Describe a job the way you would to a person. Choose a model and the connections it needs.
      </SectionHeading>
      <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <ol className="flex flex-col gap-3">
          {STEPS.map((s, i) => {
            const on = i === active
            return (
              <li key={s.title}>
                <button
                  type="button"
                  onClick={() => setActive(i)}
                  aria-current={on ? 'step' : undefined}
                  className={`flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition ${
                    on ? 'glass border-primary/40' : 'glass opacity-80 hover:opacity-100'
                  }`}
                >
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-full font-heading text-base font-bold ${
                      i < active ? 'bg-lime text-ink' : on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {i < active ? <Check className="size-4" aria-hidden /> : i + 1}
                  </span>
                  <span>
                    <span className="block font-heading text-lg font-bold">{s.title}</span>
                    <span className="mt-0.5 block text-muted-foreground">{s.body}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="rounded-[2rem] glass p-6">
          <p className="rounded-2xl bg-muted px-4 py-3 text-base font-medium italic">
            &ldquo;Read my new emails, draft short replies in my style, and ask me before
            sending.&rdquo;
          </p>
          <dl className="mt-5 flex flex-col gap-3">
            {DRAFT.map(([k, v], i) => (
              <div
                key={k}
                className={`rounded-2xl border border-border p-4 transition-all duration-500 ${
                  active >= 2 || i === 0 ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-30'
                }`}
              >
                <dt className="text-xs font-semibold uppercase tracking-widest text-primary">{k}</dt>
                <dd className="mt-1 font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 flex items-center justify-between rounded-2xl bg-secondary px-4 py-3 text-secondary-foreground">
            <span className="text-sm font-medium">
              {active >= 3 ? 'Your employee is hired and at work.' : 'Review, then press Hire.'}
            </span>
            <button
              type="button"
              onClick={() => setActive(3)}
              className="rounded-full bg-lime px-4 py-1.5 text-sm font-bold text-ink"
            >
              Hire
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
