import { Pause, Play } from 'lucide-react'
import { useState } from 'react'

// A pixel-art reading desk. The illustration is decorative and contains no user data.
export function Studio() {
  const [paused, setPaused] = useState(false)
  const Icon = paused ? Play : Pause
  const action = paused ? 'Resume desk animation' : 'Pause desk animation'
  return (
    <>
      <button
        type="button"
        onClick={() => setPaused(!paused)}
        aria-label={action}
        title={action}
        className="absolute top-2 right-[1.5%] grid size-10 place-items-center rounded-full text-[#9bd9cc] hover:bg-white/10 focus-visible:bg-white/10 motion-reduce:hidden @max-[480px]/profile:top-1"
      >
        <Icon className="size-4!" />
      </button>
      <svg
        className={paused ? 'desk **:[animation-play-state:paused]!' : 'desk'}
        aria-hidden="true"
        viewBox="0 0 242 90"
        fill="none"
        shapeRendering="crispEdges"
      >
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#182742" />
            <stop offset=".67" stopColor="#524b83" />
            <stop offset="1" stopColor="#ea8a85" />
          </linearGradient>
          <linearGradient id="table" x1="0" y1="0" x2="1" y2="0">
            <stop stopColor="#282338" stopOpacity="0" />
            <stop offset=".55" stopColor="#54405a" />
            <stop offset="1" stopColor="#2e2740" />
          </linearGradient>
          <clipPath id="desk-window">
            <rect x="122" width="80" height="63" />
          </clipPath>
          <clipPath id="desk-line">
            <rect x="95" y="53" width="42" height="6" />
          </clipPath>
          <path id="desk-clouds" d="M122 37h13v-2h9v-2h7v2h7v2h-15v2h-21zM174 39h9v-2h19v3h-28z" />
          <radialGradient id="desk-moonlight">
            <stop stopColor="#ffdaa3" stopOpacity=".28" />
            <stop offset="1" stopColor="#ffdaa3" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path fill="#111925" d="M118 0h88v70h-88z" />
        <path fill="url(#sky)" d="M122 0h80v63h-80z" />
        <g clipPath="url(#desk-window)">
          <circle cx="181" cy="18" r="23" fill="url(#desk-moonlight)" />
          <g className="motion-safe:animate-studio-meteor" opacity="0">
            <path fill="#fff3ce" d="M167 4h2v2h-2z" />
            <path fill="#bde5f8" d="M169 3h2v1h-2zM171 2h2v1h-2z" />
            <path fill="#bde5f8" opacity=".45" d="M173 1h2v1h-2zM175 0h2v1h-2zM177 -1h2v1h-2z" />
          </g>
          <g className="motion-safe:animate-studio-clouds" fill="#a47aa1">
            <use href="#desk-clouds" />
            <use href="#desk-clouds" x="80" />
          </g>
        </g>
        <path
          fill="#ffefba"
          d="M177 8h6v2h-5v3h-2v6h2v2h3v2h5v-2h3v-2h2v5h-3v2h-3v2h-8v-2h-4v-3h-2V13h2v-3h4z"
        />
        {[
          [140, 11],
          [154, 22],
          [131, 26],
          [190, 5],
          [198, 33],
          [167, 30],
          [182, 16],
          [150, 5],
          [81, 19],
          [47, 41],
          [100, 9],
          [26, 64],
          [67, 33]
        ].map(([x, y], i) => (
          <path
            key={x}
            className="motion-safe:animate-studio-star"
            style={{ animationDelay: -i * 0.7 + 's' }}
            fill={i % 2 ? '#c7bff9' : '#9ed9d5'}
            d={'M' + x + ' ' + y + (i % 3 ? 'h1v1h-1z' : 'h1v2h2v1h-2v2h-1v-2h-2v-1h2z')}
          />
        ))}
        <path fill="#383759" d="M122 44h14v-3h4v6h7v-4h10v-6h9v11h6v-5h9v9h8V41h13v23h-80z" />
        <path fill="#20283f" d="M122 51h16v-6h7v11h6v-5h8v3h9v-7h10v-2h3v10h6V43h8v7h7v15h-80z" />
        <path
          stroke="#ffba83"
          strokeWidth="2"
          strokeDasharray="2 3"
          d="M169 50h9m-9 4h9m10-8h5m-5 5h5m-5 4h5m-53-7h4m7 9h8"
        />
        <g fill="#ffcf94">
          <path className="motion-safe:animate-studio-light" d="M164 41h2v2h-2zM164 46h2v2h-2z" />
          <path
            className="motion-safe:animate-studio-light"
            style={{ animationDelay: '-4s' }}
            d="M149 46h2v2h-2zM174 58h2v2h-2z"
          />
          <path
            className="motion-safe:animate-studio-light"
            style={{ animationDelay: '-8s' }}
            d="M165 55h2v2h-2zM179 49h2v2h-2z"
          />
        </g>
        <path fill="#0e1724" d="M159 0h4v62h-4zM122 32h80v2h-80zM114 62h96v4h-96z" />
        <path fill="url(#table)" d="M0 72h242v18H0z" />
        <path fill="#95717c" d="M42 72h200v2H42z" />
        <path fill="#191827" d="M47 77h111v2H47zM166 76h31v2h-31z" />
        <path fill="#131e2d" d="M88 27h54v3h3v35h-3v3H88v-3h-3V30h3z" />
        <path fill="#7793a5" d="M88 28h53v2h2v34h-2v2H88v-2h-2V30h2zM109 66h12v5h5v2h-22v-2h5z" />
        <path fill="#afc7d4" d="M89 28h51v2H89zM86 30h2v32h-2zM89 63h51v2H89z" />
        <path fill="#0b1c29" d="M90 31h49v30H90z" />
        <path fill="#183547" d="M90 31h49v5H90z" />
        <path fill="#ff8f82" d="M92 33h2v1h-2z" />
        <path fill="#ffd083" d="M95 33h2v1h-2z" />
        <path fill="#62dcbd" d="M98 33h2v1h-2z" />
        <path stroke="#72e8ca" strokeWidth="2" d="M95 41h8m2 0h12m-17 5h11m4 0h12m-32 9h6" />
        <path stroke="#b19bf3" strokeWidth="2" d="M105 50h6m2 0h16m-9-9h5" />
        <g clipPath="url(#desk-line)" className="motion-reduce:hidden">
          <path stroke="#b19bf3" strokeWidth="2" d="M103 55h7m2 0h3" />
          <path stroke="#ffcf94" strokeWidth="2" d="M117 55h9" />
          <g className="motion-safe:animate-studio-type">
            <path fill="#0b1c29" d="M103 53h26v6h-26z" />
            <path fill="#baffeb" className="motion-safe:animate-studio-caret" d="M103 53h2v4h-2z" />
          </g>
        </g>
        <path fill="#101828" d="M93 73h44v2h3v3H90v-3h3z" />
        <path fill="#98b4c9" d="M94 73h42v2h2v2H92v-2h2z" />
        <path stroke="#395371" strokeDasharray="2 1" d="M95 74h41m-42 2h13m16 0h13" />
        <path fill="#172336" d="M45 67h31v7H45zM48 60h26v7H48zM44 54h28v6H44z" />
        <path fill="#6c79cb" d="M46 67h28v6H46z" />
        <path fill="#f39377" d="M49 61h23v5H49z" />
        <path fill="#53b99d" d="M45 54h25v6H45z" />
        <path fill="#ffdeb0" d="M49 56h20v2H49zM53 62h18v3H53zM50 68h23v3H50z" />
        <path fill="#b06b65" d="M182 58h17v5h-2v10h-13V63h-2z" />
        <path fill="#f7a578" d="M182 58h16v3h-16zM184 63h6v9h-6z" />
        <path
          fill="#358975"
          d="M189 58V37h3v21zM192 51h3V39h4v-5h5v9h-4v5h-4v6h-4zM189 54h-5v-5h-5v-8h6v4h4z"
        />
        <path
          fill="#6addaf"
          d="M189 44h-4v-5h-3v-7h5v4h3v6h2v-9h3v-4h4v8h-3v5h-4v4h-3zM194 56v-5h6v-4h6v5h-4v3h-5v2z"
        />
        <path fill="#dcae7f" d="M152 61h14v2h5v8h-5v3h-2v2h-10v-2h-2z" />
        <path fill="#ffdfaa" d="M152 61h13v3h-13zM152 64h6v9h-6z" />
        <path fill="#513647" d="M166 65h3v4h-3zM154 62h10v1h-10z" />
        <g fill="none" stroke="#e2e3ee" opacity=".78" strokeDasharray="11 11">
          <path className="motion-safe:animate-studio-steam" d="M156 59v-4h-2v-4h2v-4h-2v-3" />
          <path
            className="motion-safe:animate-studio-steam"
            style={{ animationDelay: '-1.5s' }}
            d="M162 59v-3h2v-3h-2v-4h2v-2"
          />
        </g>
      </svg>
    </>
  )
}
