import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  Download,
  ExternalLink,
  Eye,
  FileText,
  GraduationCap,
  Layers,
  Lock,
  Search,
  Share2,
  Tag,
  ThumbsUp,
  User
} from 'lucide-react';
import { StudyNote } from '../types/index.ts';
import {
  getMaterialTypeLabel,
  getResourcePath,
  getSiteBaseUrl,
  getSubjectPath,
  isNoteIndexable
} from '../lib/seoRoutes.ts';
import { getNoteCourseCategory, getNoteCourseDisplay } from '../lib/resourceService.ts';

interface PublicResourceViewProps {
  note: StudyNote | null;
  allNotes: StudyNote[];
  isLoading: boolean;
  canUpvote: boolean;
  canManage: boolean;
  isAuthorizedForRestricted: boolean;
  onNavigatePath: (path: string) => void;
  onPreviewPdf: (note: StudyNote) => void;
  onDownload: (note: StudyNote) => void;
  onUpvote: (noteId: string) => void;
}

export const PublicResourceView: React.FC<PublicResourceViewProps> = ({
  note,
  allNotes,
  isLoading,
  canUpvote,
  canManage,
  isAuthorizedForRestricted,
  onNavigatePath,
  onPreviewPdf,
  onDownload,
  onUpvote
}) => {
  const [copiedUrl, setCopiedUrl] = useState(false);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigatePath(path);
  };

  const relatedNotes = useMemo(() => {
    if (!note) return [];
    const currentCategory = getNoteCourseCategory(note).toLowerCase();
    const currentCourse = getNoteCourseDisplay(note).toLowerCase();

    return allNotes
      .filter((candidate) => candidate.id !== note.id && isNoteIndexable(candidate))
      .map((candidate) => {
        let score = 0;
        const candCat = getNoteCourseCategory(candidate).toLowerCase();
        const candCourse = getNoteCourseDisplay(candidate).toLowerCase();
        if (candCat === currentCategory) score += 3;
        if (currentCourse && candCourse === currentCourse) score += 3;
        if (candidate.materialType === note.materialType) score += 2;
        if (note.programId && candidate.programId === note.programId) score += 1;
        return { candidate, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || b.candidate.downloadsCount - a.candidate.downloadsCount)
      .slice(0, 4)
      .map((entry) => entry.candidate);
  }, [note, allNotes]);

  // 1. Loading skeleton state
  if (isLoading && !note) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-20 font-outfit text-white">
        <div className="glass-card p-6 sm:p-8 animate-pulse space-y-4">
          <div className="h-4 w-48 bg-white/10 rounded" />
          <div className="h-8 w-3/4 bg-white/15 rounded" />
          <div className="h-4 w-full bg-white/10 rounded" />
          <div className="h-32 w-full bg-white/5 rounded-2xl" />
        </div>
      </div>
    );
  }

  // 2. Safe empty / missing state (never broken URLs or fabricated counts)
  if (!note) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-24 font-outfit text-white">
        <div className="glass-card p-8 sm:p-12 text-center border border-white/15">
          <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-4 text-cyan-400">
            <Search className="w-7 h-7" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">
            Study Resource Not Found
          </h1>
          <p className="text-sm text-white/65 max-w-lg mx-auto mb-6 leading-relaxed">
            This study document may have been removed by its contributor or the link is incomplete. Browse our public study library and past papers archive to find active materials.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="/library"
              onClick={(e) => handleLinkClick(e, '/library')}
              className="px-5 py-2.5 rounded-full bg-[#00f0ff] hover:bg-cyan-300 text-black font-bold text-xs transition-all"
            >
              Browse Study Library
            </a>
            <a
              href="/past-papers"
              onClick={(e) => handleLinkClick(e, '/past-papers')}
              className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white font-semibold text-xs transition-all"
            >
              Explore Past Papers
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 3. Protected guard for restricted/private student items
  const isPubliclyIndexable = isNoteIndexable(note);
  const canViewRestricted = canManage || isAuthorizedForRestricted;

  if (!isPubliclyIndexable && !canViewRestricted) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-24 font-outfit text-white">
        <div className="glass-card p-8 sm:p-12 text-center border border-amber-400/25">
          <div className="w-14 h-14 rounded-2xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center mx-auto mb-4 text-amber-300">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">
            Restricted Study Material
          </h1>
          <p className="text-sm text-white/65 max-w-lg mx-auto mb-6 leading-relaxed">
            This document is restricted to authorized students within its enrolled academic cohort and is excluded from public access and search indexing.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="/library"
              onClick={(e) => handleLinkClick(e, '/library')}
              className="px-5 py-2.5 rounded-full bg-[#00f0ff] hover:bg-cyan-300 text-black font-bold text-xs transition-all"
            >
              Browse Public Library
            </a>
            <a
              href="/past-papers"
              onClick={(e) => handleLinkClick(e, '/past-papers')}
              className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white font-semibold text-xs transition-all"
            >
              Public Past Papers
            </a>
          </div>
        </div>
      </div>
    );
  }

  const subject = getNoteCourseCategory(note);
  const subjectHref = getSubjectPath(subject);
  const courseDisplay = getNoteCourseDisplay(note);
  const categoryLabel = getMaterialTypeLabel(note.materialType);
  const canonicalPath = getResourcePath(note);
  const isPastExam = note.materialType === 'past_exam';

  const formattedSize =
    note.fileSizeBytes > 1024 * 1024
      ? `${(note.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round((note.fileSizeBytes || 0) / 1024))} KB`;

  const handleCopyCanonicalUrl = () => {
    const shareUrl = `${getSiteBaseUrl().replace(/\/+$/, '')}${canonicalPath}`;
    navigator.clipboard?.writeText(shareUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  // Build descriptive, human-readable overview text combining real metadata
  const overviewSummary =
    note.description?.trim() ||
    `${note.title} is a peer-shared ${categoryLabel.toLowerCase()} resource for ${subject}${
      courseDisplay && courseDisplay.toLowerCase() !== subject.toLowerCase()
        ? ` (${courseDisplay})`
        : ''
    }${note.programName ? ` in ${note.programName}` : ''}, hosted on Xeusar for open academic reference.`;

  const extractedExcerpt = note.extractedText
    ? note.extractedText.replace(/\s+/g, ' ').trim().slice(0, 1400)
    : '';

  const structuredPages = Array.isArray(note.pages) ? note.pages.slice(0, 6) : [];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-24 font-outfit text-white space-y-6">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-white/55 font-jetbrains">
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          className="hover:text-[#00f0ff] transition-colors"
        >
          Home
        </a>
        <span aria-hidden="true" className="text-white/25">/</span>
        <a
          href="/library"
          onClick={(e) => handleLinkClick(e, '/library')}
          className="hover:text-[#00f0ff] transition-colors"
        >
          Study Library
        </a>
        <span aria-hidden="true" className="text-white/25">/</span>
        <a
          href={subjectHref}
          onClick={(e) => handleLinkClick(e, subjectHref)}
          className="hover:text-[#00f0ff] transition-colors"
        >
          {subject}
        </a>
        <span aria-hidden="true" className="text-white/25">/</span>
        <span className="text-white/85 truncate max-w-[260px] sm:max-w-md">{note.title}</span>
      </nav>

      {/* Main Resource Header Card */}
      <article className="glass-card neon-glow-card p-5 sm:p-8 border border-white/15 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={subjectHref}
              onClick={(e) => handleLinkClick(e, subjectHref)}
              className="px-3 py-1 rounded-full bg-[#00f0ff]/12 border border-[#00f0ff]/35 text-xs font-semibold text-[#00f0ff] hover:bg-[#00f0ff]/20 transition-colors"
            >
              {subject}
            </a>
            <a
              href={isPastExam ? '/past-papers' : '/library'}
              onClick={(e) => handleLinkClick(e, isPastExam ? '/past-papers' : '/library')}
              className="px-3 py-1 rounded-full bg-white/5 border border-white/15 text-xs font-medium text-white/80 hover:text-white hover:border-white/30 transition-colors"
            >
              {categoryLabel}
            </a>
            {courseDisplay && courseDisplay.toLowerCase() !== subject.toLowerCase() && (
              <span className="px-3 py-1 rounded-full bg-white/5 border border-white/15 text-xs font-jetbrains text-cyan-200">
                {courseDisplay}
              </span>
            )}
          </div>

          <a
            href="/library"
            onClick={(e) => handleLinkClick(e, '/library')}
            className="inline-flex items-center gap-1.5 text-xs text-white/60 hover:text-[#00f0ff] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Study Library</span>
          </a>
        </div>

        {/* Visible Descriptive Heading & Quick Summary */}
        <div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight mb-3">
            {note.title}
          </h1>
          <p className="text-sm sm:text-base text-white/75 leading-relaxed max-w-3xl">
            {overviewSummary}
          </p>
        </div>

        {/* Metadata Fact Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-jetbrains text-white/50 mb-1">
              <BookOpen className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>Subject / Topic</span>
            </div>
            <div className="text-xs sm:text-sm font-semibold text-white truncate">{subject}</div>
          </div>

          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-jetbrains text-white/50 mb-1">
              <GraduationCap className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>Program / Course</span>
            </div>
            <div className="text-xs sm:text-sm font-semibold text-white truncate">
              {note.programName || courseDisplay || 'General Academic'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-jetbrains text-white/50 mb-1">
              <Calendar className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>Year &amp; Pages</span>
            </div>
            <div className="text-xs sm:text-sm font-semibold text-white font-jetbrains">
              {note.academicYear} · {note.pageCount}p · {formattedSize}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-jetbrains text-white/50 mb-1">
              <User className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>Shared By</span>
            </div>
            <div className="text-xs sm:text-sm font-semibold text-white truncate">
              {note.uploaderName || 'Student Contributor'}
            </div>
          </div>
        </div>

        {/* Action Buttons Row */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => onPreviewPdf(note)}
            className="min-h-[42px] px-5 py-2.5 rounded-full bg-white text-black hover:bg-white/90 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer active:scale-95"
          >
            <Eye className="w-4 h-4" />
            <span>Open Interactive PDF Viewer</span>
          </button>

          <button
            type="button"
            onClick={() => onDownload(note)}
            className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#00f0ff] hover:bg-cyan-300 text-black font-bold text-xs flex items-center gap-2 shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all cursor-pointer active:scale-95"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF ({formattedSize})</span>
          </button>

          <button
            type="button"
            onClick={handleCopyCanonicalUrl}
            className="min-h-[42px] px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer"
          >
            {copiedUrl ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>Copy Page Link</span>
              </>
            )}
          </button>

          {canUpvote ? (
            <button
              type="button"
              onClick={() => onUpvote(note.id)}
              className={`min-h-[42px] px-4 py-2.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                note.hasUpvoted
                  ? 'bg-[#00f0ff]/15 border-[#00f0ff]/40 text-[#00f0ff]'
                  : 'bg-white/5 border-white/15 text-white/75 hover:text-white'
              }`}
            >
              <ThumbsUp className={`w-3.5 h-3.5 ${note.hasUpvoted ? 'fill-[#00f0ff]' : ''}`} />
              <span className="tabular-nums">{note.upvotesCount}</span>
            </button>
          ) : (
            <span className="min-h-[42px] px-4 py-2.5 rounded-full bg-white/5 border border-white/10 text-xs font-jetbrains text-white/55 flex items-center gap-1.5">
              <ThumbsUp className="w-3.5 h-3.5" />
              <span className="tabular-nums">{note.upvotesCount}</span>
            </span>
          )}
        </div>
      </article>

      {/* Descriptive Content & Indexable Study Outline */}
      <section className="glass-card p-5 sm:p-8 border border-white/12 space-y-5">
        <div className="flex items-center gap-2 text-xs font-jetbrains uppercase tracking-wider text-[#00f0ff]">
          <Layers className="w-4 h-4" />
          <h2 className="text-base sm:text-xl font-bold text-white tracking-tight normal-case font-outfit">
            Document Summary &amp; Topics Covered
          </h2>
        </div>

        <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
          Category: <strong className="text-white">{categoryLabel}</strong> · Subject:{' '}
          <strong className="text-white">{subject}</strong>
          {note.professor ? (
            <>
              {' '}
              · Instructor / Source: <strong className="text-white">{note.professor}</strong>
            </>
          ) : null}
          {note.fileName ? (
            <>
              {' '}
              · File: <span className="font-jetbrains text-white/80">{note.fileName}</span>
            </>
          ) : null}
        </p>

        {extractedExcerpt && (
          <div className="p-4 sm:p-5 rounded-2xl bg-black/50 border border-white/10 space-y-2">
            <h3 className="text-xs font-jetbrains uppercase tracking-wider text-cyan-300">
              Extracted Document Text Preview
            </h3>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed whitespace-pre-line">
              {extractedExcerpt}
              {note.extractedText && note.extractedText.length > 1400 ? '...' : ''}
            </p>
          </div>
        )}

        {structuredPages.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {structuredPages.map((pg, idx) => (
              <div
                key={`${pg.pageNumber}-${idx}`}
                className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-jetbrains text-cyan-300">
                  <span>Section {pg.pageNumber || idx + 1}</span>
                  <FileText className="w-3.5 h-3.5 opacity-70" />
                </div>
                <h3 className="text-sm font-bold text-white">{pg.sectionTitle || note.title}</h3>
                <p className="text-xs text-white/65 leading-relaxed">{pg.content}</p>
                {Array.isArray(pg.keyFormulasOrPoints) && pg.keyFormulasOrPoints.length > 0 && (
                  <ul className="pt-1 flex flex-wrap gap-1.5">
                    {pg.keyFormulasOrPoints.slice(0, 4).map((pt, pIdx) => (
                      <li
                        key={pIdx}
                        className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-white/75"
                      >
                        {pt}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        {Array.isArray(note.tags) && note.tags.length > 0 && (
          <div className="pt-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-white/50 font-jetbrains">
              <Tag className="w-3.5 h-3.5 text-[#00f0ff]" />
              Topics:
            </span>
            {note.tags.map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-white/80"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Related Internal Links for Discovery & Crawling */}
      <section className="glass-card p-5 sm:p-8 border border-white/12 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg sm:text-xl font-bold text-white">
            Related {subject} &amp; {categoryLabel}
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <a
              href={subjectHref}
              onClick={(e) => handleLinkClick(e, subjectHref)}
              className="text-[#00f0ff] hover:text-white inline-flex items-center gap-1 transition-colors"
            >
              <span>All {subject} Materials</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="/past-papers"
              onClick={(e) => handleLinkClick(e, '/past-papers')}
              className="text-white/70 hover:text-[#00f0ff] transition-colors"
            >
              Past Papers Archive
            </a>
          </div>
        </div>

        {relatedNotes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {relatedNotes.map((rel) => {
              const relPath = getResourcePath(rel);
              const relCategory = getNoteCourseCategory(rel);
              const relType = getMaterialTypeLabel(rel.materialType);
              return (
                <a
                  key={rel.id}
                  href={relPath}
                  onClick={(e) => handleLinkClick(e, relPath)}
                  className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-[#00f0ff]/45 hover:bg-white/[0.06] transition-all flex flex-col justify-between gap-2 group"
                >
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-jetbrains text-cyan-300 mb-1">
                      <span>{relCategory}</span>
                      <span className="text-white/25">·</span>
                      <span className="text-white/60">{relType}</span>
                    </div>
                    <h3 className="text-sm font-bold text-white group-hover:text-[#00f0ff] transition-colors line-clamp-2">
                      {rel.title}
                    </h3>
                  </div>
                  <p className="text-xs text-white/55 line-clamp-2">
                    {rel.description || `${relType} for ${getNoteCourseDisplay(rel) || relCategory}`}
                  </p>
                </a>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-white/55">
            Explore more study notes and past papers in the{' '}
            <a
              href="/library"
              onClick={(e) => handleLinkClick(e, '/library')}
              className="text-[#00f0ff] underline underline-offset-4"
            >
              public Study Library
            </a>
            .
          </p>
        )}
      </section>
    </div>
  );
};
