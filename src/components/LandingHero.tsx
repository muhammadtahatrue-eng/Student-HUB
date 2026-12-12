import React, { useMemo } from 'react';
import {
  Play,
  FileText,
  ArrowRight,
  Plus,
  ThumbsUp,
  Eye,
  Edit3,
  Users,
  GraduationCap
} from 'lucide-react';
import { StudyNote, StudentUser } from '../types/index.ts';
import { getAllPrograms, getAllProgramDiscussions } from '../lib/programStore.ts';
import { GlobalPlatformMetrics } from '../lib/supabaseClient.ts';
import { RaysOrigin } from './LightRays.tsx';
import { InfoCenterSectionId } from '../data/legalAndInfoData.ts';
import { PlatformActivity } from './PlatformActivity.tsx';
import { NoteCard } from './NoteCard.tsx';
import { useScreenLayout } from '../lib/useScreenLayout.ts';

interface LandingHeroProps {
  notes?: StudyNote[];
  user?: StudentUser | null;
  globalMetrics?: GlobalPlatformMetrics;
  onBrowseMaterials: () => void;
  onUploadNotes: () => void;
  onWatchDemo: () => void;
  onPreviewNote?: (note: StudyNote) => void;
  onOpenResource?: (note: StudyNote) => void;
  onNavigatePath?: (path: string) => void;
  onDownloadNote?: (note: StudyNote) => void;
  onUpvoteNote?: (noteId: string) => void;
  onOpenProgram?: (programId: string) => void;
  onOpenExplorePrograms?: () => void;
  onOpenInfoCenter?: (section?: InfoCenterSectionId) => void;
  rayColor?: string;
  onChangeRayColor?: (color: string) => void;
  rayOrigin?: RaysOrigin;
  onChangeRayOrigin?: (origin: RaysOrigin) => void;
  rayPulsating?: boolean;
  onTogglePulsating?: () => void;
}

export const LandingHero: React.FC<LandingHeroProps> = ({
  notes = [],
  user,
  globalMetrics,
  onBrowseMaterials,
  onUploadNotes,
  onWatchDemo,
  onPreviewNote,
  onOpenResource,
  onNavigatePath,
  onDownloadNote,
  onUpvoteNote,
  onOpenProgram,
  onOpenExplorePrograms,
  onOpenInfoCenter,
}) => {
  const { isMobile, isDesktop } = useScreenLayout();

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    cb?: () => void
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    cb?.();
  };

  const showAdminSections = Boolean(onOpenExplorePrograms || onOpenProgram);
  const canUpvote = Boolean(user && !user.isGuest && user.emailConfirmed);

  // Real-time global platform metrics synced from Supabase across all devices
  const liveStats = useMemo(() => {
    const sharedNotes = notes.filter(n => !n.isUnsynced && !n.id.startsWith('seed-'));
    const fallbackUsers = new Set(sharedNotes.map(n => n.uploaderId).filter(Boolean));
    if (user && !user.isGuest && user.emailConfirmed && user.id) {
      fallbackUsers.add(user.id);
    }

    const totalRegisteredUsers = globalMetrics
      ? globalMetrics.registeredUsersCount
      : fallbackUsers.size;
    const totalUploadedMaterials = globalMetrics
      ? globalMetrics.uploadedMaterialsCount
      : sharedNotes.length;
    const totalDownloads = globalMetrics
      ? globalMetrics.totalDownloadsCount
      : sharedNotes.reduce((acc, n) => acc + (n.downloadsCount || 0), 0);

    return {
      registeredUsers: totalRegisteredUsers.toLocaleString(),
      uploadedMaterials: totalUploadedMaterials.toLocaleString(),
      totalDownloads: totalDownloads.toLocaleString()
    };
  }, [notes, user, globalMetrics]);

  // Featured top trending study notes sorted by popularity
  const trendingNotes = useMemo(() => {
    return [...notes]
      .sort((a, b) => ((b.upvotesCount * 2) + b.downloadsCount) - ((a.upvotesCount * 2) + a.downloadsCount))
      .slice(0, 3);
  }, [notes]);

  const spotlightPrograms = useMemo(() => {
    if (!showAdminSections) return [];
    return getAllPrograms()
      .filter(p => (p.activeStudents || 0) >= 1)
      .slice(0, 4);
  }, [showAdminSections, notes, user]);

  const sampleDiscussions = useMemo(() => {
    if (!showAdminSections) return [];
    return getAllProgramDiscussions().slice(0, 3);
  }, [showAdminSections, notes, user]);

  return (
    <div className="relative z-10 font-outfit text-[#EEF3FA]">
      {/* 1. LEFT-ALIGNED HERO WITH SOLID PDF PREVIEW STACK OVER FLARE */}
      <section className="relative overflow-hidden">
        <div
          className={`max-w-[1160px] mx-auto px-4 sm:px-6 grid items-center ${
            isMobile
              ? 'grid-cols-1 gap-8 py-10'
              : isDesktop
              ? 'grid-cols-[1.1fr_0.9fr] gap-12 lg:gap-16 py-20 lg:py-24'
              : 'grid-cols-[1.05fr_0.95fr] gap-8 py-14'
          }`}
        >
          <div className="min-w-0">
            <h1 className="text-[clamp(38px,6.4vw,88px)] font-bold leading-[0.98] tracking-[-0.04em] text-[#EEF3FA]">
              Connect. Learn. Share.
            </h1>

            <p className="mt-6 mb-9 max-w-[46ch] text-[18px] md:text-[19px] leading-[1.6] text-[#8C9BB3]">
              Peer-shared notes, past papers and free PDF tools, built for university students.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="/library"
                onClick={e => handleLinkClick(e, onBrowseMaterials)}
                className="inline-flex items-center justify-center h-11 px-5 rounded-[10px] bg-[#38E1F2] hover:brightness-105 text-[#04222A] text-[15px] font-semibold transition-all cursor-pointer whitespace-nowrap"
              >
                Explore materials
              </a>
              <button
                type="button"
                onClick={onWatchDemo}
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-[10px] border border-white/[0.16] bg-[#101826]/85 hover:bg-[#162033] text-[#EEF3FA] text-[15px] font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                <span>Watch demo</span>
              </button>
            </div>
          </div>

          {/* Stacked Solid PDF Preview Cards */}
          <div
            aria-hidden="true"
            className={`relative select-none ${
              isMobile ? 'h-[300px] sm:h-[340px]' : isDesktop ? 'h-[420px]' : 'h-[350px]'
            }`}
          >
            {/* Back Card */}
            <div className="absolute inset-[0_14%_22%_0] rounded-[14px] border border-white/[0.16] bg-[#101826] opacity-70 overflow-hidden shadow-[0_30px_60px_-30px_#000]">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08] text-[14px] text-[#8C9BB3]">
                <span className="truncate">Hec CS guide.pdf</span>
                <span className="num shrink-0">1 / 28</span>
              </div>
            </div>

            {/* Front Card */}
            <div className="absolute inset-[16%_0_0_14%] rounded-[14px] border border-white/[0.16] bg-[#101826] overflow-hidden shadow-[0_30px_60px_-30px_#000] flex flex-col">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08] text-[14px] text-[#8C9BB3]">
                <span className="truncate">Practice Sheet Parabola.pdf</span>
                <span className="num shrink-0">1 / 5</span>
              </div>
              <div className="flex-1 m-4 rounded-[8px] bg-[#F4F6FA] text-[#0A1019] p-5 overflow-hidden">
                <b className="block text-[18px] tracking-[-0.02em] font-semibold">
                  Parabola practice sheet
                </b>
                <div className="h-[6px] w-[80%] mt-2.5 rounded-[3px] bg-[#CBD3E1]" />
                <div className="h-[6px] w-[62%] mt-2 rounded-[3px] bg-[#CBD3E1]" />
                <svg viewBox="0 0 200 90" width="100%" className="mt-3.5 max-h-[120px]">
                  <path d="M10 80H190M100 6V84" stroke="#94A0B8" fill="none" />
                  <path d="M45 8Q100 152 155 8" stroke="#0A9DB0" strokeWidth="3" fill="none" />
                  <circle cx="100" cy="80" r="3.5" fill="#0A1019" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED STUDY LIBRARY PREVIEW */}
      <section
        id="materials-featured"
        className="py-12 md:py-[72px] border-t border-white/[0.08]"
      >
        <div className="max-w-[1160px] mx-auto px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-[clamp(28px,3.4vw,40px)] font-semibold tracking-[-0.03em] leading-[1.1] text-[#EEF3FA]">
                Study Library
              </h2>
              <p className="mt-2 text-[15px] text-[#8C9BB3] max-w-[56ch]">
                Browse, preview and download notes and past papers shared by other students.
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <a
                href="/library"
                onClick={e => handleLinkClick(e, onBrowseMaterials)}
                className="h-11 px-4 rounded-[10px] border border-white/[0.16] bg-[#101826] hover:bg-[#162033] text-[#EEF3FA] text-[15px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Browse all</span>
                <span className="num text-[#8C9BB3]">({notes.length})</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={onUploadNotes}
                className="h-11 px-5 rounded-[10px] bg-[#38E1F2] hover:brightness-105 text-[#04222A] text-[15px] font-semibold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Upload notes</span>
              </button>
            </div>
          </div>

          {trendingNotes.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {trendingNotes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  onPreview={n => onPreviewNote?.(n)}
                  onDownload={n => onDownloadNote?.(n)}
                  onUpvote={id => onUpvoteNote?.(id)}
                  onOpenResource={onOpenResource}
                  onNavigatePath={onNavigatePath}
                  canUpvote={canUpvote}
                />
              ))}
            </div>
          ) : (
            <div className="py-12 px-6 rounded-[14px] border border-dashed border-white/[0.16] bg-[#101826] text-center">
              <FileText className="w-7 h-7 text-[#8C9BB3] mx-auto mb-3" />
              <p className="text-[16px] font-medium text-[#EEF3FA]">
                No study notes uploaded yet
              </p>
              <p className="text-[15px] text-[#8C9BB3] mt-1 mb-5">
                Upload the first PDF lecture note, exam paper or cheat sheet to populate the library.
              </p>
              <button
                type="button"
                onClick={onUploadNotes}
                className="h-11 px-5 rounded-[10px] bg-[#38E1F2] hover:brightness-105 text-[#04222A] text-[15px] font-semibold transition-all cursor-pointer"
              >
                Upload notes
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 3. FREE TOOLS SECTION */}
      <section
        id="tools"
        className="py-12 md:py-[72px] border-t border-white/[0.08]"
      >
        <div className="max-w-[1160px] mx-auto px-6">
          <div className="mb-8">
            <h2 className="text-[clamp(28px,3.4vw,40px)] font-semibold tracking-[-0.03em] leading-[1.1] text-[#EEF3FA]">
              Free tools, no account needed
            </h2>
            <p className="mt-2 text-[15px] text-[#8C9BB3] max-w-[56ch]">
              Everything runs in your browser, so your files stay on your device.
            </p>
          </div>

          <div
            className={`grid ${
              isMobile ? 'grid-cols-1 gap-7' : isDesktop ? 'grid-cols-3 gap-12' : 'grid-cols-3 gap-8'
            }`}
          >
            <button
              type="button"
              onClick={onBrowseMaterials}
              className="text-left group cursor-pointer rounded-[14px] p-1 -m-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2]"
            >
              <div className="grid place-items-center w-11 h-11 mb-4 rounded-[12px] bg-[#162033] text-[#38E1F2]">
                <Eye className="w-[18px] h-[18px]" />
              </div>
              <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-[#EEF3FA] group-hover:text-[#38E1F2] transition-colors">
                PDF viewer
              </h3>
              <p className="mt-1.5 text-[15px] text-[#8C9BB3] leading-[1.6]">
                Read any material full screen, with sharp rendering on phones and large monitors.
              </p>
            </button>

            <button
              type="button"
              onClick={() => (onNavigatePath ? onNavigatePath('/apps/pdf-editor') : onBrowseMaterials())}
              className="text-left group cursor-pointer rounded-[14px] p-1 -m-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2]"
            >
              <div className="grid place-items-center w-11 h-11 mb-4 rounded-[12px] bg-[#162033] text-[#38E1F2]">
                <Edit3 className="w-[18px] h-[18px]" />
              </div>
              <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-[#EEF3FA] group-hover:text-[#38E1F2] transition-colors">
                PDF editor
              </h3>
              <p className="mt-1.5 text-[15px] text-[#8C9BB3] leading-[1.6]">
                Edit text, merge files, rotate pages and sign documents without uploading anything.
              </p>
            </button>

            <button
              type="button"
              onClick={onUploadNotes}
              className="text-left group cursor-pointer rounded-[14px] p-1 -m-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2]"
            >
              <div className="grid place-items-center w-11 h-11 mb-4 rounded-[12px] bg-[#162033] text-[#38E1F2]">
                <Users className="w-[18px] h-[18px]" />
              </div>
              <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-[#EEF3FA] group-hover:text-[#38E1F2] transition-colors">
                Peer sharing
              </h3>
              <p className="mt-1.5 text-[15px] text-[#8C9BB3] leading-[1.6]">
                Upload your own notes, like useful materials and help the next batch of students.
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* 4. PLATFORM ACTIVITY (HOME PAGE "/" ONLY) */}
      <PlatformActivity
        registeredUsers={liveStats.registeredUsers}
        uploadedMaterials={liveStats.uploadedMaterials}
        totalDownloads={liveStats.totalDownloads}
      />

      {/* 5. ADMIN SPOTLIGHT SECTIONS (Admin Only) */}
      {showAdminSections && spotlightPrograms.length > 0 && (
        <section className="py-12 md:py-[72px] border-t border-white/[0.08]">
          <div className="max-w-[1160px] mx-auto px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="text-[clamp(28px,3.4vw,40px)] font-semibold tracking-[-0.03em] leading-[1.1] text-[#EEF3FA]">
                  Active academic programs
                </h2>
                <p className="mt-2 text-[15px] text-[#8C9BB3]">
                  Degree curricula with active student cohorts.
                </p>
              </div>
              {onOpenExplorePrograms && (
                <button
                  type="button"
                  onClick={onOpenExplorePrograms}
                  className="h-11 px-4 rounded-[10px] border border-white/[0.16] bg-[#101826] hover:bg-[#162033] text-[15px] font-medium text-[#EEF3FA] inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto"
                >
                  <span>Explore all degrees</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {spotlightPrograms.map((prog) => (
                <button
                  key={prog.id}
                  type="button"
                  onClick={() => onOpenProgram?.(prog.id)}
                  className="text-left p-6 rounded-[14px] bg-[#101826] border border-white/[0.08] hover:border-white/[0.16] transition-colors cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[14px] text-[#8C9BB3] mb-2">
                      <span className="inline-flex items-center gap-1.5">
                        <GraduationCap className="w-4 h-4 text-[#8C9BB3]" />
                        {prog.shortCode}
                      </span>
                      <span>{prog.degreeTier}</span>
                    </div>
                    <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[#EEF3FA] mb-1.5">
                      {prog.name}
                    </h3>
                    <p className="text-[14px] text-[#8C9BB3] line-clamp-2">
                      {prog.description}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-[13px] text-[#8C9BB3]">
                    <span>
                      <span className="num text-[#EEF3FA]">{prog.activeStudents}</span> students
                    </span>
                    <span className="text-[#EEF3FA]">View</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {showAdminSections && sampleDiscussions.length > 0 && (
        <section className="py-12 md:py-[72px] border-t border-white/[0.08]">
          <div className="max-w-[1160px] mx-auto px-6">
            <div className="flex items-center justify-between gap-4 mb-8">
              <h2 className="text-[clamp(28px,3.4vw,40px)] font-semibold tracking-[-0.03em] leading-[1.1] text-[#EEF3FA]">
                Recent peer discussions
              </h2>
              {onOpenProgram && (
                <button
                  type="button"
                  onClick={() => onOpenProgram('bs-cs')}
                  className="text-[14px] text-[#EEF3FA] hover:text-[#38E1F2] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Open discussions</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {sampleDiscussions.map((post) => (
                <div
                  key={post.id}
                  className="p-6 rounded-[14px] bg-[#101826] border border-white/[0.08] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between text-[14px] text-[#8C9BB3] mb-2">
                      <span>{post.category}</span>
                      <span className="num">{post.commentsCount || 0} replies</span>
                    </div>
                    <h3 className="text-[18px] font-semibold text-[#EEF3FA] mb-1.5 line-clamp-2">
                      {post.title}
                    </h3>
                    <p className="text-[14px] text-[#8C9BB3] line-clamp-3">
                      {post.content}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-[13px] text-[#8C9BB3]">
                    <span>by {post.authorName}</span>
                    <span className="num inline-flex items-center gap-1">
                      <ThumbsUp className="w-3.5 h-3.5" />
                      {post.upvotesCount}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. ABOUT XEUSAR SECTION */}
      {onOpenInfoCenter && (
        <section
          id="about-us"
          className="py-12 md:py-[72px] border-t border-white/[0.08] scroll-mt-24"
        >
          <div className="max-w-[1160px] mx-auto px-6">
            <div className="rounded-[14px] border border-white/[0.08] bg-[#101826] p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="max-w-[60ch]">
                <h2 className="text-[clamp(24px,3vw,32px)] font-semibold tracking-[-0.03em] text-[#EEF3FA]">
                  About Xeusar
                </h2>
                <p className="mt-2 text-[15px] text-[#8C9BB3] leading-[1.6]">
                  Xeusar is a free educational platform built to help students discover, preview, edit and share study resources in one calm workspace.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <a
                  href="/about"
                  onClick={e => handleLinkClick(e, () => onOpenInfoCenter('about'))}
                  className="h-11 px-4 rounded-[10px] border border-white/[0.16] hover:bg-[#162033] text-[#EEF3FA] text-[15px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>About us &amp; FAQs</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="/terms"
                  onClick={e => handleLinkClick(e, () => onOpenInfoCenter('terms'))}
                  className="h-11 px-4 rounded-[10px] border border-white/[0.08] hover:border-white/[0.16] hover:bg-[#162033] text-[#8C9BB3] hover:text-[#EEF3FA] text-[15px] font-medium inline-flex items-center transition-colors cursor-pointer"
                >
                  Terms
                </a>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
