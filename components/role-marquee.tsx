const ROLES = [
  'Writer', 'Designer', 'Researcher', 'Coder', 'Support', 'Marketer', 'Analyst', 'Lawyer',
  'Teacher', 'Sales', 'HR', 'Accountant', 'Founder', 'Assistant Manager', 'Receptionist', 'Coach',
]
const TINTS = ['bg-sky', 'bg-lime', 'bg-primary text-primary-foreground', 'bg-white/70']

export function RoleMarquee() {
  const row = [...ROLES, ...ROLES]
  return (
    <section aria-label="Roles one jelly can become" className="overflow-hidden border-y border-white/70 bg-white/30 py-6 backdrop-blur-md">
      <div className="flex w-max animate-marquee gap-3" style={{ animation: 'marquee 40s linear infinite' }}>
        {row.map((r, i) => (
          <span
            key={`${r}-${i}`}
            aria-hidden={i >= ROLES.length}
            className={`whitespace-nowrap rounded-full border border-border px-5 py-2 text-base font-semibold text-ink ${TINTS[i % TINTS.length]}`}
          >
            {r}
          </span>
        ))}
      </div>
    </section>
  )
}
