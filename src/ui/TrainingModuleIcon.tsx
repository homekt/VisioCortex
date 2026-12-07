import type { ReactNode } from 'react';
import type { ModuleId } from '../core/types';

const glyphs: Record<ModuleId, ReactNode> = {
  schulte: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" /></>,
  mot: <><circle cx="12" cy="12" r="8" strokeDasharray="2 4" /><circle cx="12" cy="12" r="2" /><circle cx="6" cy="6" r="2" /><circle cx="18" cy="18" r="2" /></>,
  tmt: <><path d="m6 17 4-9m5 0 3 6" /><circle cx="5" cy="19" r="2" /><circle cx="12" cy="6" r="2" /><circle cx="19" cy="16" r="2" /></>,
  stroop: <><path d="m4 16 4.5-11L13 16M6 12h5M17 7c0 0-3 3.3-3 5.4a3 3 0 0 0 6 0C20 10.3 17 7 17 7ZM4 20h16" /></>,
  flanker: <><path d="m3 9 3 3-3 3m6-6 3 3-3 3m12-6-3 3 3 3" /><path d="M15 6v12" /></>,
  sdmt: <><path d="m7 5 4 4-4 4-4-4 4-4ZM14 8h6m-5 7 2-2v6m-2 0h4" /></>,
  'dual-n-back': <><rect x="3" y="5" width="4" height="4" rx="1" /><rect x="3" y="15" width="4" height="4" rx="1" /><path d="M10 10h3l4-3v10l-4-3h-3zm9-1a4 4 0 0 1 0 6" /></>,
  corsi: <><rect x="3" y="5" width="5" height="5" rx="1" /><rect x="15" y="3" width="5" height="5" rx="1" /><rect x="10" y="15" width="5" height="5" rx="1" /><path d="m8 7 7-1m1 2-3 7" strokeDasharray="2 2" /></>,
  rsvp: <><path d="M4 6h13M4 18h13M4 12h6m3 0h7m-3-3 3 3-3 3" /></>,
};

export const TrainingModuleIcon = ({ moduleId }: { readonly moduleId: ModuleId }) => (
  <span className="training-module-icon" data-module-icon={moduleId} aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}
      strokeLinecap="round" strokeLinejoin="round" focusable="false">
      {glyphs[moduleId]}
    </svg>
  </span>
);
