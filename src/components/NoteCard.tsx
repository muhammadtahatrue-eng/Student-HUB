import React from 'react';
import { FileText, Download, ThumbsUp, Eye, Trash2, Edit3, ExternalLink } from 'lucide-react';
import { StudyNote } from '../types/index.ts';
import { MATERIAL_TYPE_LABELS } from '../data/seedData.ts';
import { getNoteCourseCategory, getNoteCourseDisplay } from '../lib/resourceService.ts';
import { getResourcePath, getSubjectPath, isNoteIndexable } from '../lib/seoRoutes.ts';

interface NoteCardProps {
  note: StudyNote;
  onPreview: (note: StudyNote) => void;
  onOpenResource?: (note: StudyNote) => void;
  onNavigatePath?: (path: string) => void;
  onDownload: (note: StudyNote) => void;
  onUpvote: (noteId: string) => void;
  onEdit?: (note: StudyNote) => void;
  onDelete?: (note: StudyNote) => void;
  canManage?: boolean;
  canUpvote?: boolean;
}

export const NoteCard: React.FC<NoteCardProps> = ({
  note,
  onPreview,
  onOpenResource,
  onNavigatePath,
  onDownload,
  onUpvote,
  onEdit,
  onDelete,
  canManage = false,
  canUpvote = true
}) => {
  // Format bytes into readable MB/KB
  const formattedSize =
    note.fileSizeBytes > 1024 * 1024
      ? `${(note.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(note.fileSizeBytes / 1024))} KB`;

  const typeInfo = MATERIAL_TYPE_LABELS[note.materialType] || { label: 'Study Note', short: 'Note' };
  const courseCategory = getNoteCourseCategory(note);
  const courseDisplay = getNoteCourseDisplay(note);
  const resourcePath = getResourcePath(note);
  const subjectPath = getSubjectPath(courseCategory);
  const materialPath = note.materialType === 'past_exam' ? '/past-papers' : '/library';
  const indexable = isNoteIndexable(note);

  const handleSpaAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    targetPath: string,
    fallback?: () => void
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (fallback) {
      fallback();
    } else if (onNavigatePath) {
      onNavigatePath(targetPath);
    }
  };

  return (
    <article className="glass-card neon-glow-card p-5 flex flex-col justify-between font-outfit text-white group min-w-0">
      <div className="min-w-0">
        {/* Glowing Pill Badges for Subject & Material Type */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center flex-wrap gap-1.5 min-w-0">
            <a
              href={subjectPath}
              onClick={(e) => handleSpaAnchorClick(e, subjectPath)}
              className="px-2.5 py-0.5 rounded-full bg-[#00f0ff]/12 border border-[#00f0ff]/35 hover:border-[#00f0ff]/70 text-[11px] font-semibold text-[#00f0ff] tracking-wide break-words transition-colors"
            >
              {courseCategory}
            </a>
            <a
              href={materialPath}
              onClick={(e) => handleSpaAnchorClick(e, materialPath)}
              className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/15 hover:border-white/35 text-[11px] font-medium text-white/75 transition-colors"
            >
              {typeInfo.label}
            </a>
          </div>

          {canManage && (onEdit || onDelete) && (
            <div className="flex items-center gap-1 shrink-0">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(note)}
                  className="p-2 -mr-1 text-white/45 hover:text-[#00f0ff] transition-colors cursor-pointer rounded-full hover:bg-white/10"
                  title="Edit resource metadata"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(note)}
                  className="p-2 -mr-1 text-white/45 hover:text-rose-400 transition-colors cursor-pointer rounded-full hover:bg-rose-500/10"
                  title="Delete shared resource"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Course & Program Line */}
        {(courseDisplay || note.programName || note.semesterNumber) && (
          <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-white/55 mb-1.5 font-jetbrains">
            {courseDisplay && courseDisplay.toLowerCase() !== courseCategory.toLowerCase() && (
              <span className="truncate max-w-full text-cyan-200/80">{courseDisplay}</span>
            )}
            {note.programName && (
              <>
                {courseDisplay && courseDisplay.toLowerCase() !== courseCategory.toLowerCase() && (
                  <span aria-hidden="true" className="text-white/25">·</span>
                )}
                <span className="truncate max-w-full">{note.programName}</span>
              </>
            )}
            {note.semesterNumber && (
              <>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span>Sem {note.semesterNumber}</span>
              </>
            )}
          </div>
        )}

        {/* Note Title */}
        <h3 className="text-base sm:text-lg font-bold text-white leading-snug mb-2 break-words">
          <a
            href={resourcePath}
            onClick={(e) =>
              handleSpaAnchorClick(e, resourcePath, () =>
                onOpenResource ? onOpenResource(note) : onPreview(note)
              )
            }
            className="hover:text-[#00f0ff] cursor-pointer line-clamp-2 transition-colors"
          >
            {note.title}
          </a>
        </h3>

        {/* Note Description */}
        <p className="text-xs text-white/55 leading-relaxed line-clamp-3 mb-4">
          {note.description}
        </p>

        {/* Academic Details Metadata */}
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-white/50 mb-4 pb-3 border-t border-white/10 pt-3">
          <span className="truncate max-w-[160px] sm:max-w-none">{note.professor}</span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span className="tabular-nums font-mono text-white/65">{note.academicYear}</span>
          {note.uploaderName && (
            <>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span className="truncate max-w-[150px] sm:max-w-none">By {note.uploaderName}</span>
            </>
          )}
        </div>
      </div>

      <div>
        {/* Document Stats */}
        <div className="flex items-center justify-between text-xs text-white/55 mb-3.5 font-jetbrains">
          <div className="flex items-center gap-3 tabular-nums">
            <span className="flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-[#00f0ff]/75" />
              {note.pageCount}p
            </span>
            <span>{formattedSize}</span>
          </div>

          <div className="flex items-center gap-3 tabular-nums">
            <span className="flex items-center gap-1" title="Total downloads">
              <Download className="w-3.5 h-3.5 text-emerald-400/80" />
              {note.downloadsCount}
            </span>
            {canUpvote ? (
              <button
                type="button"
                onClick={() => onUpvote(note.id)}
                className={`flex items-center gap-1 py-1 px-2 -mr-1.5 rounded-full transition-all cursor-pointer ${
                  note.hasUpvoted
                    ? 'bg-[#00f0ff]/15 text-[#00f0ff] font-semibold border border-[#00f0ff]/30'
                    : 'text-white/60 hover:text-white hover:bg-white/10'
                }`}
                title="Helpful study resource"
              >
                <ThumbsUp className={`w-3.5 h-3.5 ${note.hasUpvoted ? 'fill-[#00f0ff] text-[#00f0ff]' : ''}`} />
                {note.upvotesCount}
              </button>
            ) : (
              <span
                className="flex items-center gap-1 text-white/45"
                title="Sign in to upvote materials"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                {note.upvotesCount}
              </span>
            )}
          </div>
        </div>

        {/* Primary Action Row */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onPreview(note)}
            className="flex-1 min-h-[40px] sm:min-h-[38px] flex items-center justify-center gap-1.5 py-2 px-3.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/15 hover:border-[#00f0ff]/40 rounded-full transition-all cursor-pointer active:scale-95"
          >
            <Eye className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span>Preview PDF</span>
          </button>
          {indexable && (
            <a
              href={resourcePath}
              onClick={(e) =>
                handleSpaAnchorClick(e, resourcePath, () =>
                  onOpenResource ? onOpenResource(note) : onPreview(note)
                )
              }
              title={`Open ${note.title} page`}
              aria-label={`Open full resource page for ${note.title}`}
              className="min-h-[40px] sm:min-h-[38px] min-w-[38px] flex items-center justify-center p-2 text-white/70 hover:text-[#00f0ff] bg-white/5 hover:bg-white/10 border border-white/15 hover:border-[#00f0ff]/40 rounded-full transition-all"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={() => onDownload(note)}
            className="min-h-[40px] sm:min-h-[38px] flex items-center justify-center gap-1.5 py-2 px-4 text-xs font-bold text-black bg-[#00f0ff] hover:bg-cyan-300 rounded-full shadow-[0_0_18px_rgba(0,240,255,0.3)] hover:shadow-[0_0_24px_rgba(0,240,255,0.5)] transition-all cursor-pointer active:scale-95"
            title="Download PDF"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
        </div>
      </div>
    </article>
  );
};
