'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { BRAND } from '@/lib/brand'
import { SectionHeading } from './section-heading'

const FAQS = [
  {
    q: `What is ${BRAND.name}?`,
    a: `${BRAND.name} is a workspace for running AI agents on your computer or server. Choose a model, describe each specialist’s job, and give them tasks individually or as a team.`,
  },
  {
    q: 'Why is it made of jelly?',
    a: 'Jelly can take any shape and still be the same jelly. You get to know one character, and it changes to suit the work. Pull hard and a piece comes off with its own job, like an Assistant Manager or a Receptionist.',
  },
  {
    q: 'How do I hire an AI employee?',
    a: 'Download the app and open it. Connect an AI model, then describe the job. Choose its role and connect the apps it needs. Then assign a task and review its output in Run history.',
  },
  {
    q: 'Which employees can I hire?',
    a: 'Choose from ten specialist avatars, including Writer, Researcher, Coder, Support and Analyst. There are also ready-made jobs such as Receptionist, Inbox assistant, Social media helper and Daily briefer. Or describe your own.',
  },
  {
    q: 'How does an employee’s team work?',
    a: 'Use Combine agents to give the team one prompt. Connect agents to define the order they work in and choose when each handoff should run. Every agent receives the results that reach it.',
  },
  {
    q: 'Will it send anything without asking?',
    a: 'The studio sends a WhatsApp message only if you configure it on a solo agent or add a WhatsApp send step to a workflow. Check the recipient before running.',
  },
  {
    q: 'How do employees get better at their jobs?',
    a: 'With learning on, agents save examples from completed tasks. Add feedback in Experience, and the agent can reuse relevant examples and corrections on later tasks.',
  },
  {
    q: 'Which AI models can I use?',
    a: 'Your own account with the major online providers, or a model that runs on your own computer. You add a key once in Settings.',
  },
  {
    q: 'Where is my data?',
    a: 'On your computer. Keys and logins you save are stored encrypted. Work you send to an online AI provider or a connected app is processed by that service; a local model keeps that part on your machine.',
  },
  {
    q: 'What does it cost to run?',
    a: 'Running it yourself is free. You pay your AI provider for what you use and any connected services. Hosted plans, where we run it for you, are coming soon.',
  },
]

export function FaqSection() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 py-24">
      <SectionHeading align="center" eyebrow="FAQ" title="Fair questions." />
      <ul className="mt-10 flex flex-col gap-3">
        {FAQS.map((f, i) => {
          const isOpen = open === i
          return (
            <li key={f.q} className="rounded-2xl glass">
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-${i}`}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-4 p-5 text-left font-heading text-lg font-bold"
                >
                  {f.q}
                  <Plus
                    aria-hidden
                    className={`size-5 shrink-0 text-primary transition-transform duration-300 ${isOpen ? 'rotate-45' : ''}`}
                  />
                </button>
              </h3>
              <div
                id={`faq-${i}`}
                role="region"
                className={`grid transition-all duration-300 ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
              >
                <div className="overflow-hidden">
                  <p className="px-5 pb-5 leading-relaxed text-muted-foreground">{f.a}</p>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
