export function SectionHeading({
  eyebrow,
  title,
  children,
  align = 'left',
}: {
  eyebrow?: string
  title: string
  children?: React.ReactNode
  align?: 'left' | 'center'
}) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {eyebrow && (
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-primary">
          {eyebrow}
        </p>
      )}
      <h2 className="text-balance text-4xl font-extrabold leading-tight sm:text-5xl">{title}</h2>
      {children && (
        <p className="mt-4 text-pretty text-lg leading-relaxed opacity-70">
          {children}
        </p>
      )}
    </div>
  )
}
