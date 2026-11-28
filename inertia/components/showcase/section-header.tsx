import type { ReactNode } from 'react'

// Shared wrapper for every showcase section (UI-SPEC P1/P3): technical names only in the mono line.
export function ShowcaseSection({
  id,
  title,
  intro,
  components,
  children,
}: {
  id: string
  title: string
  intro: string
  components: string
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titre`} className="scroll-mt-24">
      <div className="mb-6 space-y-2">
        <h2 id={`${id}-titre`} className="text-2xl font-bold">
          {title}
        </h2>
        <p className="max-w-3xl text-base text-muted-foreground">{intro}</p>
        <p className="text-sm font-mono text-muted-foreground">Composants : {components}</p>
      </div>
      {children}
    </section>
  )
}
