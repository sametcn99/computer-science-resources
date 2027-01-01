import { Pause, Play } from 'lucide-react'
import { useState } from 'react'

const keys = [
  {
    color: '#c1a5ff',
    position: 'translate(182 83)',
    symbol: 'M-7-13h-7l-6 9-10 3 10 4 6 9h7m14-25h7l6 9 10 3-10 4-6 9H7',
    trace: 'M179 120l-62 36H62',
    delay: '0s'
  },
  {
    color: '#ffb378',
    position: 'translate(354 83)',
    symbol: 'm-5-13-17 25M15-13-2 12m-19-18h43M-29 5h43',
    trace: 'M390 110l40-23h70',
    delay: '1.6s'
  },
  {
    color: '#85ebd4',
    position: 'translate(268 132) scale(1.17)',
    symbol: 'm-17-9-16 9 16 8M17-9l16 9-16 8M9-14-9 14',
    trace: 'M326 166l60 34h106',
    delay: '3.2s'
  }
]

export function ToolKeys() {
  const [paused, setPaused] = useState(false)
  const Icon = paused ? Play : Pause
  const action = paused ? 'Resume keyboard animation' : 'Pause keyboard animation'
  return (
    <>
      <button
        type="button"
        onClick={() => setPaused(!paused)}
        aria-label={action}
        title={action}
        className="absolute top-2 right-2 size-10 rounded-full text-[#9bd9cc] hover:bg-white/10 focus-visible:bg-white/10 motion-reduce:hidden @max-[620px]:hidden"
      >
        <Icon className="size-4!" />
      </button>
      <svg
        aria-hidden="true"
        viewBox="0 0 540 240"
        fill="none"
        className={
          'absolute -z-10 inset-y-0 right-[2%] h-full w-[43%] @max-[620px]:hidden ' +
          (paused ? '**:[animation-play-state:paused]!' : '')
        }
      >
        <defs>
          <radialGradient id="key-fog">
            <stop stopColor="#4bf7de" stopOpacity=".19" />
            <stop offset="1" stopColor="#266557" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="key-cap" x2="0" y2="1">
            <stop stopColor="#20544b" />
            <stop offset="1" stopColor="#112723" />
          </linearGradient>
          <linearGradient id="key-edge" x2="1" y2="0">
            <stop stopColor="#204b41" />
            <stop offset=".5" stopColor="#0d201f" />
            <stop offset="1" stopColor="#0e1716" />
          </linearGradient>
        </defs>
        <ellipse cx="265" cy="132" rx="265" ry="148" fill="url(#key-fog)" />
        <g stroke="#58aa94" strokeWidth="1.25" opacity=".55">
          <path d="M16 139h88l49-28h57m-157 69h58l50-29h66m-82 50 60-35m-80 50 58-34m-62-144h52l88 50M398 130l50-29h72M119 100 71 73H24M314 179l56 32h66m-47-70 43 25h74m-108-16 51 30h30M322 61l42-25h70" />
          <path stroke="#80f3dd" d="M343 82l56-33h66" />
        </g>
        <g fill="#88f9dd">
          <circle cx="62" cy="156" r="3" />
          <circle cx="492" cy="200" r="3" />
          <circle cx="465" cy="49" r="3" />
        </g>
        <g fill="#b4a8ff">
          <circle cx="121" cy="38" r="3" />
          <circle cx="500" cy="87" r="3" />
          <circle cx="111" cy="180" r="3" />
        </g>
        {keys.map(({ color, trace, delay }) => (
          <g key={trace} stroke={color} strokeLinecap="round">
            <path d={trace} strokeWidth="1.5" opacity=".55" />
            <path
              d={trace}
              pathLength="100"
              strokeDasharray="18 100"
              strokeWidth="3"
              opacity="0"
              className="motion-safe:animate-tool-signal"
              style={{ animationDelay: delay }}
            />
          </g>
        ))}
        {keys.map(({ color, position, symbol, delay }) => (
          <g
            key={symbol}
            color={color}
            transform={position}
            stroke="currentColor"
            strokeLinejoin="round"
          >
            <path
              d="M-68 0v30q0 6 7 10l53 28q8 4 16 0l53-28q7-4 7-10V0"
              fill="url(#key-edge)"
              strokeOpacity=".65"
            />
            <path d="M-68 20q0 5 7 9l53 28q8 4 16 0l53-28q7-4 7-9" strokeWidth="3" />
            <g className="motion-safe:animate-tool-press" style={{ animationDelay: delay }}>
              <path
                d="M-68 0v11q0 6 7 10l53 28q8 4 16 0l53-28q7-4 7-10V0"
                fill="currentColor"
                fillOpacity=".14"
                strokeOpacity=".4"
              />
              <path
                d="M-60-8l51-27q9-5 18 0l51 27q16 8 0 16L9 35q-9 5-18 0L-60 8q-16-8 0-16Z"
                fill="url(#key-cap)"
                strokeWidth="2"
              />
              <path
                d="M-55-4l48-25q7-4 14 0L55-4q8 4 0 8L7 29q-7 4-14 0L-55 4q-8-4 0-8Z"
                fill="currentColor"
                opacity=".1"
              />
              <path strokeWidth="4.5" strokeLinecap="round" d={symbol} />
            </g>
          </g>
        ))}
        <path stroke="#ffce87" strokeWidth="2" d="M91 92v14m-7-7h14M449 133v14m-7-7h14" />
        <path stroke="#8ffadc" strokeWidth="2" d="M270 33v14m-7-7h14M179 176v14m-7-7h14" />
      </svg>
    </>
  )
}
