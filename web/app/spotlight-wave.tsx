export function SpotlightWave() {
  return (
    <svg
      className="wave [.spotlight_&]:absolute [.spotlight_&]:stroke-(--tint) [.spotlight_&]:stroke-[0.85] [.spotlight_&]:opacity-[0.36]
        [.spotlight_&]:mask-[linear-gradient(90deg,transparent,#000_45%,#000_90%,#0008)] [.spotlight_&]:size-full
        @max-[680px]:[.spotlight_&]:opacity-[0.2] [.feed-sponsor-art_&]:absolute [.feed-sponsor-art_&]:stroke-(--sponsor-accent)
        [.feed-sponsor-art_&]:stroke-[1.15] [.feed-sponsor-art_&]:opacity-[0.42] [.feed-sponsor-art_&]:size-full
        motion-safe:[.feed-sponsor-art_&]:[transition:transform_450ms_ease,opacity_320ms_ease]
        motion-safe:[.feed-sponsor-link:is(:hover,:focus-visible)_&]:transform-[translateX(-5%)_scale(1.06)]
        motion-safe:[.feed-sponsor-link:is(:hover,:focus-visible)_&]:opacity-[0.68]
        [.profile-banner_&]:pointer-events-none [.profile-banner_&]:absolute [.profile-banner_&]:inset-y-0 [.profile-banner_&]:right-0
        [.profile-banner_&]:-z-2 [.profile-banner_&]:h-full [.profile-banner_&]:w-[85%] [.profile-banner_&]:stroke-[#93e5cf]
        [.profile-banner_&]:stroke-[0.85] [.profile-banner_&]:opacity-[0.36]
        [.profile-banner_&]:mask-[linear-gradient(90deg,transparent,#000_36%,#000_70%,transparent)]
        @max-[680px]/profile:[.profile-banner_&]:opacity-[0.2]"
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
