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
  Sparkles,
  BookOpen,
  Layers,
  ShieldCheck
} from 'lucide-react';
import { StudyNote, StudentUser } from '../types/index.ts';
import { getAllPrograms, getAllProgramDiscussions } from '../lib/programStore.ts';
import { MATERIAL_TYPE_LABELS, SUBJECT_OPTIONS } from '../data/seedData.ts';
import { getNoteCourseCategory, getNoteCourseDisplay } from '../lib/resourceService.ts';
import { getResourcePath, getSubjectPath, isNoteIndexable } from '../lib/seoRoutes.ts';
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
  onOpenProgram,
  onOpenExplorePrograms,
  onOpenInfoCenter,
}) => {
  const showAdminSections = Boolean(onOpenExplorePrograms || onOpenProgram);

  const handleSpaAnchor = (
    e: React.MouseEvent<HTMLAnchorElement>,
    path: string,
    fallback?: () => void
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (fallback) {
      fallback();
    } else if (onNavigatePath) {
      onNavigatePath(path);
    }
  };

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

  // Featured top trending public study notes sorted by popularity
  const trendingNotes = useMemo(() => {
    return [...notes]
      .filter((n) => isNoteIndexable(n))
      .sort(
        (a, b) =>
          b.upvotesCount * 2 + b.downloadsCount - (a.upvotesCount * 2 + a.downloadsCount)
      )
      .slice(0, 3);
  }, [notes]);

  const browseCategoryLinks = useMemo(() => {
    const curated = ['Mathematics', 'English', 'Computer Science', 'Physics', 'Engineering'];
    const dynamic = SUBJECT_OPTIONS.filter(
      (s) => s !== 'All Subjects' && !curated.includes(s)
    );
    const noteSubjects = Array.from(
      new Set(notes.filter((n) => isNoteIndexable(n)).map((n) => getNoteCourseCategory(n)))
    ).filter((s) => !curated.includes(s) && !dynamic.includes(s));

    const merged = [...curated, ...dynamic, ...noteSubjects].slice(0, 8);
    return [
      { label: 'NET-1 & Past Papers', path: '/past-papers' },
      ...merged.map((subj) => ({ label: subj, path: getSubjectPath(subj) }))
    ];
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
    <div className="relative z-10 font-outfit text-white">
      {/* 1. CYBER-GLASS HERO SECTION */}
      <section className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-20 pb-12 sm:pb-20 text-center">
        {/* Ambient cyan radial aura behind hero */}
        <div
          className="pointer-events-none absolute left-1/2 top-10 -translate-x-1/2 w-[min(92vw,48rem)] h-72 rounded-full bg-[#00f0ff]/12 blur-[110px] -z-10"
          aria-hidden="true"
        />

        <div className="max-w-4xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/35 text-[#00f0ff] text-xs font-semibold tracking-wide shadow-[0_0_22px_rgba(0,240,255,0.2)]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Open Academic Knowledge Archive</span>
          </div>

          <h1 className="font-display text-[clamp(2.35rem,7.5vw,4.35rem)] font-extrabold tracking-tight leading-[1.06] bg-gradient-to-r from-white via-cyan-100 to-[#00f0ff] bg-clip-text text-transparent neon-text [text-wrap:balance]">
            Every lecture note and exam paper, organized by degree.
          </h1>

          <p className="text-sm sm:text-base md:text-lg text-white/65 max-w-2xl mx-auto leading-relaxed font-normal">
            Search course-tagged PDFs across semesters, preview full documents directly in your browser, and share verified study resources with fellow students.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
            <a
              href="/library"
              onClick={(e) => handleSpaAnchor(e, '/library', onBrowseMaterials)}
              className="w-full sm:w-auto min-h-[48px] px-7 py-3 bg-[#00f0ff] text-black font-bold text-sm rounded-full hover:bg-cyan-300 shadow-[0_0_28px_rgba(0,240,255,0.45)] hover:shadow-[0_0_40px_rgba(0,240,255,0.7)] transition-all cursor-pointer inline-flex items-center justify-center gap-2 active:scale-95"
            >
              <span>Explore Study Library</span>
              <ArrowRight className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={onWatchDemo}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-white/5 border border-white/15 hover:border-[#00f0ff]/50 hover:bg-white/10 text-white font-semibold text-sm rounded-full backdrop-blur-xl transition-all cursor-pointer inline-flex items-center justify-center gap-2 active:scale-95"
            >
              <Play className="w-3.5 h-3.5 fill-current text-[#00f0ff]" />
              <span>Watch Demo</span>
            </button>

            <button
              type="button"
              onClick={onUploadNotes}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-[#00f0ff]/10 border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 text-[#00f0ff] font-semibold text-sm rounded-full backdrop-blur-xl transition-all cursor-pointer inline-flex items-center justify-center gap-2 active:scale-95"
            >
              <Upload className="w-4 h-4" />
              <span>Share PDF</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. REAL-TIME GLASS METRIC BENTO CARDS */}
      <section id="metrics-real" className="px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto pb-12 sm:pb-16">
        <div
          className={`grid gap-4 sm:gap-5 ${
            showAdminSections ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          {[
            {
              label: 'Registered Students',
              value: liveStats.registeredUsers,
              desc: 'Verified accounts across devices',
              icon: Users,
              accent: 'text-[#00f0ff] bg-[#00f0ff]/15 border-[#00f0ff]/35 shadow-[0_0_18px_rgba(0,240,255,0.22)]'
            },
            {
              label: 'Uploaded Materials',
              value: liveStats.uploadedMaterials,
              desc: 'Lecture notes, exams, and guides',
              icon: FileText,
              accent: 'text-blue-300 bg-blue-500/15 border-blue-400/35 shadow-[0_0_18px_rgba(59,130,246,0.22)]'
            },
            {
              label: 'Total Downloads',
              value: liveStats.totalDownloads,
              desc: 'Documents saved for offline study',
              icon: Download,
              accent: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/35 shadow-[0_0_18px_rgba(16,185,129,0.22)]'
            },
            ...(showAdminSections
              ? [
                  {
                    label: 'Academic Programs',
                    value: liveStats.academicPrograms,
                    desc: 'Active degree tracks',
                    icon: GraduationCap,
                    accent: 'text-purple-300 bg-purple-500/15 border-purple-400/35 shadow-[0_0_18px_rgba(168,85,247,0.22)]'
                  }
                ]
              : [])
          ].map((metric) => {
            const Icon = metric.icon;
            return (
              <div
                key={metric.label}
                className="glass-card neon-glow-card p-5 sm:p-6 flex items-start justify-between gap-4"
              >
                <div>
                  <div className="font-display text-3xl sm:text-4xl font-extrabold bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-transparent tabular-nums tracking-tight">
                    {metric.value}
                  </div>
                  <div className="text-sm font-bold text-white mt-1.5">
                    {metric.label}
                  </div>
                  <div className="text-xs text-white/50 mt-0.5">
                    {metric.desc}
                  </div>
                </div>
                <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${metric.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. FEATURED STUDY MATERIALS */}
      <section id="materials-featured" className="py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[11px] font-semibold uppercase tracking-wider text-[#00f0ff]">
              <BookOpen className="w-3 h-3" />
              Study Repository
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-transparent">
              Featured and trending study notes
            </h2>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <a
              href="/library"
              onClick={(e) => handleSpaAnchor(e, '/library', onBrowseMaterials)}
              className="flex-1 sm:flex-initial justify-center min-h-[40px] px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/15 hover:border-[#00f0ff]/40 text-white text-xs font-semibold rounded-full transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>Browse All ({notes.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={onUploadNotes}
              className="flex-1 sm:flex-initial justify-center min-h-[40px] px-5 py-2 bg-[#00f0ff] hover:bg-cyan-300 text-black text-xs font-bold rounded-full shadow-[0_0_20px_rgba(0,240,255,0.35)] transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Upload Note</span>
            </button>
          </div>
        </div>

        {/* Crawlable Subject & Past Papers Quick Directory */}
        <nav aria-label="Browse by subject and past papers" className="flex flex-wrap items-center gap-2 mb-6">
          {browseCategoryLinks.map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => handleSpaAnchor(e, item.path)}
              className="px-3.5 py-1.5 rounded-full bg-white/5 hover:bg-[#00f0ff]/12 border border-white/10 hover:border-[#00f0ff]/40 text-xs font-medium text-white/75 hover:text-[#00f0ff] transition-colors"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {trendingNotes.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {trendingNotes.map((note) => {
              const noteCategory = getNoteCourseCategory(note);
              const notePath = getResourcePath(note);
              const subjPath = getSubjectPath(noteCategory);
              return (
              <article
                key={note.id}
                className="glass-card neon-glow-card p-5 sm:p-6 flex flex-col justify-between min-w-0"
              >
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5 mb-3">
                    <a
                      href={subjPath}
                      onClick={(e) => handleSpaAnchor(e, subjPath)}
                      className="px-2.5 py-0.5 rounded-full bg-[#00f0ff]/12 border border-[#00f0ff]/35 hover:border-[#00f0ff]/70 text-[11px] font-semibold text-[#00f0ff] truncate max-w-full transition-colors"
                    >
                      {noteCategory}
                    </a>
                    <a
                      href={note.materialType === 'past_exam' ? '/past-papers' : '/library'}
                      onClick={(e) =>
                        handleSpaAnchor(
                          e,
                          note.materialType === 'past_exam' ? '/past-papers' : '/library'
                        )
                      }
                      className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/15 hover:border-white/35 text-[11px] font-medium text-white/75 shrink-0 transition-colors"
                    >
                      {MATERIAL_TYPE_LABELS[note.materialType]?.label || note.materialType}
                    </a>
                  </div>

                  <div className="text-[11px] font-medium text-white/55 mb-1.5 truncate font-jetbrains">
                    {getNoteCourseDisplay(note)}
                  </div>

                  <h3 className="text-base sm:text-lg font-bold text-white line-clamp-2 mb-2">
                    <a
                      href={notePath}
                      onClick={(e) =>
                        handleSpaAnchor(
                          e,
                          notePath,
                          onOpenResource
                            ? () => onOpenResource(note)
                            : onPreviewNote
                            ? () => onPreviewNote(note)
                            : undefined
                        )
                      }
                      className="hover:text-[#00f0ff] transition-colors cursor-pointer"
                    >
                      {note.title}
                    </a>
                  </h3>

                  <p className="text-xs text-white/55 line-clamp-2 mb-4 leading-relaxed">
                    {note.description ||
                      `${noteCategory} study material shared for ${getNoteCourseDisplay(note)}`}
                  </p>
                </div>

                <div className="pt-3.5 border-t border-white/10 flex items-center justify-between text-xs text-white/60">
                  <div className="flex items-center gap-3 tabular-nums font-jetbrains">
                    <span className="flex items-center gap-1 text-[11px]">
                      <ThumbsUp className="w-3 h-3 text-[#00f0ff]" />
                      {note.upvotesCount}
                    </span>
                    <span className="flex items-center gap-1 text-[11px]">
                      <Download className="w-3 h-3 text-emerald-400" />
                      {note.downloadsCount}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {onPreviewNote && (
                      <button
                        type="button"
                        onClick={() => onPreviewNote(note)}
                        title="Preview PDF"
                        className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#00f0ff]" />
                        <span>Preview</span>
                      </button>
                    )}
                    {onDownloadNote && (
                      <button
                        type="button"
                        onClick={() => onDownloadNote(note)}
                        title="Download PDF"
                        aria-label={`Download ${note.title}`}
                        className="min-h-[36px] min-w-[36px] p-2 rounded-full bg-[#00f0ff] text-black hover:bg-cyan-300 shadow-[0_0_16px_rgba(0,240,255,0.35)] transition-all cursor-pointer flex items-center justify-center active:scale-95"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        ) : (
          <div className="glass-card py-12 px-6 text-center">
            <FileText className="w-9 h-9 text-[#00f0ff]/40 mx-auto mb-3" />
            <p className="text-sm font-bold text-white">No study notes uploaded yet</p>
            <p className="text-xs text-white/55 mt-1 mb-5">
              Upload the first PDF lecture note, exam paper, or study guide to start the archive.
            </p>
            <button
              type="button"
              onClick={onUploadNotes}
              className="px-6 py-2.5 rounded-full bg-[#00f0ff] text-black text-xs font-bold shadow-[0_0_20px_rgba(0,240,255,0.35)] hover:bg-cyan-300 transition-all cursor-pointer"
            >
              Upload First Note
            </button>
          </div>
        )}
      </section>

      {/* 4. ACADEMIC PROGRAMS SPOTLIGHT (Admin Only) */}
      {showAdminSections && (
        <section id="programs-spotlight" className="py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[11px] font-semibold uppercase tracking-wider text-[#00f0ff]">
                <GraduationCap className="w-3 h-3" />
                Degree Curricula
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-transparent">
                Active academic programs
              </h2>
            </div>
            {onOpenExplorePrograms && (
              <button
                type="button"
                onClick={onOpenExplorePrograms}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/15 hover:border-[#00f0ff]/40 text-white text-xs font-semibold transition-all cursor-pointer self-start sm:self-auto"
              >
                <span>Explore All Degrees</span>
                <Compass className="w-3.5 h-3.5 text-[#00f0ff]" />
              </button>
            )}
          </div>

          {spotlightPrograms.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {spotlightPrograms.map((prog) => (
                <div
                  key={prog.id}
                  onClick={() => onOpenProgram && onOpenProgram(prog.id)}
                  className="glass-card neon-glow-card p-5 cursor-pointer flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center gap-1.5 mb-2.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#00f0ff]/15 border border-[#00f0ff]/35 text-[11px] font-jetbrains font-semibold text-[#00f0ff]">
                        {prog.shortCode}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-jetbrains text-white/65">
                        {prog.degreeTier}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white group-hover:text-[#00f0ff] transition-colors mb-2">
                      {prog.name}
                    </h3>
                    <p className="text-xs text-white/55 line-clamp-2 mb-4">
                      {prog.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-white/60 font-jetbrains tabular-nums">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3 text-[#00f0ff]" />
                      {prog.activeStudents} Students
                    </span>
                    <span className="text-[#00f0ff] flex items-center gap-0.5 font-semibold">
                      Open <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="glass-card py-10 px-6 text-center">
              <GraduationCap className="w-8 h-8 text-[#00f0ff]/40 mx-auto mb-2.5" />
              <p className="text-sm font-bold text-white">No active degree programs unlocked yet</p>
              <p className="text-xs text-white/55 mt-1 mb-4">
                Degree programs unlock automatically when students register under that discipline.
              </p>
              {onOpenExplorePrograms && (
                <button
                  type="button"
                  onClick={onOpenExplorePrograms}
                  className="px-5 py-2 rounded-full bg-[#00f0ff] text-black text-xs font-bold shadow-[0_0_20px_rgba(0,240,255,0.35)] hover:bg-cyan-300 transition-all cursor-pointer"
                >
                  Explore Programs
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* 5. COMMUNITY DISCUSSIONS (Admin Only) */}
      {showAdminSections && (
        <section id="community-discussions" className="py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
          <div className="flex items-end justify-between mb-8">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[11px] font-semibold uppercase tracking-wider text-[#00f0ff]">
                Peer Discussions
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-transparent">
                Recent student questions and answers
              </h2>
            </div>
            {onOpenProgram && (
              <button
                type="button"
                onClick={() => onOpenProgram('bs-cs')}
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#00f0ff] hover:text-white transition-colors cursor-pointer"
              >
                <span>Join Program Discussion</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {sampleDiscussions.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {sampleDiscussions.map((post) => (
                <div
                  key={post.id}
                  className="glass-card neon-glow-card p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-jetbrains text-white/55 mb-2.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#00f0ff]/15 border border-[#00f0ff]/30 text-[#00f0ff]">
                        {post.category}
                      </span>
                      <span className="tabular-nums">{post.commentsCount || 0} replies</span>
                    </div>
                    <h3 className="text-sm font-bold text-white mb-2 line-clamp-2">
                      {post.title}
                    </h3>
                    <p className="text-xs text-white/55 line-clamp-3 mb-4 leading-relaxed">
                      {post.content}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-white/55">
                    <span>by {post.authorName}</span>
                    <span className="flex items-center gap-1 tabular-nums text-[#00f0ff]">
                      <ThumbsUp className="w-3 h-3" />
                      {post.upvotesCount}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="glass-card py-10 px-6 text-center">
              <p className="text-sm font-bold text-white">No community discussions yet</p>
              <p className="text-xs text-white/55 mt-1">
                Join your academic program cohort to open the first peer discussion thread.
              </p>
            </div>
          )}
        </section>
      )}

      {/* 6. ABOUT XEUSAR BENTO GRID */}
      <section id="about-us" className="py-12 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto scroll-mt-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[11px] font-semibold uppercase tracking-wider text-[#00f0ff]">
              About Xeusar
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-transparent [text-wrap:balance]">
              Structured open access to academic course resources.
            </h2>
            <p className="text-sm text-white/70 leading-relaxed">
              Xeusar is a free educational archive built so students can discover, inspect, and exchange course materials without paywalls or cluttered file links.
            </p>
            <p className="text-sm text-white/55 leading-relaxed">
              Every uploaded PDF is indexed by degree program, semester, and course name, making exam preparation straightforward across cohorts.
            </p>

            {onOpenInfoCenter && (
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <a
                  href="/about"
                  onClick={(e) => handleSpaAnchor(e, '/about', () => onOpenInfoCenter('about'))}
                  className="min-h-[40px] inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#00f0ff] hover:bg-cyan-300 text-black text-xs font-bold shadow-[0_0_20px_rgba(0,240,255,0.35)] transition-all cursor-pointer"
                >
                  <span>About Us &amp; FAQs</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
                <a
                  href="/terms"
                  onClick={(e) => handleSpaAnchor(e, '/terms', () => onOpenInfoCenter('terms'))}
                  className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/15 hover:border-[#00f0ff]/40 text-white text-xs font-semibold transition-all cursor-pointer"
                >
                  <span>Terms &amp; Conditions</span>
                </a>
                <a
                  href="/copyright"
                  onClick={(e) => handleSpaAnchor(e, '/copyright', () => onOpenInfoCenter('copyright'))}
                  className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/15 hover:border-[#00f0ff]/40 text-white/75 hover:text-white text-xs font-semibold transition-all cursor-pointer"
                >
                  <span>Copyright Policy</span>
                </a>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                icon: BookOpen,
                title: 'Study Library',
                desc: 'Filter lecture notes, past papers, assignments, and cheat sheets by course and year.'
              },
              {
                icon: Layers,
                title: 'Degree Curricula',
                desc: 'Organize materials directly around undergraduate and graduate semester tracks.'
              },
              {
                icon: Eye,
                title: 'In-Browser Reader',
                desc: 'Inspect multi-page PDF documents with page thumbnails and zoom before downloading.'
              },
              {
                icon: ShieldCheck,
                title: 'Peer Attribution',
                desc: 'Credit contributing students, track helpful resources, and sync updates in real time.'
              }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="glass-card neon-glow-card p-5 space-y-2.5"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#00f0ff]/12 border border-[#00f0ff]/30 flex items-center justify-center text-[#00f0ff]">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-bold text-white">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-white/55 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. GLOWING CYBER CTA BANNER */}
      <section id="cta-contribute" className="py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div className="glass-card neon-glow-card relative overflow-hidden rounded-3xl p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6 border border-[#00f0ff]/25">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-20 w-72 h-72 rounded-full bg-[#00f0ff]/15 blur-3xl"
          />
          <div className="space-y-2 max-w-xl relative z-10">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-transparent">
              Contribute your course notes to the archive.
            </h2>
            <p className="text-sm text-white/65 leading-relaxed">
              Upload clean PDF lecture notes, lab manuals, or solved past papers so students in your degree program can prepare faster.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 relative z-10">
            <button
              type="button"
              onClick={onUploadNotes}
              className="min-h-[46px] px-6 py-2.5 bg-[#00f0ff] text-black font-bold text-xs sm:text-sm rounded-full hover:bg-cyan-300 shadow-[0_0_24px_rgba(0,240,255,0.4)] transition-all cursor-pointer inline-flex items-center justify-center gap-2 active:scale-95"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Notes</span>
            </button>
            <a
              href="/library"
              onClick={(e) => handleSpaAnchor(e, '/library', onBrowseMaterials)}
              className="min-h-[46px] px-6 py-2.5 bg-white/5 border border-white/15 text-white font-semibold text-xs sm:text-sm rounded-full hover:bg-white/10 hover:border-[#00f0ff]/40 transition-all cursor-pointer inline-flex items-center justify-center"
            >
              Browse Library
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
