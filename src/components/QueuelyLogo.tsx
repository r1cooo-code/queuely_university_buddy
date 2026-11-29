import React from 'react';

interface QueuelyLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  subtitle?: string;
}

export const QueuelyLogo: React.FC<QueuelyLogoProps> = ({
  size = 'md',
  showSubtitle = true,
  subtitle = 'University Registrar Buddy',
}) => {
  const boxSize =
    size === 'lg' ? 'w-16 h-16 rounded-2xl' : size === 'sm' ? 'w-9 h-9 rounded-xl' : 'w-11 h-11 rounded-xl';
  const titleSize =
    size === 'lg' ? 'text-4xl' : size === 'sm' ? 'text-lg' : 'text-2xl';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className={`${boxSize} relative grid place-items-center bg-gradient-to-br from-[#f47721] to-[#ff9843] shadow-lg shadow-[#f47721]/25 shrink-0`}
      >
        <svg viewBox="0 0 100 100" className="w-[74%] h-[74%]" aria-hidden="true">
          <circle cx="44" cy="43" r="26" fill="none" stroke="white" strokeWidth="10" />
          <path d="M63 62 L83 82" stroke="#1746a2" strokeWidth="12" strokeLinecap="round" />
          <circle cx="44" cy="43" r="7" fill="white" />
        </svg>
      </div>
      <div className="min-w-0">
        <div
          className={`${titleSize} font-display font-extrabold tracking-tight leading-none text-[#1746a2] dark:text-white`}
        >
          Queue<span className="text-[#f47721]">ly</span>
        </div>
        {showSubtitle && (
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1 whitespace-nowrap">
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
};
