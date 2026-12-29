export default function Loading() {
  return (
    <main
      className="max-w-[980px] mx-auto p-6 min-h-dvh motion-safe:animate-pulse"
      aria-busy="true"
    >
      <span role="status" className="sr-only">
        Loading Start…
      </span>
      <div className="h-9 w-32 rounded-xl bg-(--slate-3)" />
      <div className="h-24 w-56 mx-auto mt-12 rounded-xl bg-(--slate-3)" />
      <div className="h-16 max-w-[640px] mx-auto my-10 rounded-2xl bg-(--slate-3)" />
      <div className="grid grid-cols-2 max-700:grid-cols-1 gap-5">
        <div className="rounded-2xl h-64 bg-(--slate-3)" />
        <div className="rounded-2xl h-64 bg-(--slate-3)" />
      </div>
    </main>
  )
}
