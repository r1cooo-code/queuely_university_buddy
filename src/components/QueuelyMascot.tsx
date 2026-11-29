import React, { useState } from 'react';

export type MascotMood = 'idle' | 'waving' | 'listening' | 'thinking' | 'speaking' | 'happy';

interface QueuelyMascotProps {
  mood?: MascotMood;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  speechBubble?: string;
  interactive?: boolean;
  onPoke?: () => void;
}

export const QueuelyMascot: React.FC<QueuelyMascotProps> = ({
  mood = 'idle',
  size = 'md',
  speechBubble,
  interactive = true,
  onPoke,
}) => {
  const [poked, setPoked] = useState(false);

  const effectiveMood: MascotMood = poked ? 'happy' : mood;

  const sizeClass =
    size === 'xl'
      ? 'w-44 h-44'
      : size === 'lg'
        ? 'w-32 h-32'
        : size === 'sm'
          ? 'w-14 h-14'
          : 'w-24 h-24';

  const handleClick = () => {
    if (!interactive) return;
    setPoked(true);
    window.setTimeout(() => setPoked(false), 1400);
    onPoke?.();
  };

  const containerAnim =
    effectiveMood === 'thinking'
      ? 'animate-mascot-think'
      : 'animate-mascot-float';

  return (
    <div className="relative inline-flex flex-col items-center">
      {speechBubble && (
        <div
          role="status"
          className="mb-2.5 max-w-[260px] rounded-2xl bg-white dark:bg-[#13203d] border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-100 shadow-md text-center relative"
        >
          <span>{speechBubble}</span>
          <span
            aria-hidden="true"
            className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-3 h-3 rotate-45 bg-white dark:bg-[#13203d] border-r border-b border-slate-200 dark:border-slate-700"
          />
        </div>
      )}

      <button
        type="button"
        onClick={handleClick}
        aria-label={`Queuely Mascot (${effectiveMood})`}
        className={`${sizeClass} ${containerAnim} relative grid place-items-center rounded-full focus-visible:outline-none cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95 bg-transparent border-0 p-0`}
      >
        {/* Listening aura */}
        {effectiveMood === 'listening' && (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-[#f47721]/60 scale-110 transition-transform"
          />
        )}

        <svg viewBox="0 0 180 180" className="w-full h-full drop-shadow-md" aria-hidden="true">
          <defs>
            <linearGradient id="qBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1e56c5" />
              <stop offset="100%" stopColor="#102e68" />
            </linearGradient>
            <linearGradient id="qVisorGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0b1733" />
              <stop offset="100%" stopColor="#132957" />
            </linearGradient>
            <linearGradient id="qOrangeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ff9545" />
              <stop offset="100%" stopColor="#f47721" />
            </linearGradient>
          </defs>

          {/* Soft floor shadow */}
          <ellipse cx="90" cy="166" rx="38" ry="7" fill="rgba(15,23,42,0.16)" />

          {/* Antenna */}
          <line x1="90" y1="22" x2="90" y2="38" stroke="#f47721" strokeWidth="5" strokeLinecap="round" />
          <circle
            cx="90"
            cy="18"
            r="7"
            fill={effectiveMood === 'listening' ? '#22c55e' : '#ff9545'}
          />

          {/* Left Arm (Waving when greeting/happy) */}
          <g className={effectiveMood === 'waving' || effectiveMood === 'happy' ? 'animate-mascot-wave' : ''}>
            <path
              d="M36 96 C20 82, 16 66, 26 56"
              fill="none"
              stroke="url(#qOrangeGrad)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <circle cx="25" cy="54" r="8" fill="#ffffff" stroke="#f47721" strokeWidth="3" />
          </g>

          {/* Right Arm */}
          <path
            d="M144 96 C158 106, 160 120, 148 128"
            fill="none"
            stroke="url(#qOrangeGrad)"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <circle cx="147" cy="129" r="8" fill="#ffffff" stroke="#f47721" strokeWidth="3" />

          {/* Main Q-shaped Robot Body */}
          <rect x="42" y="42" width="96" height="92" rx="36" fill="url(#qBodyGrad)" />
          {/* Q Tail accent */}
          <path d="M114 114 L136 138" stroke="url(#qOrangeGrad)" strokeWidth="14" strokeLinecap="round" />

          {/* Orange Ear Headset Pads */}
          <rect x="31" y="68" width="14" height="36" rx="7" fill="url(#qOrangeGrad)" />
          <rect x="135" y="68" width="14" height="36" rx="7" fill="url(#qOrangeGrad)" />

          {/* Microphone boom when listening or speaking */}
          {(effectiveMood === 'listening' || effectiveMood === 'speaking') && (
            <path
              d="M36 94 Q46 116 70 116"
              fill="none"
              stroke="#ffb16f"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}

          {/* Face Visor */}
          <rect
            x="53"
            y="57"
            width="74"
            height="56"
            rx="22"
            fill="url(#qVisorGrad)"
            stroke="#60a5fa"
            strokeOpacity="0.45"
            strokeWidth="2"
          />

          {/* Rosy cheeks */}
          <ellipse cx="66" cy="95" rx="6" ry="3.5" fill="#f47721" opacity="0.45" />
          <ellipse cx="114" cy="95" rx="6" ry="3.5" fill="#f47721" opacity="0.45" />

          {/* Eyes */}
          {effectiveMood === 'happy' ? (
            <g stroke="#ffffff" strokeWidth="4" strokeLinecap="round" fill="none">
              <path d="M67 82 Q74 73 81 82" />
              <path d="M99 82 Q106 73 113 82" />
            </g>
          ) : effectiveMood === 'thinking' ? (
            <g className="animate-mascot-blink">
              <circle cx="74" cy="79" r="6.5" fill="#ffffff" />
              <circle cx="76" cy="77" r="2.8" fill="#1746a2" />
              <circle cx="106" cy="82" r="5.5" fill="#ffffff" />
              <circle cx="108" cy="80" r="2.4" fill="#1746a2" />
              <line x1="66" y1="68" x2="81" y2="71" stroke="#ffb16f" strokeWidth="3" strokeLinecap="round" />
              <line x1="99" y1="71" x2="114" y2="67" stroke="#ffb16f" strokeWidth="3" strokeLinecap="round" />
            </g>
          ) : (
            <g className="animate-mascot-blink">
              <ellipse cx="74" cy="81" rx="7" ry="8.5" fill="#ffffff" />
              <circle cx="75" cy="81" r="3.4" fill="#1746a2" />
              <circle cx="77" cy="78" r="1.5" fill="#ffffff" />

              <ellipse cx="106" cy="81" rx="7" ry="8.5" fill="#ffffff" />
              <circle cx="107" cy="81" r="3.4" fill="#1746a2" />
              <circle cx="109" cy="78" r="1.5" fill="#ffffff" />
            </g>
          )}

          {/* Mouth Expression */}
          {effectiveMood === 'speaking' ? (
            <ellipse cx="90" cy="99" rx="9" ry="6" fill="#ff9545" />
          ) : effectiveMood === 'thinking' ? (
            <line x1="83" y1="100" x2="97" y2="98" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
          ) : effectiveMood === 'listening' ? (
            <circle cx="90" cy="99" r="4.5" fill="#60a5fa" />
          ) : (
            <path
              d="M80 96 Q90 106 100 96"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}

          {/* Graduation Cap / Crest Accent on Top */}
          <polygon points="90,26 116,35 90,44 64,35" fill="#f47721" stroke="#ffffff" strokeWidth="2" />

          {/* Thinking dots */}
          {effectiveMood === 'thinking' && (
            <g fill="#ffb16f">
              <circle cx="144" cy="48" r="4" />
              <circle cx="155" cy="36" r="5.5" />
            </g>
          )}
        </svg>
      </button>
    </div>
  );
};
