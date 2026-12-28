import React from 'react';
import type { GridCell } from './engine';

export const NeutralDistractorSvg: React.FC = () => (
  <svg
    width="32"
    height="32"
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    data-testid="m13-neutral-distractor"
    className="text-slate-500 dark:text-slate-400"
  >
    {[0, 60, 120, 180, 240, 300].map((deg) => (
      <ellipse
        key={deg}
        cx="16"
        cy="8.5"
        rx="3.6"
        ry="5.8"
        stroke="currentColor"
        strokeWidth="1.4"
        transform={`rotate(${deg} 16 16)`}
      />
    ))}
    <circle cx="16" cy="16" r="2.2" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

export const ShapeCellSvg: React.FC<{ cell: GridCell; size?: number }> = ({ cell, size = 56 }) => {
  const uid = `${React.useId().replace(/:/g, '')}-${cell.shape}-${cell.pattern}`;
  const isTarget = cell.shape === 0 && cell.pattern === 0;

  // High-contrast accessible palette (color is secondary; shape + texture is primary)
  const stroke = isTarget ? 'currentColor' : 'currentColor';
  const accentFill =
    cell.shape === 0
      ? 'rgba(30, 58, 95, 0.08)'
      : cell.shape === 1
        ? 'rgba(67, 101, 90, 0.08)'
        : cell.shape === 2
          ? 'rgba(100, 116, 139, 0.08)'
          : 'rgba(180, 83, 9, 0.08)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="text-[#1e3a5f] dark:text-[#d5e3ff]"
    >
      <defs>
        {cell.pattern === 0 && (
          <pattern id={`${uid}-hatch`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="currentColor" strokeWidth="2.4" />
          </pattern>
        )}
        {cell.pattern === 1 && (
          <pattern id={`${uid}-dots`} width="9" height="9" patternUnits="userSpaceOnUse">
            <circle cx="4.5" cy="4.5" r="2" fill="currentColor" />
          </pattern>
        )}
        {cell.pattern === 2 && (
          <pattern id={`${uid}-stripes`} width="8" height="8" patternUnits="userSpaceOnUse">
            <line x1="0" y1="4" x2="8" y2="4" stroke="currentColor" strokeWidth="2.4" />
          </pattern>
        )}
      </defs>

      {cell.shape === 0 && (
        <>
          <polygon points="32,8 56,52 8,52" fill={accentFill} />
          <polygon
            points="32,8 56,52 8,52"
            fill={`url(#${uid}-${cell.pattern === 0 ? 'hatch' : cell.pattern === 1 ? 'dots' : 'stripes'})`}
            stroke={stroke}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
        </>
      )}
      {cell.shape === 1 && (
        <>
          <circle cx="32" cy="32" r="22" fill={accentFill} />
          <circle
            cx="32"
            cy="32"
            r="22"
            fill={`url(#${uid}-${cell.pattern === 0 ? 'hatch' : cell.pattern === 1 ? 'dots' : 'stripes'})`}
            stroke={stroke}
            strokeWidth="2.8"
          />
        </>
      )}
      {cell.shape === 2 && (
        <>
          <rect x="11" y="11" width="42" height="42" rx="4" fill={accentFill} />
          <rect
            x="11"
            y="11"
            width="42"
            height="42"
            rx="4"
            fill={`url(#${uid}-${cell.pattern === 0 ? 'hatch' : cell.pattern === 1 ? 'dots' : 'stripes'})`}
            stroke={stroke}
            strokeWidth="2.8"
          />
        </>
      )}
      {cell.shape === 3 && (
        <>
          <polygon points="32,6 56,32 32,58 8,32" fill={accentFill} />
          <polygon
            points="32,6 56,32 32,58 8,32"
            fill={`url(#${uid}-${cell.pattern === 0 ? 'hatch' : cell.pattern === 1 ? 'dots' : 'stripes'})`}
            stroke={stroke}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
};
