'use client'

import { Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const sprite = '/editorial/home-computer.svg#'
const eras = [
  { x: 28, y: 0, parts: ['micro', 'cover', 'panel'] },
  { x: 48, y: 0, parts: ['home', 'tube', 'wedge', 'wedge-keys'] },
  { x: 41, y: 5, parts: ['foot', 'compact', 'crt', 'cables', 'peripherals', 'mouse'] },
  { x: 31, y: -4, parts: ['desktop', 'stand', 'monitor', 'keyboard', 'desktop-mouse'] },
  { x: 79, y: -6, parts: ['portable', 'portable-keys', 'portable-screen'] },
  { x: 70, y: -6, parts: ['deck', 'deck-keys', 'lid'] }
] as const

// Each cloud has a central silhouette and a hand-placed spray of smaller
// lobes. Coordinates are relative to the centre of the illustration.
const bursts = [
  {
    core: 'scale(1.2 1)',
    lobes: [
      [-176, -72, 0.55],
      [-58, -128, 0.5],
      [67, -135, 0.65],
      [171, -48, 0.52],
      [154, 64, 0.7],
      [45, 126, 0.5],
      [-70, 138, 0.64],
      [-165, 56, 0.54]
    ]
  },
  {
    core: 'rotate(-16) scale(1.55 .82)',
    lobes: [
      [-213, -15, 0.68],
      [-118, -92, 0.45],
      [19, -121, 0.53],
      [160, -89, 0.9],
      [212, 14, 0.48],
      [94, 78, 0.57],
      [-78, 107, 0.63],
      [-184, 90, 0.48]
    ]
  },
  {
    core: 'rotate(75) scale(1.32 1.13)',
    lobes: [
      [-142, -63, 0.51],
      [-72, -145, 0.8],
      [48, -151, 0.63],
      [142, -88, 0.48],
      [129, 51, 0.62],
      [21, 130, 0.76],
      [-118, 91, 0.45]
    ]
  },
  {
    core: 'rotate(24) scale(1.48 .88)',
    lobes: [
      [-186, -95, 0.75],
      [-97, -139, 0.43],
      [16, -92, 0.55],
      [145, -55, 0.67],
      [198, 49, 0.62],
      [104, 121, 0.82],
      [-28, 112, 0.49],
      [-154, 55, 0.53],
      [-205, 8, 0.32]
    ]
  },
  {
    core: 'scale(1.55 1.18)',
    lobes: [
      [-213, 7, 0.53],
      [-155, -90, 0.84],
      [-42, -143, 0.5],
      [84, -128, 0.74],
      [196, -57, 0.59],
      [209, 44, 0.45],
      [132, 110, 0.7],
      [15, 143, 0.43],
      [-89, 112, 0.74],
      [-179, 76, 0.44]
    ]
  }
] as const
const interval = 1250
const finalStart = (eras.length - 1) * interval

function timeline(scene: SVGSVGElement, onEnd: () => void) {
  const tracks: Animation[] = []
  function animate(
    part: string,
    frames: Keyframe[],
    delay: number,
    duration: number,
    iterations = 1
  ) {
    const layer = scene.querySelector<SVGElement>('[data-part="' + part + '"]')!
    const track = layer.animate(frames, { delay, duration, iterations, fill: 'both' })
    if (part === 'activity') track.onfinish = onEnd
    tracks.push(track)
  }
  const ease = 'cubic-bezier(.2,.75,.25,1)'
  eras.forEach(({ parts }, index) => {
    const rest = { opacity: 1, transform: 'scale(1)' }
    const frames: Keyframe[] = [
      { opacity: 0, transform: 'scale(.58)', offset: 0, easing: ease },
      { opacity: 1, transform: 'scale(1.035)', offset: 0.106, easing: ease },
      { ...rest, offset: 0.19 }
    ]
    if (index < eras.length - 1) {
      frames.push(
        { ...rest, offset: 0.9, easing: 'ease-in' },
        { opacity: 0, transform: 'scale(.52)', offset: 1 }
      )
    } else frames.push({ ...rest, offset: 1 })
    animate(parts[0], frames, index * interval, interval)
  })
  bursts.forEach((_, index) => {
    const start = (index + 1) * interval - 135
    animate(
      'burst-' + index,
      [
        { opacity: 0, transform: 'scale(.26)', easing: 'ease-out' },
        { opacity: 1, transform: 'scale(.72)', offset: 0.31, easing: 'ease-in-out' },
        { opacity: 1, transform: 'scale(.87)', offset: 0.55 },
        { opacity: 0, transform: 'scale(.99)', offset: 1 }
      ],
      start,
      445
    )
    animate(
      'cloud-' + index,
      [
        { opacity: 1, transform: 'scale(1.38)', offset: 0 },
        { opacity: 1, transform: 'scale(1)', offset: 0.56, easing: ease },
        { opacity: 0, transform: 'scale(.38)', offset: 1 }
      ],
      start,
      315
    )
  })
  animate('lights', [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], 250, 340, 3)
  animate('stars', [{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], 0, interval, eras.length)
  animate('cursor', [{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }], interval * 2, 540, 2)
  animate(
    'pointer',
    [
      { transform: 'translate(-62px, 5px)' },
      { transform: 'translate(-25px, -32px)', offset: 0.65, easing: ease },
      { transform: 'translate(0, 0)' }
    ],
    interval * 3 + 200,
    760
  )
  // Project a rigid lid around the deck's rear edge in the sheared hinge frame.
  // At zero degrees the lid covers the deck. Its back faces us until we
  // see the edge, where the projected height changes sign.
  const opening = finalStart + 250
  const duration = 920
  const openAngle = Math.acos(-0.13 / 0.54)
  const edgeAngle = Math.atan(0.49 / 0.94)
  const hinge = Array.from({ length: 61 }, (_, i) => {
    const t = i / 60
    const angle = (openAngle * (1 - Math.cos(Math.PI * t))) / 2
    const depth = Math.cos(angle)
    const height = 0.94 * Math.sin(angle) - 0.49 * depth
    return {
      transform: `scaleY(${height}) skewX(${Math.atan(0.54 * depth)}rad)`
    }
  })
  animate('hinge', hinge, opening, duration)
  // Scale only the local thickness below each edge, keeping the hinge
  // and key tops stationary. The unanimated sprite is the slim final pose.
  for (const [part, from] of [
    ['front-edge', 'scaleY(3.3)'],
    ['side-edge', 'scaleY(3.3)'],
    ['lid-edge', 'translate(5px,-2px)']
  ] as const) {
    animate(
      part,
      [{ transform: from, easing: 'ease-in-out' }, { transform: 'none' }],
      opening,
      duration
    )
  }
  const edge = Math.acos(1 - (2 * edgeAngle) / openAngle) / Math.PI
  animate(
    'back',
    [{ opacity: 1, easing: 'steps(1,end)' }, { opacity: 0 }],
    opening,
    duration * edge
  )
  animate('screen-light', [{ opacity: 1 }, { opacity: 0 }], opening + duration * 0.62, 300)
  animate('deck-shadow', [{ opacity: 0.55 }, { opacity: 0 }], opening, duration * 0.78)
  // Split the workspace horizontally, then divide the right column.
  // Only the window frames resize so code and terminal glyphs keep their proportions.
  const boot = opening + duration
  const enter = [
    { opacity: 0, transform: 'translateY(6px)', easing: ease },
    { opacity: 1, transform: 'none' }
  ]
  animate('workspaces', enter, boot, 180)
  animate('editor', enter, boot + 150, 240)
  animate(
    'editor-frame',
    [{ transform: `scaleX(${233 / 124})`, easing: ease }, { transform: 'none' }],
    boot + 520,
    310
  )
  animate('shell', enter, boot + 675, 230)
  animate(
    'shell-frame',
    [{ transform: `scaleY(${108 / 55})`, easing: ease }, { transform: 'none' }],
    boot + 980,
    300
  )
  animate('activity', enter, boot + 1140, 250)
  return tracks
}

// One tick per keystroke. Commands and telemetry are illustrative only.
const commands = [
  { input: 'git status -sb', output: ['## main', ' M feeds.ts'], cpu: [12, 11, 13, 18, 14] },
  { input: 'bun test', output: ['✓ feeds.test.ts', '24 pass   0 fail'], cpu: [12, 13, 21, 32, 22] },
  { input: 'bun run build', output: ['Bundling…', '✓ Built in 1.2s'], cpu: [16, 13, 15, 37, 29] },
  { input: 'fastfetch', output: [], cpu: [19, 14, 17, 16, 13] }
] as const
// Sample once per second, independently of the terminal's typing cadence.
const ticksPerSecond = 8
const samples = commands.flatMap(({ cpu }) => cpu)
const commandTicks = commands[0].cpu.length * ticksPerSecond
const cycle = samples.length * ticksPerSecond

function Desktop({ paused }: { paused: boolean }) {
  const [tick, setTick] = useState(0)
  const panel = useRef<SVGGElement>(null)
  useEffect(() => {
    if (paused || !panel.current) return
    let timer: number | undefined
    const observer = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer)
      if (entry.isIntersecting) {
        timer = window.setInterval(() => setTick((t) => (t + 1) % cycle), 1000 / ticksPerSecond)
      }
    })
    observer.observe(panel.current)
    return () => {
      observer.disconnect()
      window.clearInterval(timer)
    }
  }, [paused])
  const index = Math.floor(tick / commandTicks)
  const { input, output } = commands[index]
  const step = tick % commandTicks
  const typed = input.slice(0, Math.max(0, step - 4))
  const elapsed = step - input.length - 6
  const fetched = index === commands.length - 1 && elapsed >= 5
  const history = commands.slice(0, index).flatMap((cmd) => ['❯ ' + cmd.input, ...cmd.output])
  const rows = fetched
    ? []
    : [
        ...history,
        '❯ ' + typed,
        ...output.slice(0, elapsed < 0 ? 0 : elapsed < 10 ? 1 : 2),
        ...(elapsed >= 10 ? ['❯ '] : [])
      ]
  const visible = rows.slice(-5)
  const typing = step > 4 && elapsed < 0
  const cursor = fetched || elapsed >= 10 ? 14 : 14 + typed.length * 4.22
  const second = Math.floor(tick / ticksPerSecond)
  const cpu = samples[second]
  const memory = cpu >= 25 ? 50 : cpu >= 16 ? 49 : 48
  const points = Array.from({ length: samples.length }, (_, i) => {
    const value = samples[(second + 1 + i) % samples.length]
    return `${6 + (i * 89) / (samples.length - 1)},${30 - value * 0.4}`
  }).join(' ')
  return (
    <g data-part="session" ref={panel} fontFamily="monospace" fontSize="7" fill="#d7e8ff">
      <svg width="101" height="54" overflow="hidden" aria-hidden="true">
        {rows.length < 5 && (
          <use href={sprite + 'fastfetch'} y={fetched ? 0 : (1 - rows.length) * 10} />
        )}
        {visible.map((line, i) => (
          <text
            key={line}
            x="6"
            y={50 - (visible.length - 1 - i) * 10}
            fill={line.startsWith('❯') ? '#e0eaff' : '#91f7d7'}
          >
            {line}
          </text>
        ))}
        {fetched && (
          <text x="6" y="50" fill="#91f7d7">
            ❯
          </text>
        )}
        {(typing || ((elapsed < 0 || elapsed >= 10 || fetched) && tick % 8 < 4)) && (
          <rect x={cursor} y="43" width="4" height="8" fill="#dcf6ff" />
        )}
      </svg>
      <g transform="translate(0 63)">
        <use href={sprite + 'monitor-base'} />
        <text x="81" y="10">
          {cpu}%
        </text>
        <polyline
          points={points + ' 95,30 6,30'}
          fill="#255e5c"
          stroke="#86ead4"
          strokeWidth="1.4"
        />
        <text x="81" y="40">
          {memory}%
        </text>
        <path
          d={`M23 37h${memory * 0.53}`}
          stroke="#bcabff"
          strokeWidth="5"
          strokeDasharray="1 4"
        />
      </g>
    </g>
  )
}

type State = 'static' | 'playing' | 'paused' | 'desktop' | 'frozen'
export function ComputerHistory() {
  const svg = useRef<SVGSVGElement>(null)
  const tracks = useRef<Animation[]>([])
  const replay = useRef<(() => void) | null>(null)
  const [state, setState] = useState<State>('static')
  // Hydrate only the final illustration. Earlier frames and transition effects
  // are needed only when the browser will animate them.
  const [animate, setAnimate] = useState(false)
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setAnimate(!motion.matches && !!svg.current?.animate)
    update()
    motion.addEventListener('change', update)
    return () => motion.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (!animate) {
      setState('static')
      return
    }
    function clear() {
      for (const track of tracks.current) {
        track.onfinish = null
        track.cancel()
      }
      tracks.current = []
    }
    function start() {
      clear()
      if (!svg.current) return
      tracks.current = timeline(svg.current, () => {
        clear()
        setState('desktop')
      })
      setState('playing')
    }
    replay.current = start
    start()
    return () => {
      replay.current = null
      clear()
    }
  }, [animate])
  function toggle() {
    if (state === 'desktop' || state === 'frozen') {
      setState(state === 'desktop' ? 'frozen' : 'desktop')
      return
    }
    for (const track of tracks.current) {
      if (state === 'playing') {
        if (track.playState !== 'finished') track.pause()
      } else if (track.playState === 'paused') track.play()
    }
    setState(state === 'playing' ? 'paused' : 'playing')
  }
  const desktop = state === 'desktop' || state === 'frozen'
  const running = state === 'playing' || state === 'desktop'
  const Icon = running ? Pause : Play
  const frames = animate ? eras : eras.slice(-1)
  const effects = animate ? bursts : []
  return (
    <div className="relative w-[min(88%,370px)] mx-auto @max-[700px]:mt-3 @min-[700px]:absolute @min-[700px]:top-0 @min-[700px]:right-[1.5%] @min-[700px]:h-full @min-[700px]:w-[44%]">
      <svg
        ref={svg}
        viewBox="0 0 550 430"
        role="img"
        aria-label="Personal computers evolve from a switch-panel kit to a laptop with a tiled Linux desktop."
        className="block w-full! h-auto! @min-[700px]:h-full!"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <title>Personal computers through the decades</title>
        <use href={sprite + 'background'} />
        <use data-part="stars" href={sprite + 'stars'} />
        {frames.map(({ parts, x, y }, index) => (
          <g key={parts[0]} transform={`translate(${x} ${y})`}>
            <g
              data-part={parts[0]}
              style={{ transformOrigin: `${275 - x}px ${215 - y}px` }}
              opacity={index === frames.length - 1 ? 1 : 0}
            >
              {parts.map((part) => (
                <g key={part}>
                  {part === 'deck' && (
                    <>
                      <g transform="matrix(1 .216 0 1 12 320)">
                        <use data-part="front-edge" href={sprite + 'front-edge'} />
                      </g>
                      <g transform="matrix(1 -.706 0 1 280 378)">
                        <use data-part="side-edge" href={sprite + 'side-edge'} />
                      </g>
                    </>
                  )}
                  {part === 'lid' ? (
                    <g transform="matrix(1 .216 0 1 112 248)">
                      <path
                        data-part="deck-shadow"
                        opacity="0"
                        d="M0 0H270L170 91H-100Z"
                        fill="#00141c"
                      />
                      <g data-part="hinge" transform="matrix(1 0 -.13 1.028 0 0)">
                        <use data-part="lid-edge" href={sprite + 'lid-edge'} />
                        <use href={sprite + 'lid'} />
                        <rect
                          data-part="screen-light"
                          opacity="0"
                          x="5"
                          y="-181"
                          width="262"
                          height="175"
                          rx="5"
                          fill="#08151e"
                        />
                        <use data-part="back" opacity="0" href={sprite + 'lid-back'} />
                        <use data-part="workspaces" href={sprite + 'workspaces'} />
                        <g transform="translate(19 -142)">
                          <g data-part="editor">
                            <use data-part="editor-frame" href={sprite + 'editor-frame'} />
                            <use href={sprite + 'code'} />
                          </g>
                        </g>
                        <g transform="translate(151 -142)">
                          <g data-part="shell">
                            <use data-part="shell-frame" href={sprite + 'shell-frame'} />
                            {!desktop && <use href={sprite + 'shell'} />}
                          </g>
                          <g transform="translate(0 63)">
                            <use
                              data-part="activity"
                              opacity={desktop ? 0 : 1}
                              href={sprite + 'activity'}
                            />
                          </g>
                          {desktop && <Desktop paused={state === 'frozen'} />}
                        </g>
                      </g>
                    </g>
                  ) : (
                    <use href={sprite + part} />
                  )}
                  {part === 'panel' && <use data-part="lights" href={sprite + 'lights'} />}
                  {part === 'crt' && <use data-part="cursor" href={sprite + 'cursor'} />}
                  {part === 'monitor' && <use data-part="pointer" href={sprite + 'pointer'} />}
                </g>
              ))}
            </g>
          </g>
        ))}
        <g transform="translate(275 215)">
          {effects.map(({ core, lobes }, index) => (
            <g key={core} data-part={'burst-' + index} opacity="0">
              {lobes.map(([x, y, size]) => (
                <g key={x} transform={`rotate(${Math.round((Math.atan2(y, x) * 180) / Math.PI)})`}>
                  <path
                    d={`M${Math.round(Math.hypot(x, y) + size * 95)} 0h${size * 42}`}
                    stroke={y % 2 ? '#bc9aff' : '#95ebd8'}
                    strokeWidth="4"
                    opacity=".62"
                  />
                  <use
                    href={sprite + 'puff'}
                    transform={`translate(${Math.round(Math.hypot(x, y))} 0) scale(${size})`}
                  />
                </g>
              ))}
              <g data-part={'cloud-' + index}>
                {lobes.map(([x, y, size]) => (
                  <use
                    key={x}
                    href={sprite + 'puff'}
                    transform={`translate(${x * 0.55} ${y * 0.55}) scale(${size + 0.24})`}
                  />
                ))}
                <use href={sprite + 'puff'} transform={core} />
              </g>
            </g>
          ))}
        </g>
      </svg>
      {state !== 'static' && (
        <div className="absolute top-2 right-0 flex motion-reduce:hidden">
          <button
            type="button"
            onClick={toggle}
            className="grid place-items-center size-10 rounded-full text-[#9bd9cc] hover:bg-white/10 focus-visible:bg-white/10"
            aria-label={
              (running ? 'Pause' : 'Resume') +
              (desktop ? ' desktop animation' : ' computer evolution')
            }
          >
            <Icon className="size-4!" />
          </button>
          {desktop && (
            <button
              type="button"
              onClick={() => replay.current?.()}
              aria-label="Replay computer evolution"
              className="grid place-items-center size-10 rounded-full text-[#9bd9cc] hover:bg-white/10 focus-visible:bg-white/10"
            >
              <RotateCcw className="size-4!" />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
