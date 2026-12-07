import React from 'react';
import { isDemoProfile } from '../../data/sampleData';

/** "Demo" label for fictional people. Renders nothing for real profiles. */
export const DemoTag: React.FC<{ profileId?: string | null; className?: string }> = ({ profileId, className = '' }) =>
  isDemoProfile(profileId) ? (
    <span
      title="Fictional person for trying out Tru-Nest"
      className={`inline-flex items-center shrink-0 rounded-full border border-[#7A4B1A]/25 bg-[#FBF1DF] px-2 py-0.5 text-[11px] font-bold text-[#7A4B1A] ${className}`}
    >
      Demo
    </span>
  ) : null;

export default DemoTag;
