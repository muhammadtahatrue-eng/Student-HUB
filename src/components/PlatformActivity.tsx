import React from 'react';
import { useScreenLayout } from '../lib/useScreenLayout.ts';

interface PlatformActivityProps {
  registeredUsers: string;
  uploadedMaterials: string;
  totalDownloads: string;
}

export const PlatformActivity: React.FC<PlatformActivityProps> = ({
  registeredUsers,
  uploadedMaterials,
  totalDownloads
}) => {
  const { isMobile } = useScreenLayout();

  const metrics = [
    {
      label: 'Registered students',
      value: registeredUsers
    },
    {
      label: 'Study materials',
      value: uploadedMaterials
    },
    {
      label: 'Downloads',
      value: totalDownloads
    }
  ];

  return (
    <section
      id="platform-activity"
      aria-labelledby="platform-activity-heading"
      className="py-12 md:py-[72px] border-t border-white/[0.08]"
    >
      <div className="max-w-[1160px] mx-auto px-6">
        <div className="mb-8">
          <h2
            id="platform-activity-heading"
            className="text-[clamp(28px,3.4vw,40px)] font-semibold tracking-[-0.03em] leading-[1.1] text-[#EEF3FA]"
          >
            Platform activity
          </h2>
          <p className="mt-2 text-[15px] text-[#8C9BB3] max-w-[56ch]">
            Live totals across all registered accounts and uploaded materials.
          </p>
        </div>

        <div
          className={`grid rounded-[14px] border border-white/[0.08] bg-[#101826] overflow-hidden ${
            isMobile
              ? 'grid-cols-1 divide-y divide-white/[0.08]'
              : 'grid-cols-3 divide-x divide-white/[0.08]'
          }`}
        >
          {metrics.map((metric) => (
            <div key={metric.label} className="px-6 py-6 md:px-8 md:py-7 min-w-0">
              <span className="num block text-[36px] md:text-[40px] leading-[1.1] font-medium text-[#EEF3FA]">
                {metric.value}
              </span>
              <span className="block mt-1.5 text-[14px] text-[#8C9BB3]">
                {metric.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
