import React from 'react';
import { SupabaseClient } from '@supabase/supabase-js';
import { StudentUser, StudyNote } from '../../types/index.ts';
import { PdfEditorWorkspace } from './PdfEditorWorkspace.tsx';

export type BuiltInAppId = 'pdf-editor';

export interface BuiltInAppDefinition {
  id: BuiltInAppId;
  name: string;
  category: string;
  description: string;
  tileClassName: string;
  renderAppIcon: () => React.ReactNode;
}

const PdfEditorAppIcon: React.FC = () => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-11 h-11 sm:w-12 sm:h-12 drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
    aria-hidden="true"
  >
    {/* Document Sheet */}
    <path
      d="M15 10C15 7.79086 16.7909 6 19 6H37L49 18V50C49 52.2091 47.2091 54 45 54H19C16.7909 54 15 52.2091 15 50V10Z"
      fill="#F8FAFC"
    />
    {/* Folded Corner */}
    <path d="M37 6L49 18H40C38.3431 18 37 16.6569 37 15V6Z" fill="#CBD5E1" />
    {/* Cyan PDF Header Accent */}
    <rect x="20" y="13" width="12" height="4" rx="2" fill="#06B6D4" />
    {/* Text Lines */}
    <rect x="20" y="23" width="22" height="2.6" rx="1.3" fill="#94A3B8" />
    <rect x="20" y="29" width="17" height="2.6" rx="1.3" fill="#CBD5E1" />
    <rect x="20" y="35" width="13" height="2.6" rx="1.3" fill="#CBD5E1" />
    {/* Signature Stroke */}
    <path
      d="M20 45.5C22.5 42 24.5 47.5 27.5 44.5C29.5 42.5 31.5 46 34.5 44"
      stroke="#0891B2"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Editing Pen Nib */}
    <g transform="translate(31 28) rotate(-38 14 14)">
      <rect x="11" y="2" width="6" height="20" rx="2.5" fill="#00F0FF" stroke="#083344" strokeWidth="1.6" />
      <path d="M11 21H17L14 27L11 21Z" fill="#0F172A" />
      <rect x="11" y="5" width="6" height="3" fill="#0E7490" />
    </g>
  </svg>
);

export const BUILT_IN_APPS: BuiltInAppDefinition[] = [
  {
    id: 'pdf-editor',
    name: 'PDF Editor',
    category: 'Document Studio',
    description: 'Edit text, pages, signatures & export locally',
    tileClassName:
      'bg-gradient-to-br from-[#102433] via-[#0b131d] to-[#070a0f] border-cyan-400/35 group-hover:border-[#00f0ff]/80 group-hover:shadow-[0_18px_38px_rgba(0,240,255,0.22)]',
    renderAppIcon: () => <PdfEditorAppIcon />
  }
];

interface AppsHubViewProps {
  activeAppId: BuiltInAppId | null;
  onSelectApp: (appId: BuiltInAppId | null) => void;
  user: StudentUser | null;
  supabaseClient?: SupabaseClient | null;
  libraryNotes: StudyNote[];
  onTriggerToast: (msg: string) => void;
}

export const AppsHubView: React.FC<AppsHubViewProps> = ({
  activeAppId,
  onSelectApp,
  user,
  supabaseClient,
  libraryNotes,
  onTriggerToast
}) => {
  if (activeAppId === 'pdf-editor') {
    return (
      <PdfEditorWorkspace
        onBackToApps={() => onSelectApp(null)}
        user={user}
        supabaseClient={supabaseClient}
        libraryNotes={libraryNotes}
        onTriggerToast={onTriggerToast}
      />
    );
  }

  return (
    <div className="max-w-5xl mx-auto font-outfit">
      <div className="mb-8 pb-5 border-b border-white/10">
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Xeusar Apps
        </h1>
        <p className="text-xs sm:text-sm text-white/60 mt-1.5 max-w-2xl">
          Built-in study utilities that run right in your browser with zero account limits and no server storage kept after download.
        </p>
      </div>

      {/* App Icon Launcher Grid */}
      <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-5 gap-y-8">
        {BUILT_IN_APPS.map(app => (
          <button
            key={app.id}
            type="button"
            onClick={() => onSelectApp(app.id)}
            aria-label={`Open ${app.name} — ${app.description}`}
            title={app.description}
            className="group flex flex-col items-center text-center focus:outline-none cursor-pointer"
          >
            <div
              className={`relative w-20 h-20 sm:w-24 sm:h-24 rounded-[22px] sm:rounded-[26px] border flex items-center justify-center shadow-[0_14px_30px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.12)] transition-all duration-200 ease-out group-hover:-translate-y-1 group-active:scale-95 group-focus-visible:ring-2 group-focus-visible:ring-[#00f0ff] ${app.tileClassName}`}
            >
              {app.renderAppIcon()}
            </div>

            <span className="mt-3 text-xs sm:text-sm font-semibold text-white/95 group-hover:text-[#00f0ff] transition-colors tracking-tight whitespace-nowrap">
              {app.name}
            </span>
            <span className="mt-0.5 text-[11px] text-white/45 leading-snug max-w-[140px] line-clamp-1">
              {app.category}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

