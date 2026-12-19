import { Calculator, GraduationCap, Headset, Scale } from 'lucide-react'
import { SectionHeading } from './section-heading'

const MOMENTS = [
  {
    time: '9 am',
    say: 'Read this lease before I sign it.',
    role: 'a lawyer',
    icon: Scale,
    did: 'Reads all 14 pages, marks the two lines that could cost you, and writes what to ask for instead.',
    get: 'One page of notes in plain words.',
    tint: 'bg-sky',
  },
  {
    time: '11 am',
    say: 'Did we make money in March?',
    role: 'an accountant',
    icon: Calculator,
    did: 'Sorts the receipts, adds it up, and finds the supplier who charged you twice.',
    get: 'One number and the three things that moved it.',
    tint: 'bg-lime',
  },
  {
    time: '2 pm',
    say: 'People keep asking if we do gluten-free.',
    role: 'a support agent',
    icon: Headset,
    did: 'Answers the easy messages the way you would, and keeps the tricky ones for you.',
    get: 'Two messages to read instead of forty.',
    tint: 'bg-primary text-primary-foreground',
  },
  {
    time: '6 pm',
    say: 'Help my son with his fractions.',
    role: 'a teacher',
    icon: GraduationCap,
    did: 'Explains it with slices of cake, then another way, for as long as it takes.',
    get: 'Finished homework and a quiet evening.',
    tint: 'bg-card',
  },
]

export function DaySection() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-24">
      <SectionHeading eyebrow="One jelly, many hats" title="Your jelly changes with your day.">
        A small bakery on an ordinary Tuesday. Same employee, four different jobs.
      </SectionHeading>
      <ol className="mt-12 grid gap-5 md:grid-cols-2">
        {MOMENTS.map((m) => (
          <li
            key={m.time}
            className="flex flex-col gap-4 rounded-3xl glass p-6"
          >
            <div className="flex items-center justify-between">
              <span className="font-heading text-lg font-bold text-muted-foreground">{m.time}</span>
              <span className={`inline-flex size-11 items-center justify-center rounded-[40%_60%_55%_45%/50%_45%_55%_50%] text-ink ${m.tint}`}>
                <m.icon className="size-5" aria-hidden />
              </span>
            </div>
            <p className="font-heading text-xl font-semibold">&ldquo;{m.say}&rdquo;</p>
            <div>
              <h3 className="text-lg font-bold">It turns into {m.role}.</h3>
              <p className="mt-1 leading-relaxed text-muted-foreground">{m.did}</p>
            </div>
            <p className="mt-auto rounded-2xl bg-muted px-4 py-3 text-sm font-medium">
              You get: {m.get}
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}
