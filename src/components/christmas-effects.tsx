import { useState, type CSSProperties } from "react";
import { Snowflake, X } from "lucide-react";

/**
 * Seasonal Christmas layer.
 *
 * Purely decorative: a festive greeting ribbon, CSS snowfall and a few
 * hero accents. It never touches store data. It is hidden outside the festive
 * window and when the visitor asks for reduced motion, and all snow values are
 * derived from the element index so server and client markup always match.
 */

const FESTIVE_MONTHS = new Set([11, 0]); // December and January

function isFestiveSeason() {
  return FESTIVE_MONTHS.has(new Date().getMonth());
}

type Flake = {
  left: number;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  opacity: number;
};

// Deterministic pseudo-random layout: identical on the server and the client.
const FLAKES: Flake[] = Array.from({ length: 44 }, (_, index) => {
  const duration = 9 + ((index * 5) % 11);
  return {
    left: (index * 23 + 7) % 100,
    size: 2 + ((index * 7) % 4),
    duration,
    delay: -((index * 13) % duration),
    drift: ((index % 5) - 2) * 18,
    opacity: 0.35 + ((index * 3) % 5) * 0.12,
  };
});

function Snowfall() {
  return (
    <div className="xmas-snow" aria-hidden="true">
      {FLAKES.map((flake, index) => (
        <span
          key={index}
          style={
            {
              left: `${flake.left}%`,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              "--xmas-drift": `${flake.drift}px`,
              "--xmas-o": flake.opacity,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function Reindeer({ rudolph = false }: { rudolph?: boolean }) {
  return (
    <g>
      {/* legs — two groups trot out of phase */}
      <g className="xmas-deer-legs">
        <path d="M12 10 L14 27" stroke="#7d4d2a" strokeWidth="4" strokeLinecap="round" />
        <path d="M-13 11 L-15 28" stroke="#7d4d2a" strokeWidth="4" strokeLinecap="round" />
      </g>
      <g className="xmas-deer-legs xmas-deer-legs--rear">
        <path d="M3 11 L4 28" stroke="#8a5730" strokeWidth="4" strokeLinecap="round" />
        <path d="M-7 11 L-8 28" stroke="#8a5730" strokeWidth="4" strokeLinecap="round" />
      </g>

      {/* body, neck, head */}
      <ellipse cx="0" cy="0" rx="25" ry="13.5" fill="#9a6438" />
      <ellipse cx="9" cy="-2" rx="10" ry="7.5" fill="#b07a47" opacity=".55" />
      <path d="M14 -8 Q22 -18 26 -26 L37 -22 Q32 -11 24 -1 Z" fill="#9a6438" />
      <ellipse cx="34" cy="-28" rx="10" ry="7.4" transform="rotate(-14 34 -28)" fill="#a86f3f" />
      <ellipse cx="43" cy="-24.5" rx="5" ry="3.7" fill="#c98f5c" />
      <path d="M30 -35 l-3 -7 l7 5 z" fill="#8a5730" />
      <circle cx="38" cy="-30" r="1.3" fill="#2a1a10" />

      {/* antlers */}
      <path
        d="M32 -35 L30 -47 M30 -47 L25 -52 M30 -47 L35 -53 M35 -53 L39 -58"
        stroke="#f2e4c8"
        strokeWidth="1.7"
        strokeLinecap="round"
        opacity=".85"
      />
      <path
        d="M35 -34 L36 -46 M36 -46 L41 -52 M36 -46 L31 -52"
        stroke="#f2e4c8"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity=".7"
      />

      <path
        d="M-25 -4 q-7 2 -9 9"
        stroke="#8a5730"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />

      {rudolph && (
        <circle
          className="xmas-rudolph-nose"
          cx="47.5"
          cy="-23.5"
          r="2.8"
          fill="url(#xmasRudolphNose)"
        />
      )}
    </g>
  );
}

function SantaFlyby() {
  return (
    <div className="xmas-santa" aria-hidden="true">
      <div className="xmas-santa-track">
        <div className="xmas-santa-float">
          <svg
            className="xmas-santa-svg"
            viewBox="0 0 320 130"
            xmlns="http://www.w3.org/2000/svg"
            role="presentation"
            focusable="false"
          >
            <defs>
              <linearGradient id="xmasSleighRed" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#e2604f" />
                <stop offset="1" stopColor="#a8271f" />
              </linearGradient>
              <radialGradient id="xmasRudolphNose" cx="0.35" cy="0.35" r="0.75">
                <stop offset="0" stopColor="#ffe1d8" />
                <stop offset="0.5" stopColor="#ff6f5c" />
                <stop offset="1" stopColor="#c9241a" />
              </radialGradient>
            </defs>

            {/* sparkle trail and speed lines */}
            <g className="xmas-santa-trail" fill="#ffe6a8">
              <circle cx="12" cy="88" r="2" opacity=".8" />
              <circle cx="26" cy="72" r="1.4" opacity=".6" />
              <circle cx="38" cy="98" r="1.7" opacity=".7" />
              <circle cx="20" cy="58" r="1.2" opacity=".45" />
              <path
                d="M6 106 h16 M16 114 h10"
                stroke="#e8be56"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity=".45"
              />
            </g>

            {/* reins */}
            <path
              d="M121 82 Q196 42 282 44"
              stroke="#e8be56"
              strokeWidth="1.8"
              strokeLinecap="round"
              opacity=".7"
            />
            <path
              d="M121 82 Q198 60 210 46"
              stroke="#e8be56"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity=".5"
            />

            {/* reindeer — second, then lead */}
            <g className="xmas-deer" transform="translate(178 70) scale(.92)">
              <Reindeer />
            </g>
            <g className="xmas-deer xmas-deer--lead" transform="translate(252 66) scale(.88)">
              <Reindeer rudolph />
            </g>

            {/* sleigh and Santa */}
            <g className="xmas-sleigh" transform="translate(78 72)">
              <path
                d="M-46 30 Q-18 36 20 34 Q46 32 56 22"
                stroke="#e8be56"
                strokeWidth="3.4"
                strokeLinecap="round"
              />
              <path
                d="M56 22 q10 -6 6 -16"
                stroke="#e8be56"
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M-34 29 L-30 15 M-6 33 L-4 17 M26 32 L28 16"
                stroke="#c99a3a"
                strokeWidth="2"
                strokeLinecap="round"
              />

              <path
                d="M-48 22 L-40 0 Q-34 -10 -18 -10 L28 -10 Q44 -10 46 4 L48 22 Q0 28 -48 22 Z"
                fill="url(#xmasSleighRed)"
              />
              <path
                d="M-44 18 Q0 24 45 18"
                stroke="#f0cd78"
                strokeWidth="1.5"
                fill="none"
                opacity=".75"
              />
              <path
                d="M-48 22 q-10 -2 -10 -12 q0 -5 5 -6"
                stroke="#a8271f"
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
              />

              {/* gifts */}
              <rect x="-36" y="-26" width="16" height="15" rx="2" fill="#2f7d5a" />
              <path d="M-28 -26 v15 M-36 -19 h16" stroke="#f0cd78" strokeWidth="1.3" />
              <rect x="-18" y="-31" width="14" height="13" rx="2" fill="#e8be56" />
              <path d="M-11 -31 v13 M-18 -25 h14" stroke="#b3261f" strokeWidth="1.3" />

              {/* Santa */}
              <path d="M2 -6 q0 -15 12 -15 h12 q12 0 12 15 v7 q-18 4 -36 0 z" fill="#b3261f" />
              <rect x="0" y="-9" width="38" height="6" rx="2" fill="#2a1a10" />
              <rect
                x="14"
                y="-9.5"
                width="7"
                height="7"
                rx="1.5"
                stroke="#e8be56"
                strokeWidth="1.6"
                fill="none"
              />
              <path
                d="M29 -2 Q37 2 41 8"
                stroke="#b3261f"
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
              />
              <circle cx="42" cy="9" r="3.3" fill="#f3e9d6" />

              <circle cx="20" cy="-24" r="8.5" fill="#f3c6a5" />
              <circle cx="17" cy="-21" r="1.7" fill="#e9887a" opacity=".55" />
              <circle cx="23" cy="-24.5" r="1.1" fill="#2a1a10" />
              <path d="M12 -25 Q19 -6 28 -25 Q26 -13 20 -12 Q14 -13 12 -25 Z" fill="#fdfaf3" />
              <rect x="10" y="-33" width="20" height="5" rx="2.5" fill="#fdfaf3" />
              <path d="M12 -33 Q18 -46 34 -44 Q26 -40 28 -33 Z" fill="#b3261f" />
              <circle cx="34.5" cy="-44" r="3.2" fill="#fdfaf3" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}

export function ChristmasEffects() {
  const [dismissed, setDismissed] = useState(false);

  if (!isFestiveSeason()) return null;

  return (
    <>
      <Snowfall />
      <SantaFlyby />
      {!dismissed && (
        <aside className="xmas-ribbon" aria-label="Christmas greeting">
          <span className="xmas-ribbon-lights" aria-hidden="true">
            {Array.from({ length: 24 }, (_, index) => (
              <span key={index} style={{ animationDelay: `${(index % 8) * 0.26}s` }} />
            ))}
          </span>
          <Snowflake className="xmas-ribbon-flake" size={15} aria-hidden="true" />
          <span className="xmas-ribbon-copy">
            <strong>Merry Christmas</strong>
            <span>from HASA GOLD STORE · Festive season top-ups are live</span>
          </span>
          <button
            type="button"
            className="xmas-ribbon-close"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss Christmas greeting"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </aside>
      )}
    </>
  );
}
