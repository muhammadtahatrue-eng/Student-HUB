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
import { getSubjectDotColor } from '../lib/subjectColors.ts';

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
      <main className="relative z-10 flex-1 max-w-[1160px] w-full mx-auto px-6 md:pl-24 pt-6 pb-24 md:pb-12 font-outfit text-[#EEF3FA]">
        <div className="rounded-[14px] bg-[#101826] border border-white/[0.08] p-6 sm:p-8 space-y-4">
          <div className="h-4 w-48 bg-[#162033] rounded" />
          <div className="h-8 w-3/4 bg-[#162033] rounded" />
          <div className="h-20 w-full bg-[#162033] rounded-[10px]" />
        </div>
      </main>
    );
  }

  if (status === 'restricted') {
    return (
      <main className="relative z-10 flex-1 max-w-[1160px] w-full mx-auto px-6 md:pl-24 pt-8 pb-24 md:pb-14 font-outfit text-[#EEF3FA]">
        <div className="rounded-[14px] bg-[#101826] border border-white/[0.08] p-6 sm:p-10 text-center max-w-xl mx-auto">
          <div className="w-12 h-12 rounded-[10px] bg-[#162033] border border-white/[0.08] flex items-center justify-center mx-auto mb-4 text-[#8C9BB3]">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#EEF3FA] mb-2">
            Restricted study material
          </h1>
          <p className="text-[15px] text-[#8C9BB3] leading-relaxed mb-6">
            This resource is private or restricted to authorized members and is excluded from public indexing.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="/library"
              onClick={e => handleInternalLinkClick(e, '/library')}
              className="min-h-[44px] px-5 text-[14px] font-semibold text-[#04222A] bg-[#38E1F2] hover:opacity-90 rounded-[10px] transition-opacity inline-flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>Browse public library</span>
            </a>
            {onSignIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[44px] px-5 text-[14px] font-medium text-[#EEF3FA] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] rounded-[10px] transition-colors cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  if (status === 'not-found' || !note) {
    return (
      <main className="relative z-10 flex-1 max-w-[1160px] w-full mx-auto px-6 md:pl-24 pt-8 pb-24 md:pb-14 font-outfit text-[#EEF3FA]">
        <div className="rounded-[14px] bg-[#101826] border border-white/[0.08] p-6 sm:p-10 text-center max-w-xl mx-auto">
          <div className="w-12 h-12 rounded-[10px] bg-[#162033] border border-white/[0.08] flex items-center justify-center mx-auto mb-4 text-[#8C9BB3]">
            <Search className="w-5 h-5" />
          </div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#EEF3FA] mb-2">
            Study material not found
          </h1>
          <p className="text-[15px] text-[#8C9BB3] leading-relaxed mb-6">
            The requested document could not be found or is no longer publicly available. Explore public past papers and study notes in the library instead.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="/library"
              onClick={e => handleInternalLinkClick(e, '/library')}
              className="min-h-[44px] px-5 text-[14px] font-semibold text-[#04222A] bg-[#38E1F2] hover:opacity-90 rounded-[10px] transition-opacity inline-flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>Study Library</span>
            </a>
            <a
              href="/past-papers"
              onClick={e => handleInternalLinkClick(e, '/past-papers')}
              className="min-h-[44px] px-5 text-[14px] font-medium text-[#EEF3FA] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] rounded-[10px] transition-colors inline-flex items-center"
            >
              Past papers archive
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
    <main className="relative z-10 flex-1 max-w-[1160px] w-full mx-auto px-6 md:pl-24 pt-6 pb-24 md:pb-14 font-outfit text-[#EEF3FA]">
      {/* Breadcrumb Navigation */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-[14px] text-[#8C9BB3] mb-5"
      >
        <a
          href="/library"
          onClick={e => handleInternalLinkClick(e, '/library')}
          className="inline-flex items-center gap-1.5 text-[#8C9BB3] hover:text-[#EEF3FA] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Study Library</span>
        </a>
        {note.materialType === 'past_exam' && (
          <>
            <ChevronRight className="w-3.5 h-3.5 text-white/25" />
            <a
              href="/past-papers"
              onClick={e => handleInternalLinkClick(e, '/past-papers')}
              className="hover:text-[#EEF3FA] transition-colors"
            >
              Past papers
            </a>
          </>
        )}
        <ChevronRight className="w-3.5 h-3.5 text-white/25" />
        <a
          href={subjectPath}
          onClick={e => handleInternalLinkClick(e, subjectPath)}
          className="text-[#EEF3FA] hover:text-[#38E1F2] transition-colors inline-flex items-center gap-1.5"
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: getSubjectDotColor(subject) }}
            aria-hidden="true"
          />
          <span>{subject}</span>
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-white/25" />
        <span className="text-[#EEF3FA] truncate max-w-[260px] sm:max-w-md">{note.title}</span>
      </nav>

      {/* Primary Resource Header Card */}
      <article className="rounded-[14px] bg-[#101826] border border-white/[0.08] p-6 sm:p-8 mb-6">
        <div className="flex flex-wrap items-center gap-2 text-[14px] text-[#8C9BB3] mb-3">
          <a
            href={subjectPath}
            onClick={e => handleInternalLinkClick(e, subjectPath)}
            className="font-medium text-[#EEF3FA] hover:underline inline-flex items-center gap-2"
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: getSubjectDotColor(subject) }}
              aria-hidden="true"
            />
            <span>{subject}</span>
          </a>
          {courseDisplay && courseDisplay.toLowerCase() !== subject.toLowerCase() && (
            <>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="text-[#EEF3FA]">{courseDisplay}</span>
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
            className="text-[#8C9BB3] hover:text-[#EEF3FA] transition-colors"
          >
            {materialLabel}
          </a>
          {note.programName && (
            <>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="text-[#8C9BB3]">{note.programName}</span>
            </>
          )}
        </div>

        <h1 className="text-[24px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#EEF3FA] leading-snug mb-3">
          {note.title}
        </h1>

        <p className="text-[15px] text-[#8C9BB3] leading-relaxed mb-6 max-w-3xl">
          {descriptiveSummary}
        </p>

        {/* Academic Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-white/[0.08] text-[14px] mb-6">
          <div>
            <div className="text-[#8C9BB3] mb-0.5">Document file</div>
            <div className="text-[#EEF3FA] truncate" title={note.fileName}>
              {note.fileName || 'Study Document PDF'}
            </div>
          </div>
          <div>
            <div className="text-[#8C9BB3] mb-0.5">Format &amp; length</div>
            <div className="text-[#EEF3FA] num text-[13px]">
              {note.pageCount} pages · {formattedSize}
            </div>
          </div>
          <div>
            <div className="text-[#8C9BB3] mb-0.5">Course &amp; year</div>
            <div className="text-[#EEF3FA] truncate">
              {courseDisplay} · <span className="num text-[13px]">{note.academicYear}</span>
            </div>
          </div>
          <div>
            <div className="text-[#8C9BB3] mb-0.5">Shared by</div>
            <div className="text-[#EEF3FA] truncate">
              {note.uploaderName || 'Student contributor'}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onPreview(note)}
            className="min-h-[44px] px-5 rounded-[10px] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-[#EEF3FA] text-[14px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Preview</span>
          </button>

          <button
            type="button"
            onClick={() => onDownload(note)}
            className="min-h-[44px] px-5 rounded-[10px] bg-[#38E1F2] hover:opacity-90 text-[#04222A] text-[14px] font-semibold inline-flex items-center gap-2 transition-opacity cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              Download PDF (<span className="num">{formattedSize}</span>)
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopyCanonical}
            className="min-h-[44px] px-4 rounded-[10px] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] text-[#EEF3FA] text-[14px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-4 h-4 text-[#38E1F2]" />
                <span>Link copied</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 text-[#8C9BB3]" />
                <span>Copy link</span>
              </>
            )}
          </button>

          {canUpvote ? (
            <button
              type="button"
              onClick={() => onUpvote(note.id)}
              className={`min-h-[44px] px-4 rounded-[10px] border text-[14px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                note.hasUpvoted
                  ? 'border-[#38E1F2] bg-[#162033] text-[#EEF3FA]'
                  : 'border-white/[0.08] bg-[#162033] text-[#8C9BB3] hover:text-[#EEF3FA]'
              }`}
            >
              <ThumbsUp className={`w-4 h-4 ${note.hasUpvoted ? 'fill-[#38E1F2] text-[#38E1F2]' : ''}`} />
              <span className="num text-[13px]">{note.upvotesCount}</span>
            </button>
          ) : (
            <span className="min-h-[44px] px-4 rounded-[10px] border border-white/[0.08] bg-[#162033] text-[#8C9BB3] text-[14px] inline-flex items-center gap-2">
              <ThumbsUp className="w-4 h-4" />
              <span className="num text-[13px]">{note.upvotesCount}</span>
            </span>
          )}
        </div>
      </article>

      {/* Crawl-friendly Structured Study Text & Sections */}
      <section className="rounded-[14px] bg-[#101826] border border-white/[0.08] p-6 sm:p-8 mb-6 space-y-6">
        <div>
          <h2 className="text-[20px] font-semibold text-[#EEF3FA] mb-2 flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#38E1F2]" />
            <span>Resource summary &amp; topics covered</span>
          </h2>
          <p className="text-[15px] text-[#8C9BB3] leading-relaxed">
            This {materialLabel.toLowerCase()} resource in {subject} ({courseDisplay}) includes{' '}
            <span className="num">{note.pageCount}</span> pages prepared for{' '}
            {note.semester || 'academic coursework'} (<span className="num">{note.academicYear}</span>). Instructors and study topics:{' '}
            {[note.professor, ...(note.tags || [])].filter(Boolean).join(', ') || subject}.
          </p>
        </div>

        {extractedSegments.length > 0 && (
          <div className="pt-5 border-t border-white/[0.08] space-y-3">
            <h2 className="text-[18px] font-semibold text-[#EEF3FA]">
              Extracted document excerpts
            </h2>
            <div className="space-y-2.5 text-[15px] text-[#8C9BB3] leading-relaxed">
              {extractedSegments.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </div>
        )}

        {visiblePages.length > 0 && (
          <div className="pt-5 border-t border-white/[0.08] space-y-3">
            <h2 className="text-[18px] font-semibold text-[#EEF3FA]">
              Section guide &amp; key study points
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visiblePages.map(page => (
                <div
                  key={page.pageNumber}
                  className="p-4 rounded-[14px] bg-[#162033] border border-white/[0.08] space-y-2"
                >
                  <div className="text-[13px] num text-[#8C9BB3]">
                    Page {page.pageNumber}
                  </div>
                  <h3 className="text-[16px] font-semibold text-[#EEF3FA]">
                    {page.sectionTitle || note.title}
                  </h3>
                  {page.content && (
                    <p className="text-[14px] text-[#8C9BB3] leading-relaxed line-clamp-4">
                      {page.content}
                    </p>
                  )}
                  {Array.isArray(page.keyFormulasOrPoints) && page.keyFormulasOrPoints.length > 0 && (
                    <ul className="list-disc list-inside text-[14px] text-[#8C9BB3] space-y-1">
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
      <section className="rounded-[14px] bg-[#101826] border border-white/[0.08] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="text-[20px] font-semibold text-[#EEF3FA]">
            More public {subject} materials
          </h2>
          <div className="flex items-center gap-3 text-[14px]">
            <a
              href={subjectPath}
              onClick={e => handleInternalLinkClick(e, subjectPath)}
              className="text-[#EEF3FA] hover:text-[#38E1F2] hover:underline"
            >
              All {subject} notes
            </a>
            <span className="text-white/25" aria-hidden="true">·</span>
            <a
              href="/past-papers"
              onClick={e => handleInternalLinkClick(e, '/past-papers')}
              className="text-[#8C9BB3] hover:text-[#EEF3FA] hover:underline"
            >
              Past papers archive
            </a>
          </div>
        </div>

        {relatedNotes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {relatedNotes.map(rel => {
              const relPath = getResourcePath(rel);
              const relSubj = getNoteCourseCategory(rel);
              const relType = MATERIAL_TYPE_LABELS[rel.materialType]?.label || 'Study Material';
              return (
                <a
                  key={rel.id}
                  href={relPath}
                  onClick={e => handleInternalLinkClick(e, relPath)}
                  className="p-5 rounded-[14px] bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] transition-colors block"
                >
                  <div className="flex items-center justify-between gap-2 text-[14px] text-[#8C9BB3] mb-2">
                    <span className="inline-flex items-center gap-2 text-[#EEF3FA]">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: getSubjectDotColor(relSubj) }}
                        aria-hidden="true"
                      />
                      <span>{relSubj}</span>
                    </span>
                    <span>{relType}</span>
                  </div>
                  <h3 className="text-[18px] font-semibold text-[#EEF3FA] mb-1 line-clamp-1">
                    {rel.title}
                  </h3>
                  <p className="text-[14px] text-[#8C9BB3] line-clamp-2">
                    {rel.description || `${getNoteCourseDisplay(rel)} (${rel.pageCount} pages)`}
                  </p>
                </a>
              );
            })}
          </div>
        ) : (
          <p className="text-[15px] text-[#8C9BB3]">
            Browse all shared documents and past papers inside the{' '}
            <a
              href="/library"
              onClick={e => handleInternalLinkClick(e, '/library')}
              className="text-[#EEF3FA] hover:text-[#38E1F2] underline"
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
