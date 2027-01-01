import { Pause, Play } from 'lucide-react'
import { useState } from 'react'

// Keep the star field deterministic across hydration and clock updates.
const stars = [
  [4, 28, 8],
  [8, 67, 5],
  [12, 13, 4],
  [20, 55, 6],
  [24, 23, 13],
  [28, 46, 5],
  [33, 17, 6],
  [38, 61, 8],
  [41, 35, 5],
  [56, 18, 4],
  [61, 49, 7],
  [66, 30, 12],
  [72, 54, 5],
  [76, 14, 6],
  [81, 36, 9],
  [88, 12, 5],
  [93, 28, 11],
  [97, 62, 6],
  [31, 69, 10],
  [69, 74, 9],
  [4, 54, 4],
  [58, 64, 5],
  [73, 32, 4]
]
function Planet() {
  return (
    <svg aria-hidden="true" viewBox="0 0 232 166" className="start-planet" fill="none">
      <defs>
        <linearGradient id="orb-face" x1=".15" y1="0" x2=".8" y2="1">
          <stop stopColor="#87ebd4" />
          <stop offset=".45" stopColor="#328f82" />
          <stop offset="1" stopColor="#102826" />
        </linearGradient>
        <clipPath id="orb-edge">
          <circle cx="116" cy="83" r="51" />
        </clipPath>
      </defs>
      <g transform="rotate(-21 116 83)">
        <ellipse
          cx="116"
          cy="83"
          rx="109"
          ry="26"
          stroke="#96ddcd"
          strokeDasharray="2 6"
          opacity=".62"
        />
        <ellipse cx="116" cy="83" rx="96" ry="20" stroke="#87e6d2" strokeWidth="1.6" />
        <ellipse cx="116" cy="83" rx="86" ry="16" stroke="#b8abff" />
        <circle cx="116" cy="83" r="51" fill="url(#orb-face)" stroke="#92f5de" strokeWidth="2" />
        <g clipPath="url(#orb-edge)">
          <path d="M90 25c-6 28 10 81 85 85v33H56V25Z" fill="#0c2927" opacity=".28" />
          <path
            d="M58 49q55 22 117 4M54 60q61 23 129 3M54 64q61 23 129 3M62 102q49 23 111 5M79 120q39 14 82 2"
            stroke="#b1f4da"
            strokeWidth="1.4"
            opacity=".55"
          />
          <path
            d="M59 81q56 20 120 1m-113 28q57 18 109-1"
            stroke="#174744"
            strokeWidth="6"
            opacity=".55"
          />
        </g>
        <path d="M20 83a96 20 0 0 0 192 0" stroke="#95ebd2" strokeWidth="2.8" />
        <path d="M30 83a86 16 0 0 0 172 0" stroke="#c6afff" strokeWidth="1.4" />
        <g transform="translate(116 83) scale(1 .239)">
          <g className="sky-satellite">
            <g transform="translate(109 0)">
              <g className="sky-counter">
                <circle r="3.5" transform="scale(1 4.184)" fill="#fbd19f" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>
  )
}
function Observatory() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 286 183"
      className="start-observatory"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <linearGradient id="dome" x2="1" y2=".3">
          <stop stopColor="#96ead3" />
          <stop offset=".44" stopColor="#338e80" />
          <stop offset="1" stopColor="#193d39" />
        </linearGradient>
      </defs>
      <path d="M0 167l39-14 30-5 31-12 30 8 54-6 53 8 49 32H0Z" fill="#0d1a19" />
      <path d="m22 157 35-11 25-1 62-12 70 7 30 17" stroke="#58bba9" opacity=".7" />
      <g stroke="#64b7a6" strokeWidth="1.6">
        <path d="M44 145v-36h77v39zm143-32h43v34h-43z" fill="#163632" />
        <path d="m33 111 13-15h47l16 15zm150 2 5-13h36l13 13z" fill="#27594e" />
        <path d="M73 95V61m-10 15h20M52 97v-9m165 12V77" />
        <ellipse cx="142" cy="145" rx="56" ry="7" fill="#0d201e" />
        <path d="M86 95h112v50q-55 10-112 0Z" fill="#132826" />
        <path d="M94 98v46q14 4 28 3V98Z" fill="#296155" stroke="none" />
        <path
          d="M86 95a56 56 0 0 1 112 0q-55 10-112 0Z"
          fill="url(#dome)"
          stroke="#a7f5e1"
          strokeWidth="2"
        />
        <path d="M144 39q-36 10-34 58m34-58q35 10 36 58m-36-58q14 16 14 59" stroke="#18483f" />
        <path d="M124 99q-4-37 14-59l13 1q-11 27-8 58Z" fill="#102725" />
        <path d="M82 94q60 10 120 0v8q-60 11-120 0Z" fill="#203a36" stroke="#91e5ce" />
        <path d="M85 131q56 11 113 0m-68 18v-12h21v12" stroke="#438073" />
      </g>
      <g transform="rotate(29 132 69)" stroke="#92e6d4" strokeWidth="1.5">
        <rect x="71" y="59" width="60" height="20" rx="3" fill="#1c4e47" />
        <path d="M71 63h59v5H71Z" fill="#7fd9c6" stroke="none" />
        <rect x="68" y="54" width="12" height="30" rx="2" fill="#1f3431" />
        <rect x="99" y="57" width="6" height="24" rx="1" fill="#b4a1ed" />
        <path d="M67 58v22" strokeWidth="3" />
      </g>
      <g fill="#f7bb86">
        {[51, 63, 75, 205, 217].map((x) => (
          <rect key={x} x={x} y="120" width="6" height="10" rx="1" />
        ))}
      </g>
      <g fill="#a6e8d4">
        {[99, 114, 129, 144, 159, 174].map((x) => (
          <rect key={x} x={x} y={114 - Math.abs(137 - x) * 0.06} width="8" height="11" rx="1" />
        ))}
      </g>
      <g className="sky-pulse">
        <circle cx="73" cy="61" r="8" fill="#ffb87c" opacity=".19" />
        <circle cx="73" cy="61" r="3" fill="#ffbe81" />
      </g>
      <path d="m0 167 39-14 30-3 19-6 41 13 50-7 45-8 28 12 34 24v5H0Z" fill="#0e1918" />
      <path d="m0 167 39-14 30-3 19-6 41 13 50-7 45-8 28 12 34 24" stroke="#438974" />
    </svg>
  )
}
export function Sky() {
  const [paused, setPaused] = useState(false)
  return (
    <>
      <div className="start-horizon" aria-hidden="true" data-paused={paused}>
        <div className="sky-glow" />
        <div className="sky-grid" />
        <svg
          aria-hidden="true"
          viewBox="0 0 1320 132"
          className="start-ridge"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M0 40 64 67 145 32 225 84 314 54 460 110 595 96 711 114 882 86 941 108 1072 55 1136 69 1234 31 1270 44 1320 14V132H0Z"
            stroke="#39796e"
            fill="#173c35"
          />
          <path
            d="m0 51 68 42 70-17 31 13 32-8 81 22 69-9 89 23 176-14 93 23 141-21 94 15 163-42 74 18 139-38v80H0"
            fill="#102b28"
            stroke="#397b6b"
          />
          <path
            d="m0 81 94 28 69-12 131 32 171-15 170 19 255-14 65 9 140-25 41 11 95-20 89-11v52H0Z"
            fill="#0e1918"
          />
        </svg>
        <Planet />
        <Observatory />
        {stars.map(([left, top, size], i) => (
          <i
            className="sky-star"
            key={left + '-' + top}
            style={{
              left: left + '%',
              top: top + '%',
              width: size,
              animationDelay: -(i * 1.71) + 's'
            }}
          />
        ))}
        <i className="sky-meteor" />
        <i className="sky-meteor sky-late" />
      </div>
      <button
        type="button"
        className="sky-toggle motion-reduce:hidden! absolute top-2 right-2 size-9 rounded-xl text-(--soft) hover:text-(--mint-9) hover:bg-(--slate-3)"
        aria-label={paused ? 'Play sky animation' : 'Pause sky animation'}
        title={paused ? 'Play sky animation' : 'Pause sky animation'}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play /> : <Pause />}
      </button>
    </>
  )
}
