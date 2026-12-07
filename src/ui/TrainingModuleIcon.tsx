import type { ModuleId } from '../core/types';

export const TrainingModuleIcon = ({ moduleId }: { readonly moduleId: ModuleId }) => (
  <span className="training-module-icon" data-module-icon={moduleId} aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}
      strokeLinecap="round" strokeLinejoin="round" focusable="false">
      <use href={`${import.meta.env.BASE_URL}icons/training-modules.svg#${moduleId}`} />
    </svg>
  </span>
);
