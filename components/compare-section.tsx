import { Check, Minus } from 'lucide-react'
import { BRAND } from '@/lib/brand'
import { SectionHeading } from './section-heading'

const COLS = [BRAND.name, 'Hosted AI agents', 'Chatbots', 'DIY frameworks']
const ROWS: { label: string; values: (string | boolean)[] }[] = [
  { label: 'What it is', values: ['AI employees you hire', 'One agent in a vendor’s cloud', 'A chat window', 'Code you assemble'] },
  { label: 'Runs on', values: ['Your computer or server', 'The vendor’s cloud', 'The vendor’s cloud', 'Your servers'] },
  { label: 'Source on GitHub', values: [true, false, false, true] },
  { label: 'AI model', values: ['Your choice, or local', 'Their choice', 'Their choice', 'Your choice'] },
  { label: 'Visual workflows', values: [true, 'Varies', false, 'You build it'] },
  { label: 'Teams of roles', values: [true, false, false, 'You build it'] },
  { label: 'No code to set up', values: [true, true, true, false] },
]

export function CompareSection() {
  return (
    <section id="compare" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <SectionHeading eyebrow="Compare" title={`How ${BRAND.name} compares`}>
        Most AI agents run on their maker&apos;s computers with their maker&apos;s model.{' '}
        {BRAND.name} runs on yours, with the AI you choose, as employees you hire for particular
        jobs.
      </SectionHeading>
      <div className="mt-10 overflow-x-auto rounded-3xl glass">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <caption className="sr-only">Comparison of {BRAND.name} with other approaches</caption>
          <thead>
            <tr>
              <th scope="col" className="p-4"><span className="sr-only">Feature</span></th>
              {COLS.map((c, i) => (
                <th
                  key={c}
                  scope="col"
                  className={`p-4 font-heading text-base font-bold ${i === 0 ? 'bg-primary text-primary-foreground' : ''}`}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.label} className="border-t border-border">
                <th scope="row" className="p-4 font-semibold text-muted-foreground">{r.label}</th>
                {r.values.map((v, i) => (
                  <td key={i} className={`p-4 ${i === 0 ? 'bg-primary/5 font-semibold' : ''}`}>
                    {typeof v === 'boolean' ? (
                      v ? (
                        <>
                          <Check className="size-5 text-primary" aria-hidden />
                          <span className="sr-only">Yes</span>
                        </>
                      ) : (
                        <>
                          <Minus className="size-5 text-muted-foreground" aria-hidden />
                          <span className="sr-only">No</span>
                        </>
                      )
                    ) : (
                      v
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
