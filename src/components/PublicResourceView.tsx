import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Lock,
  Search,
  Share2,
  ThumbsUp
} from 'lucide-react';
import { StudyNote } from '../types/index.ts';
import { MATERIAL_TYPE_LABELS } from '../data/seedData.ts';
import { getNoteCourseCategory, getNoteCourseDisplay } from '../lib/resourceService.ts';
import {
  getPublicOrigin,
  getResourcePath,
  getSubjectPath,
  isNoteIndexable
} from '../lib/seoRoutes.ts';

interface PublicResourceViewProps {
  note: StudyNote | null;
  allNotes: StudyNote[];
  status: 'loading' | 'ready' | 'not-found' | 'restricted';
  canUpvote: boolean;
  onPreview: (note: StudyNote) => void;
  onDownload: (note: StudyNote) => void;
  onUpvote: (noteId: string) => void;
  onNavigatePath: (path: string) => void;
  onSignIn?: () => void;
}

export const PublicResourceView: React.FC<PublicResourceViewProps> = ({
  note,
  allNotes,
  status,
  canUpvote,
  onPreview,
  onDownload,
  onUpvote,
  onNavigatePath,
  onSignIn
}) => {
  const [copiedLink, setCopiedLink] = useState(false);

  const handleInternalLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    path: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigatePath(path);
  };

  const relatedNotes = useMemo(() => {
    if (!note) return [];
    const currentCategory = getNoteCourseCategory(note).toLowerCase();
    return allNotes
      .filter(candidate => candidate.id !== note.id && isNoteIndexable(candidate))
      .sort((a, b) => {
        const aSameSubj = getNoteCourseCategory(a).toLowerCase() === currentCategory ? 2 : 0;
        const bSameSubj = getNoteCourseCategory(b).toLowerCase() === currentCategory ? 2 : 0;
        const aSameType = a.materialType === note.materialType ? 1 : 0;
        const bSameType = b.materialType === note.materialType ? 1 : 0;
        const diff = bSameSubj + bSameType - (aSameSubj + aSameType);
        if (diff !== 0) return diff;
        return (b.downloadsCount || 0) - (a.downloadsCount || 0);
      })
      .slice(0, 4);
  }, [note, allNotes]);

  if (status === 'loading') {
    return (
      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 md:pl-24 md:pr-8 pt-6 pb-24 md:pb-12 font-outfit text-white">
        <div className="glass-card p-6 sm:p-8 animate-pulse space-y-4">
          <div className="h-4 w-48 bg-white/10 rounded" />
          <div className="h-8 w-3/4 bg-white/10 rounded" />
          <div className="h-20 w-full bg-white/5 rounded-xl" />
        </div>
      </main>
    );
  }

  if (status === 'restricted') {
    return (
      <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 md:pl-24 md:pr-8 pt-8 pb-24 md:pb-14 font-outfit text-white">
        <div className="glass-card p-6 sm:p-10 text-center max-w-xl mx-auto">
          <div className="w-14 h-14 rounded-full bg-amber-500/10 border border-amber-400/25 flex items-center justify-center mx-auto mb-4 text-amber-300">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white mb-2">
            Restricted Study Material
          </h1>
          <p className="text-xs sm:text-sm text-white/65 leading-relaxed mb-6">
            This resource is private or restricted to authorized members and is excluded from public indexing.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="/library"
              onClick={e => handleInternalLinkClick(e, '/library')}
              className="px-5 py-2.5 text-xs font-bold text-black bg-white hover:bg-white/90 rounded-full transition-colors inline-flex items-center gap-2"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Browse Public Library</span>
            </a>
            {onSignIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 text-xs font-semibold text-white/85 bg-white/10 hover:bg-white/20 rounded-full transition-colors cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  if (status === 'not-found' || !note) {
    return (
      <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 md:pl-24 md:pr-8 pt-8 pb-24 md:pb-14 font-outfit text-white">
        <div className="glass-card p-6 sm:p-10 text-center max-w-xl mx-auto">
          <div className="w-14 h-14 rounded-full bg-white/5 border border-white/15 flex items-center justify-center mx-auto mb-4 text-white/50">
            <Search className="w-6 h-6" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white mb-2">
            Study Material Not Found
          </h1>
          <p className="text-xs sm:text-sm text-white/65 leading-relaxed mb-6">
            The requested document could not be found or is no longer publicly available. Explore public past papers and study notes in the library instead.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="/library"
              onClick={e => handleInternalLinkClick(e, '/library')}
              className="px-5 py-2.5 text-xs font-bold text-black bg-white hover:bg-white/90 rounded-full transition-colors inline-flex items-center gap-2"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Study Library</span>
            </a>
            <a
              href="/past-papers"
              onClick={e => handleInternalLinkClick(e, '/past-papers')}
              className="px-5 py-2.5 text-xs font-semibold text-cyan-300 bg-white/5 hover:bg-white/10 border border-white/15 rounded-full transition-colors"
            >
              Past Papers Archive
            </a>
          </div>
        </div>
      </main>
    );
  }

  const subject = getNoteCourseCategory(note);
  const courseDisplay = getNoteCourseDisplay(note);
  const subjectPath = getSubjectPath(subject);
  const materialLabel = MATERIAL_TYPE_LABELS[note.materialType]?.label || 'Study Material';
  const canonicalUrl = `${getPublicOrigin()}${getResourcePath(note)}`;

  const formattedSize =
    note.fileSizeBytes > 1024 * 1024
      ? `${(note.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(note.fileSizeBytes / 1024))} KB`;

  const descriptiveSummary =
    note.description?.trim() ||
    `${note.title} is a shared ${materialLabel.toLowerCase()} resource for ${courseDisplay} (${subject}) covering ${note.pageCount} pages.`;

  const extractedSegments = (note.extractedText || '')
    .split(/\n{2,}/)
    .map(part => part.trim())
    .filter(Boolean)
    .slice(0, 8);

  const visiblePages = Array.isArray(note.pages) ? note.pages.slice(0, 12) : [];

  const handleCopyCanonical = () => {
    navigator.clipboard?.writeText(canonicalUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 md:pl-24 md:pr-8 pt-6 pb-24 md:pb-14 font-outfit text-white">
      {/* Breadcrumb Navigation */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-xs text-white/55 mb-4 font-jetbrains"
      >
        <a
          href="/library"
          onClick={e => handleInternalLinkClick(e, '/library')}
          className="inline-flex items-center gap-1 text-white/75 hover:text-cyan-300 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Study Library</span>
        </a>
        {note.materialType === 'past_exam' && (
          <>
            <ChevronRight className="w-3.5 h-3.5 text-white/25" />
            <a
              href="/past-papers"
              onClick={e => handleInternalLinkClick(e, '/past-papers')}
              className="hover:text-cyan-300 transition-colors"
            >
              Past Papers
            </a>
          </>
        )}
        <ChevronRight className="w-3.5 h-3.5 text-white/25" />
        <a
          href={subjectPath}
          onClick={e => handleInternalLinkClick(e, subjectPath)}
          className="text-cyan-300 hover:text-cyan-200 transition-colors"
        >
          {subject}
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-white/25" />
        <span className="text-white/80 truncate max-w-[260px] sm:max-w-md">{note.title}</span>
      </nav>

      {/* Primary Resource Header Card */}
      <article className="glass-card p-5 sm:p-8 mb-6 shadow-2xl">
        <div className="flex flex-wrap items-center gap-2 text-xs font-jetbrains text-cyan-300 mb-3">
          <a
            href={subjectPath}
            onClick={e => handleInternalLinkClick(e, subjectPath)}
            className="font-bold hover:underline"
          >
            {subject}
          </a>
          {courseDisplay && courseDisplay.toLowerCase() !== subject.toLowerCase() && (
            <>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="text-white/80">{courseDisplay}</span>
            </>
          )}
          <span aria-hidden="true" className="text-white/25">·</span>
          <a
            href={note.materialType === 'past_exam' ? '/past-papers' : '/library'}
            onClick={e =>
              handleInternalLinkClick(
                e,
                note.materialType === 'past_exam' ? '/past-papers' : '/library'
              )
            }
            className="text-white/75 hover:text-white transition-colors"
          >
            {materialLabel}
          </a>
          {note.programName && (
            <>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="text-white/65">{note.programName}</span>
            </>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-snug mb-3">
          {note.title}
        </h1>

        <p className="text-sm text-white/75 leading-relaxed mb-5 max-w-3xl">
          {descriptiveSummary}
        </p>

        {/* Academic Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-4 border-y border-white/10 text-xs mb-6 font-jetbrains">
          <div>
            <div className="text-white/45 mb-0.5">Document File</div>
            <div className="text-white/85 truncate" title={note.fileName}>
              {note.fileName || 'Study Document PDF'}
            </div>
          </div>
          <div>
            <div className="text-white/45 mb-0.5">Format &amp; Length</div>
            <div className="text-white/85 tabular-nums">
              {note.pageCount} pages · {formattedSize}
            </div>
          </div>
          <div>
            <div className="text-white/45 mb-0.5">Course / Year</div>
            <div className="text-white/85 truncate">
              {courseDisplay} · {note.academicYear}
            </div>
          </div>
          <div>
            <div className="text-white/45 mb-0.5">Shared By</div>
            <div className="text-white/85 truncate">
              {note.uploaderName || 'Student Contributor'}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onPreview(note)}
            className="min-h-[42px] px-5 py-2.5 rounded-full bg-white text-black hover:bg-white/90 text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer active:scale-95"
          >
            <Eye className="w-4 h-4" />
            <span>Open PDF Viewer</span>
          </button>

          <button
            type="button"
            onClick={() => onDownload(note)}
            className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#00f0ff] hover:bg-[#00f0ff]/90 text-black text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer active:scale-95"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF ({formattedSize})</span>
          </button>

          <button
            type="button"
            onClick={handleCopyCanonical}
            className="min-h-[42px] px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white/85 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>Copy Page Link</span>
              </>
            )}
          </button>

          {canUpvote ? (
            <button
              type="button"
              onClick={() => onUpvote(note.id)}
              className={`min-h-[42px] px-4 py-2.5 rounded-full border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                note.hasUpvoted
                  ? 'border-cyan-400 bg-cyan-400/15 text-cyan-300'
                  : 'border-white/15 bg-white/5 text-white/75 hover:text-white'
              }`}
            >
              <ThumbsUp className={`w-3.5 h-3.5 ${note.hasUpvoted ? 'fill-cyan-400 text-cyan-400' : ''}`} />
              <span className="tabular-nums">{note.upvotesCount}</span>
            </button>
          ) : (
            <span className="min-h-[42px] px-4 py-2.5 rounded-full border border-white/10 bg-white/5 text-white/55 text-xs inline-flex items-center gap-2 tabular-nums">
              <ThumbsUp className="w-3.5 h-3.5" />
              <span>{note.upvotesCount}</span>
            </span>
          )}
        </div>
      </article>

      {/* Crawl-friendly Structured Study Text & Sections */}
      <section className="glass-card p-5 sm:p-8 mb-6 space-y-6">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white mb-2 flex items-center gap-2">
            <FileText className="w-4 h-4 text-cyan-400" />
            <span>Resource Summary &amp; Topics Covered</span>
          </h2>
          <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
            This {materialLabel.toLowerCase()} resource in {subject} ({courseDisplay}) includes {note.pageCount}{' '}
            pages prepared for {note.semester || 'academic coursework'} ({note.academicYear}). Instructors and study topics:{' '}
            {[note.professor, ...(note.tags || [])].filter(Boolean).join(', ') || subject}.
          </p>
        </div>

        {extractedSegments.length > 0 && (
          <div className="pt-4 border-t border-white/10 space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-white">
              Extracted Document Excerpts
            </h2>
            <div className="space-y-2.5 text-xs sm:text-sm text-white/70 leading-relaxed">
              {extractedSegments.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </div>
        )}

        {visiblePages.length > 0 && (
          <div className="pt-4 border-t border-white/10 space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-white">
              Section Guide &amp; Key Study Points
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {visiblePages.map(page => (
                <div
                  key={page.pageNumber}
                  className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2"
                >
                  <div className="text-[11px] font-jetbrains text-cyan-300">
                    Page {page.pageNumber}
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    {page.sectionTitle || note.title}
                  </h3>
                  {page.content && (
                    <p className="text-xs text-white/65 leading-relaxed line-clamp-4">
                      {page.content}
                    </p>
                  )}
                  {Array.isArray(page.keyFormulasOrPoints) && page.keyFormulasOrPoints.length > 0 && (
                    <ul className="list-disc list-inside text-[11px] text-white/55 space-y-0.5">
                      {page.keyFormulasOrPoints.slice(0, 4).map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Related Public Resources Internal Links */}
      <section className="glass-card p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-bold text-white">
            More Public {subject} &amp; Exam Materials
          </h2>
          <div className="flex items-center gap-3 text-xs font-jetbrains">
            <a
              href={subjectPath}
              onClick={e => handleInternalLinkClick(e, subjectPath)}
              className="text-cyan-300 hover:text-cyan-200 hover:underline"
            >
              All {subject} Notes
            </a>
            <span className="text-white/25" aria-hidden="true">·</span>
            <a
              href="/past-papers"
              onClick={e => handleInternalLinkClick(e, '/past-papers')}
              className="text-white/75 hover:text-white hover:underline"
            >
              Past Papers Archive
            </a>
          </div>
        </div>

        {relatedNotes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {relatedNotes.map(rel => {
              const relPath = getResourcePath(rel);
              const relSubj = getNoteCourseCategory(rel);
              const relType = MATERIAL_TYPE_LABELS[rel.materialType]?.label || 'Study Material';
              return (
                <a
                  key={rel.id}
                  href={relPath}
                  onClick={e => handleInternalLinkClick(e, relPath)}
                  className="p-4 rounded-xl bg-white/[0.03] border border-white/10 hover:border-cyan-400/40 hover:bg-white/[0.05] transition-all block"
                >
                  <div className="text-[11px] font-jetbrains text-cyan-300 mb-1">
                    {relSubj} · {relType}
                  </div>
                  <h3 className="text-sm font-bold text-white mb-1 line-clamp-1">
                    {rel.title}
                  </h3>
                  <p className="text-xs text-white/60 line-clamp-2">
                    {rel.description || `${getNoteCourseDisplay(rel)} (${rel.pageCount} pages)`}
                  </p>
                </a>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-white/60">
            Browse all shared documents and past papers inside the{' '}
            <a
              href="/library"
              onClick={e => handleInternalLinkClick(e, '/library')}
              className="text-cyan-300 underline"
            >
              Xeusar Study Library
            </a>
            .
          </p>
        )}
      </section>
    </main>
  );
};
