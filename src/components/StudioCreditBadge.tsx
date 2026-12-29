import React from 'react';

interface StudioCreditBadgeProps {
  variant?: 'footer' | 'about';
}

/**
 * SUM & SAN LAB studio mark — clean interlocking teal (#0D9488) + indigo (#4F46E5) rings
 * with an over-under arc pass so there is no dark overlap blob.
 */
export const StudioCreditBadge: React.FC<StudioCreditBadgeProps> = ({
  variant = 'footer',
}) => {
  const isAbout = variant === 'about';

  return (
    <div
      className={
        isAbout
          ? 'flex items-center gap-3 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5'
          : 'inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#111827]/90 px-3 py-1.5'
      }
    >
      <svg
        width={isAbout ? 26 : 20}
        height={isAbout ? 26 : 20}
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Teal ring (left) */}
        <circle
          cx="10.5"
          cy="14"
          r="6.2"
          stroke="#0D9488"
          strokeWidth="2.5"
          fill="none"
        />
        {/* Indigo ring (right) */}
        <circle
          cx="17.5"
          cy="14"
          r="6.2"
          stroke="#4F46E5"
          strokeWidth="2.5"
          fill="none"
        />
        {/* Clean over-pass arc of teal ring at top intersection for true interlocking */}
        <path
          d="M 12.6 8.2 A 6.2 6.2 0 0 1 16.2 11.4"
          stroke="#0D9488"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
      </svg>

      <div className={isAbout ? 'min-w-0 leading-tight' : 'flex flex-wrap items-center gap-x-1.5 text-[11px] leading-tight'}>
        <span
          className={
            isAbout
              ? 'block text-xs font-extrabold tracking-wider text-slate-100'
              : 'font-extrabold tracking-wider text-slate-200'
          }
        >
          SUM &amp; SAN LAB
        </span>
        {!isAbout && <span className="text-slate-600" aria-hidden="true">•</span>}
        <span
          className={
            isAbout
              ? 'block text-[11px] italic text-slate-400'
              : 'italic text-slate-400'
          }
        >
          A Suman &amp; Sandeep creation
        </span>
      </div>
    </div>
  );
};
