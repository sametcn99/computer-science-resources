export function SpotlightWave() {
  return (
    <svg
      className="wave"
      aria-hidden="true"
      viewBox="0 0 640 240"
      preserveAspectRatio="none"
      fill="none"
    >
      {Array.from({ length: 30 }, (_, i) => {
        const path = `M0 ${125 + i * 4} C 152 ${245 + i * 2}, 182 ${-65 + i * 5}, 355 ${89 + i * 3} S 528 ${241 - i * 6}, 665 ${30 + i * 4}`
        return <path key={path} d={path} />
      })}
    </svg>
  )
}
