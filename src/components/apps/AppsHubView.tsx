import React from 'react';
import { ArrowRight, FilePenLine, ShieldCheck, LayoutGrid } from 'lucide-react';
import { SupabaseClient } from '@supabase/supabase-js';
import { StudentUser, StudyNote } from '../../types/index.ts';
import { PdfEditorWorkspace } from './PdfEditorWorkspace.tsx';

export type BuiltInAppId = 'pdf-editor';

export interface BuiltInAppDefinition {
  id: BuiltInAppId;
  name: string;
  category: string;
  summary: string;
  highlights: string[];
  icon: React.FC<{ className?: string }>;
}

export const BUILT_IN_APPS: BuiltInAppDefinition[] = [
  {
    id: 'pdf-editor',
    name: 'PDF Editor',
    category: 'Document Studio',
    summary:
      'Edit text directly inside PDFs, add or delete pages, rotate & merge files, draw or type signatures, highlight, redact, and install your edited PDF locally.',
    highlights: [
      'Edit PDF text & insert new text boxes',
      'Add, duplicate, rotate, reorder & delete pages',
      'Draw, type, or upload signatures',
      'Runs locally — zero AI limits & zero server storage retained'
    ],
    icon: FilePenLine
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
      <div className="mb-8">
        <div className="flex items-center gap-2 text-xs font-jetbrains uppercase tracking-wider text-[#00f0ff] mb-2">
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>Built-In Utilities</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Xeusar Apps
        </h1>
        <p className="text-xs sm:text-sm text-white/60 mt-1.5 max-w-2xl">
          Self-contained study tools built right into the website. Every utility runs natively in
          your browser with no AI quotas, no usage caps, and automatic cleanup so files do not
          occupy website storage after download.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {BUILT_IN_APPS.map(app => {
          const Icon = app.icon;
          return (
            <div
              key={app.id}
              className="rounded-2xl bg-[#0b0e14]/90 border border-white/12 hover:border-[#00f0ff]/45 transition-all p-6 flex flex-col justify-between shadow-2xl"
            >
              <div>
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#00f0ff]/12 border border-[#00f0ff]/30 flex items-center justify-center text-[#00f0ff] shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-white leading-tight">{app.name}</h2>
                      <p className="text-[11px] font-jetbrains text-white/50 mt-0.5">
                        {app.category} · Unlimited Local Use
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-white/65 leading-relaxed mb-4">{app.summary}</p>

                <ul className="space-y-1.5 mb-6 text-xs text-white/75">
                  {app.highlights.map(item => (
                    <li key={item} className="flex items-center gap-2">
                      <span className="w-1 h-1 rounded-full bg-[#00f0ff] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Zero server storage
                </span>
                <button
                  type="button"
                  onClick={() => onSelectApp(app.id)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00f0ff] text-black text-xs font-bold hover:bg-[#00f0ff]/90 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Open {app.name}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
