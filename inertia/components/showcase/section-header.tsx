import type { ReactNode } from 'react'

/** A titled row of specimens inside a generic section. */
export function SpecimenRow({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-base font-bold mb-4">{title}</h3>
      <div className="flex flex-wrap items-end gap-4">{children}</div>
    </div>
  )
}

/** One component variant with its technical name in small mono type (D-14). */
export function Specimen({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1">
      {children}
      <span className="text-sm font-mono text-muted-foreground">{name}</span>
    </div>
  )
}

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
