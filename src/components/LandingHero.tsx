import React, { useMemo } from 'react';
import {
  Play,
  FileText,
  Upload,
  ArrowRight,
  PlusCircle,
  ThumbsUp,
  Download,
  Eye,
  GraduationCap,
  Users,
  Compass,
  ArrowUpRight
} from 'lucide-react';
import { StudyNote, StudentUser } from '../types/index.ts';
import { getAllPrograms, getAllProgramDiscussions } from '../lib/programStore.ts';
import { MATERIAL_TYPE_LABELS } from '../data/seedData.ts';
import { getNoteCourseCategory, getNoteCourseDisplay } from '../lib/resourceService.ts';
import { GlobalPlatformMetrics } from '../lib/supabaseClient.ts';
import { RaysOrigin } from './LightRays.tsx';
import { InfoCenterSectionId } from '../data/legalAndInfoData.ts';

interface LandingHeroProps {
  notes?: StudyNote[];
  user?: StudentUser | null;
  globalMetrics?: GlobalPlatformMetrics;
  onBrowseMaterials: () => void;
  onUploadNotes: () => void;
  onWatchDemo: () => void;
  onPreviewNote?: (note: StudyNote) => void;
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
  onDownloadNote,
  onOpenProgram,
  onOpenExplorePrograms,
  onOpenInfoCenter,
}) => {
  const showAdminSections = Boolean(onOpenExplorePrograms || onOpenProgram);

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

    const activeProgramsCount = showAdminSections
      ? getAllPrograms().filter(p => (p.activeStudents || 0) > 0).length
      : 0;

    return {
      registeredUsers: totalRegisteredUsers.toLocaleString(),
      uploadedMaterials: totalUploadedMaterials.toLocaleString(),
      totalDownloads: totalDownloads.toLocaleString(),
      academicPrograms: activeProgramsCount.toLocaleString()
    };
  }, [notes, user, globalMetrics, showAdminSections]);

  // Featured top trending study notes sorted by popularity
  const trendingNotes = useMemo(() => {
    return [...notes]
      .sort(
        (a, b) =>
          b.upvotesCount * 2 + b.downloadsCount - (a.upvotesCount * 2 + a.downloadsCount)
      )
      .slice(0, 3);
  }, [notes]);

  // Spotlight active academic programs (only those with at least 1 student)
  const spotlightPrograms = useMemo(() => {
    return getAllPrograms()
      .filter(p => (p.activeStudents || 0) >= 1)
      .slice(0, 4);
  }, [notes, user]);

  // Real discussions from student store
  const sampleDiscussions = useMemo(() => {
    return getAllProgramDiscussions().slice(0, 3);
  }, [notes, user]);

  return (
    <div className="relative z-10 font-outfit text-[#f4f6f9]">
      {/* 1. ARCHITECTURAL HERO SECTION (2-Column Editorial Composition) */}
      <section className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16 lg:pt-20 pb-12 sm:pb-20">
        {/* Subtle readability scrim over interactive WebGL light rays */}
        <div
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgba(7,9,13,0.72)_0%,rgba(7,9,13,0.35)_60%,transparent_100%)]"
          aria-hidden="true"
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Primary Value Proposition & Action */}
          <div className="lg:col-span-7 space-y-5 sm:space-y-6">
            <p className="text-xs sm:text-sm font-medium text-cyan-300/90 tracking-wide">
              Peer-shared academic study archive
            </p>

            <h1 className="font-display text-[clamp(2.25rem,8vw,3.95rem)] font-bold tracking-[-0.025em] leading-[1.04] text-white [text-wrap:balance]">
              Every lecture note and exam paper, organized by degree.
            </h1>

            <p className="text-sm sm:text-base md:text-lg text-[#b3bccb] max-w-xl leading-relaxed font-normal">
              Search course-tagged PDFs across semesters, preview full documents directly in your browser, and share verified notes with fellow students.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onBrowseMaterials}
                className="w-full sm:w-auto min-h-[46px] px-6 py-3 bg-white text-[#07090d] font-semibold text-sm rounded-lg hover:bg-[#e5e9f0] transition-colors cursor-pointer inline-flex items-center justify-center gap-2 active:scale-[0.99]"
              >
                <span>Explore Study Library</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onWatchDemo}
                className="w-full sm:w-auto min-h-[46px] px-5 py-3 bg-[#0d1117]/85 border border-white/15 text-[#e6eaf0] font-medium text-sm rounded-lg hover:bg-white/[0.06] hover:border-white/30 transition-colors cursor-pointer inline-flex items-center justify-center gap-2 active:scale-[0.99]"
              >
                <Play className="w-3.5 h-3.5 fill-current text-cyan-300" />
                <span>Watch Demo</span>
              </button>
            </div>
          </div>

          {/* Right Column: Live Repository Ledger Index */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-white/10 bg-[#0c1017]/90 backdrop-blur-xl overflow-hidden shadow-xl">
              <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-white">
                  Trending in Library
                </span>
                <span className="text-xs font-jetbrains text-[#9aa3b2] tabular-nums">
                  {notes.length} {notes.length === 1 ? 'document' : 'documents'}
                </span>
              </div>

              {trendingNotes.length > 0 ? (
                <div className="divide-y divide-white/[0.07]">
                  {trendingNotes.map((note) => (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => onPreviewNote?.(note)}
                      className="w-full text-left px-4 sm:px-5 py-3.5 hover:bg-white/[0.04] transition-colors cursor-pointer flex items-start justify-between gap-3 group"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-jetbrains text-[#9aa3b2] truncate">
                          <span className="text-cyan-300 font-medium">
                            {getNoteCourseCategory(note)}
                          </span>
                          <span aria-hidden="true" className="text-white/25">·</span>
                          <span className="truncate">{getNoteCourseDisplay(note)}</span>
                        </div>
                        <div className="text-sm font-semibold text-white group-hover:text-cyan-200 transition-colors line-clamp-1">
                          {note.title}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-jetbrains text-[#7e8899] tabular-nums">
                          <span>{note.pageCount} pages</span>
                          <span aria-hidden="true" className="text-white/20">·</span>
                          <span>{note.downloadsCount} downloads</span>
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-white/35 group-hover:text-cyan-300 transition-colors shrink-0 mt-1" />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center space-y-3">
                  <FileText className="w-6 h-6 text-white/30 mx-auto" />
                  <p className="text-sm font-medium text-white/80">
                    Repository awaits its first PDF
                  </p>
                  <button
                    type="button"
                    onClick={onUploadNotes}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-white text-[#07090d] text-xs font-semibold hover:bg-[#e5e9f0] transition-colors cursor-pointer"
                  >
                    Upload Study Material
                  </button>
                </div>
              )}

              <div className="px-4 sm:px-5 py-3 border-t border-white/[0.08] bg-white/[0.015] flex items-center justify-between">
                <button
                  type="button"
                  onClick={onBrowseMaterials}
                  className="text-xs font-medium text-cyan-300 hover:text-cyan-200 transition-colors cursor-pointer inline-flex items-center gap-1.5 py-1"
                >
                  <span>Browse all resources</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onUploadNotes}
                  className="text-xs font-medium text-[#b3bccb] hover:text-white transition-colors cursor-pointer py-1"
                >
                  Share a PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. HAIRLINE-DIVIDED REAL-TIME PLATFORM LEDGER (Unboxed) */}
      <section id="metrics-real" className="border-y border-white/[0.08] bg-[#07090d]/70 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`grid divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08] ${
              showAdminSections ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            {[
              {
                label: 'Registered Students',
                value: liveStats.registeredUsers,
                desc: 'Verified accounts across devices'
              },
              {
                label: 'Uploaded Materials',
                value: liveStats.uploadedMaterials,
                desc: 'Lecture notes, exams, and guides'
              },
              {
                label: 'Total Downloads',
                value: liveStats.totalDownloads,
                desc: 'Documents saved for offline study'
              },
              ...(showAdminSections
                ? [
                    {
                      label: 'Academic Programs',
                      value: liveStats.academicPrograms,
                      desc: 'Active degree tracks'
                    }
                  ]
                : [])
            ].map((metric) => (
              <div key={metric.label} className="py-6 sm:py-8 sm:px-6 first:sm:pl-0 last:sm:pr-0">
                <div className="font-display text-3xl sm:text-4xl font-bold text-white tabular-nums tracking-tight">
                  {metric.value}
                </div>
                <div className="text-sm font-semibold text-[#e6eaf0] mt-1">
                  {metric.label}
                </div>
                <div className="text-xs text-[#8b95a5] mt-0.5">
                  {metric.desc}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. FEATURED STUDY MATERIALS (Direct on Canvas, No Outer Box Wrapper) */}
      <section id="materials-featured" className="py-12 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-cyan-300/90">Study repository</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Featured and trending study notes
            </h2>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onBrowseMaterials}
              className="flex-1 sm:flex-initial justify-center min-h-[40px] px-4 py-2 bg-[#0d1117] hover:bg-white/[0.06] border border-white/15 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>Browse All ({notes.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onUploadNotes}
              className="flex-1 sm:flex-initial justify-center min-h-[40px] px-4 py-2 bg-cyan-400 hover:bg-cyan-300 text-[#07090d] text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Upload Note</span>
            </button>
          </div>
        </div>

        {trendingNotes.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {trendingNotes.map((note) => (
              <article
                key={note.id}
                className="p-5 rounded-xl border border-white/[0.09] bg-[#0c1017]/85 hover:border-white/20 transition-colors flex flex-col justify-between min-w-0"
              >
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5 text-xs font-jetbrains text-[#8b95a5] mb-2">
                    <span className="font-semibold text-cyan-300 truncate">
                      {getNoteCourseCategory(note)}
                    </span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className="text-[11px] text-[#b3bccb] shrink-0">
                      {MATERIAL_TYPE_LABELS[note.materialType]?.label || note.materialType}
                    </span>
                  </div>

                  <div className="text-[11px] font-medium text-[#9aa3b2] mb-1.5 truncate font-jetbrains">
                    {getNoteCourseDisplay(note)}
                  </div>

                  <h3
                    onClick={() => onPreviewNote?.(note)}
                    className="text-base font-bold text-white hover:text-cyan-200 transition-colors line-clamp-2 mb-2 cursor-pointer"
                  >
                    {note.title}
                  </h3>

                  <p className="text-xs text-[#8b95a5] line-clamp-2 mb-4 leading-relaxed">
                    {note.description ||
                      `${getNoteCourseCategory(note)} study material shared for ${getNoteCourseDisplay(note)}`}
                  </p>
                </div>

                <div className="pt-3.5 border-t border-white/[0.08] flex items-center justify-between text-xs text-[#8b95a5]">
                  <div className="flex items-center gap-3 tabular-nums font-jetbrains">
                    <span className="flex items-center gap-1 text-[11px]">
                      <ThumbsUp className="w-3 h-3 text-white/50" />
                      {note.upvotesCount}
                    </span>
                    <span className="flex items-center gap-1 text-[11px]">
                      <Download className="w-3 h-3 text-white/50" />
                      {note.downloadsCount}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {onPreviewNote && (
                      <button
                        type="button"
                        onClick={() => onPreviewNote(note)}
                        title="Preview PDF"
                        className="min-h-[38px] sm:min-h-[34px] px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-white text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5 text-cyan-300" />
                        <span>Preview PDF</span>
                      </button>
                    )}
                    {onDownloadNote && (
                      <button
                        type="button"
                        onClick={() => onDownloadNote(note)}
                        title="Download PDF"
                        aria-label={`Download ${note.title}`}
                        className="min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] p-2 rounded-lg bg-white text-[#07090d] hover:bg-[#e5e9f0] transition-colors cursor-pointer flex items-center justify-center"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="py-12 px-6 rounded-xl border border-white/[0.09] bg-[#0c1017]/80 text-center">
            <FileText className="w-8 h-8 text-white/25 mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-white">No study notes uploaded yet</p>
            <p className="text-xs text-[#8b95a5] mt-1 mb-5">
              Upload the first PDF lecture note, exam paper, or study guide to start the archive.
            </p>
            <button
              type="button"
              onClick={onUploadNotes}
              className="px-5 py-2.5 rounded-lg bg-white text-[#07090d] text-xs font-semibold hover:bg-[#e5e9f0] transition-colors cursor-pointer"
            >
              Upload First Note
            </button>
          </div>
        )}
      </section>

      {/* 4. ACADEMIC PROGRAMS SPOTLIGHT (Admin Only, Direct Unboxed Grid) */}
      {showAdminSections && (
        <section id="programs-spotlight" className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-t border-white/[0.08]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-cyan-300/90">Degree curricula</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Active academic programs
              </h2>
            </div>
            {onOpenExplorePrograms && (
              <button
                type="button"
                onClick={onOpenExplorePrograms}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0d1117] border border-white/15 hover:border-white/30 text-white text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
              >
                <span>Explore All Degrees</span>
                <Compass className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {spotlightPrograms.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {spotlightPrograms.map((prog) => (
                <div
                  key={prog.id}
                  onClick={() => onOpenProgram && onOpenProgram(prog.id)}
                  className="p-5 rounded-xl bg-[#0c1017]/85 border border-white/[0.09] hover:border-white/25 transition-colors cursor-pointer flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-jetbrains text-[#8b95a5] mb-2">
                      <span className="text-cyan-300 font-semibold">{prog.shortCode}</span>
                      <span aria-hidden="true" className="text-white/25">·</span>
                      <span>{prog.degreeTier}</span>
                    </div>
                    <h3 className="text-sm font-bold text-white group-hover:text-cyan-200 transition-colors mb-2">
                      {prog.name}
                    </h3>
                    <p className="text-xs text-[#8b95a5] line-clamp-2 mb-4">
                      {prog.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-[#8b95a5] font-jetbrains tabular-nums">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3 text-white/50" />
                      {prog.activeStudents} Students
                    </span>
                    <span className="text-cyan-300 flex items-center gap-0.5">
                      Open <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 px-6 rounded-xl border border-white/[0.09] bg-[#0c1017]/80 text-center">
              <GraduationCap className="w-8 h-8 text-white/25 mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-white">No active degree programs unlocked yet</p>
              <p className="text-xs text-[#8b95a5] mt-1 mb-4">
                Degree programs unlock automatically when students register under that discipline.
              </p>
              {onOpenExplorePrograms && (
                <button
                  type="button"
                  onClick={onOpenExplorePrograms}
                  className="px-4 py-2 rounded-lg bg-white text-[#07090d] text-xs font-semibold hover:bg-[#e5e9f0] transition-colors cursor-pointer"
                >
                  Explore Programs
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* 5. COMMUNITY DISCUSSIONS (Admin Only, Direct Unboxed Grid) */}
      {showAdminSections && (
        <section id="community-discussions" className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-t border-white/[0.08]">
          <div className="flex items-end justify-between mb-8">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-cyan-300/90">Peer discussions</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Recent student questions and answers
              </h2>
            </div>
            {onOpenProgram && (
              <button
                type="button"
                onClick={() => onOpenProgram('bs-cs')}
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 hover:text-white transition-colors cursor-pointer"
              >
                <span>Join Program Discussion</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {sampleDiscussions.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {sampleDiscussions.map((post) => (
                <div
                  key={post.id}
                  className="p-5 rounded-xl bg-[#0c1017]/85 border border-white/[0.09] flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-jetbrains text-[#8b95a5] mb-2">
                      <span className="text-cyan-300">{post.category}</span>
                      <span className="tabular-nums">{post.commentsCount || 0} replies</span>
                    </div>
                    <h3 className="text-sm font-bold text-white mb-2 line-clamp-2">
                      {post.title}
                    </h3>
                    <p className="text-xs text-[#8b95a5] line-clamp-3 mb-4 leading-relaxed">
                      {post.content}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-[#8b95a5]">
                    <span>by {post.authorName}</span>
                    <span className="flex items-center gap-1 tabular-nums">
                      <ThumbsUp className="w-3 h-3 text-white/50" />
                      {post.upvotesCount}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 px-6 rounded-xl border border-white/[0.09] bg-[#0c1017]/80 text-center">
              <p className="text-sm font-semibold text-white">No community discussions yet</p>
              <p className="text-xs text-[#8b95a5] mt-1">
                Join your academic program cohort to open the first peer discussion thread.
              </p>
            </div>
          )}
        </section>
      )}

      {/* 6. ABOUT XEUSAR (Editorial Split with Numbered Pillars — Zero Nested Boxes) */}
      <section id="about-us" className="py-12 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-t border-white/[0.08] scroll-mt-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-medium text-cyan-300/90">About Xeusar</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              Structured open access to academic course resources.
            </h2>
            <p className="text-sm text-[#b3bccb] leading-relaxed">
              Xeusar is a free educational archive built so students can discover, inspect, and exchange course materials without paywalls or cluttered file links.
            </p>
            <p className="text-sm text-[#8b95a5] leading-relaxed">
              Every uploaded PDF is indexed by degree program, semester, and course name, making exam preparation straightforward across cohorts.
            </p>

            {onOpenInfoCenter && (
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenInfoCenter('about')}
                  className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#07090d] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>About Us &amp; FAQs</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInfoCenter('terms')}
                  className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0d1117] border border-white/15 hover:border-white/30 text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  <span>Terms &amp; Conditions</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInfoCenter('copyright')}
                  className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-transparent border border-white/10 hover:border-white/25 text-[#b3bccb] hover:text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  <span>Copyright Policy</span>
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 border-t border-white/[0.08] sm:border-t-0">
            {[
              {
                num: '01.',
                title: 'Study Library',
                desc: 'Filter lecture notes, past papers, assignments, and cheat sheets by course and year.'
              },
              {
                num: '02.',
                title: 'Degree Curricula',
                desc: 'Organize materials directly around undergraduate and graduate semester tracks.'
              },
              {
                num: '03.',
                title: 'In-Browser Reader',
                desc: 'Inspect multi-page PDF documents with page thumbnails and zoom before downloading.'
              },
              {
                num: '04.',
                title: 'Peer Attribution',
                desc: 'Credit contributing students, track helpful resources, and sync updates in real time.'
              }
            ].map((item) => (
              <div
                key={item.title}
                className="py-5 sm:p-6 border-b border-white/[0.08] sm:odd:border-r space-y-2"
              >
                <div className="text-xs font-jetbrains text-cyan-300 font-medium">
                  {item.num}
                </div>
                <h3 className="text-base font-bold text-white">{item.title}</h3>
                <p className="text-xs sm:text-sm text-[#8b95a5] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. CALL TO ACTION STRIP */}
      <section id="cta-contribute" className="py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div className="rounded-xl border border-white/10 bg-[#0c1017]/90 p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Contribute your course notes to the archive.
            </h2>
            <p className="text-sm text-[#9aa3b2] leading-relaxed">
              Upload clean PDF lecture notes, lab manuals, or solved past papers so students in your degree program can prepare faster.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onUploadNotes}
              className="min-h-[44px] px-5 py-2.5 bg-white text-[#07090d] font-semibold text-xs sm:text-sm rounded-lg hover:bg-[#e5e9f0] transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Notes</span>
            </button>
            <button
              type="button"
              onClick={onBrowseMaterials}
              className="min-h-[44px] px-5 py-2.5 bg-transparent border border-white/15 text-white font-medium text-xs sm:text-sm rounded-lg hover:bg-white/[0.06] hover:border-white/30 transition-colors cursor-pointer inline-flex items-center justify-center"
            >
              Browse Library
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
