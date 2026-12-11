import type { ReactNode } from 'react'

export function GuideHero({
  label,
  title,
  children,
  actions,
  illustration,
  tone
}: {
  label: string
  title: string
  children: ReactNode
  actions: ReactNode
  illustration: ReactNode
  tone: 'mint' | 'violet'
}) {
  return (
    <section
      className={`relative isolate grid items-center gap-8 overflow-hidden rounded-[22px] border border-solid border-(--edge) bg-(--slate-2) p-[clamp(22px,4vw,56px)] min-[1120px]:grid-cols-[1.4fr_1fr] ${tone === 'mint' ? '[--ink:var(--mint-11)] [--edge:var(--mint-6)] [--wash:var(--mint-3)]' : '[--ink:var(--violet-11)] [--edge:var(--violet-6)] [--wash:var(--violet-3)]'}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-1 [background:radial-gradient(ellipse_at_100%_0%,var(--wash),transparent_70%)]"
      />
      <div>
        <p className="mb-4 font-mono text-xs font-bold uppercase tracking-[.18em] text-(--ink)!">
          {label}
        </p>
        <h1 className="max-w-[17ch] text-[clamp(34px,4.6vw,68px)] leading-[1.02] tracking-[-.055em]">
          {title}
        </h1>
        <p className="mt-5 max-w-[56ch] text-[16px] leading-relaxed text-(--soft)">{children}</p>
        <div className="mt-6 flex flex-wrap items-center gap-5">{actions}</div>
      </div>
      <div className="min-w-0 rounded-xl border border-solid border-(--edge) bg-(--slate-1) p-5 shadow-xl">
        {illustration}
      </div>
    </section>
  )
}
