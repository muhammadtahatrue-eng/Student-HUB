import React from 'react';
import { FileText, Download, ThumbsUp, Eye, Trash2, Edit3 } from 'lucide-react';
import { StudyNote } from '../types/index.ts';
import { MATERIAL_TYPE_LABELS } from '../data/seedData.ts';
import { getNoteCourseCategory, getNoteCourseDisplay } from '../lib/resourceService.ts';
import { getResourcePath, getSubjectPath } from '../lib/seoRoutes.ts';

interface NoteCardProps {
  note: StudyNote;
  onPreview: (note: StudyNote) => void;
  onDownload: (note: StudyNote) => void;
  onUpvote: (noteId: string) => void;
  onOpenResource?: (note: StudyNote) => void;
  onNavigatePath?: (path: string) => void;
  onEdit?: (note: StudyNote) => void;
  onDelete?: (note: StudyNote) => void;
  canManage?: boolean;
  canUpvote?: boolean;
}

export const NoteCard: React.FC<NoteCardProps> = ({
  note,
  onPreview,
  onDownload,
  onUpvote,
  onOpenResource,
  onNavigatePath,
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

  const handleLinkNav = (
    e: React.MouseEvent<HTMLAnchorElement>,
    fallbackAction: () => void
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    fallbackAction();
  };

  return (
    <article className="glass-card p-4 sm:p-6 flex flex-col justify-between font-outfit text-white group min-w-0">
      <div className="min-w-0">
        {/* Unboxed Metadata Line with typographic separators (Zero-Pill Discipline) */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center flex-wrap gap-1.5 text-xs text-white/50 font-jetbrains min-w-0">
            <a
              href={subjectPath}
              onClick={e =>
                handleLinkNav(e, () =>
                  onNavigatePath ? onNavigatePath(subjectPath) : onPreview(note)
                )
              }
              className="font-bold text-white hover:text-cyan-300 tracking-wide break-words transition-colors"
            >
              {courseCategory}
            </a>
            {courseDisplay && courseDisplay.toLowerCase() !== courseCategory.toLowerCase() && (
              <>
                <span aria-hidden="true" className="text-white/20">·</span>
                <span className="break-words">{courseDisplay}</span>
              </>
            )}
            <span aria-hidden="true" className="text-white/20">·</span>
            {note.materialType === 'past_exam' ? (
              <a
                href="/past-papers"
                onClick={e =>
                  handleLinkNav(e, () =>
                    onNavigatePath ? onNavigatePath('/past-papers') : onPreview(note)
                  )
                }
                className="text-white/60 hover:text-white transition-colors"
              >
                {typeInfo.label}
              </a>
            ) : (
              <span className="text-white/60">{typeInfo.label}</span>
            )}
          </div>

          {canManage && (onEdit || onDelete) && (
            <div className="flex items-center gap-1 shrink-0">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(note)}
                  className="p-2 -mr-1 text-white/45 hover:text-cyan-400 transition-colors cursor-pointer rounded-lg"
                  title="Edit resource metadata"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(note)}
                  className="p-2 -mr-1 text-white/45 hover:text-red-400 transition-colors cursor-pointer rounded-lg"
                  title="Delete shared resource"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Shared Program & Semester Association Line */}
        {(note.programName || note.semesterNumber) && (
          <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-cyan-300/80 mb-1.5 font-jetbrains">
            {note.programName && <span className="truncate max-w-full">{note.programName}</span>}
            {note.programName && note.semesterNumber && (
              <span aria-hidden="true" className="text-white/20">·</span>
            )}
            {note.semesterNumber && <span>Semester {note.semesterNumber}</span>}
          </div>
        )}

        {/* Note Title */}
        <h3 className="text-base sm:text-lg font-bold text-white leading-snug mb-2 hover:text-white/80 cursor-pointer line-clamp-2 transition-colors break-words">
          <a
            href={resourcePath}
            onClick={e =>
              handleLinkNav(e, () =>
                onOpenResource ? onOpenResource(note) : onPreview(note)
              )
            }
            className="text-inherit"
          >
            {note.title}
          </a>
        </h3>

        {/* Note Description */}
        <p className="text-xs text-white/60 leading-relaxed line-clamp-3 mb-4">
          {note.description}
        </p>

        {/* Academic Details Metadata: Clean unboxed text */}
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-white/45 mb-4 pb-3 border-t border-white/10 pt-3">
          <span className="truncate max-w-[160px] sm:max-w-none">{note.professor}</span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span className="tabular-nums font-mono">{note.academicYear}</span>
          {note.uploaderName && (
            <>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span className="truncate max-w-[150px] sm:max-w-none">By {note.uploaderName}</span>
            </>
          )}
        </div>
      </div>

      <div>
        {/* Document Stats: Tabular figures & Clean layout */}
        <div className="flex items-center justify-between text-xs text-white/55 mb-3.5 font-jetbrains">
          <div className="flex items-center gap-3 tabular-nums">
            <span className="flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-white/40" />
              {note.pageCount}p
            </span>
            <span>{formattedSize}</span>
          </div>

          <div className="flex items-center gap-3 tabular-nums">
            <span className="flex items-center gap-1" title="Total downloads">
              <Download className="w-3.5 h-3.5 text-white/40" />
              {note.downloadsCount}
            </span>
            {canUpvote ? (
              <button
                type="button"
                onClick={() => onUpvote(note.id)}
                className={`flex items-center gap-1 py-1 px-1.5 -mr-1.5 rounded-lg transition-colors cursor-pointer ${
                  note.hasUpvoted
                    ? 'text-white font-bold'
                    : 'text-white/55 hover:text-white'
                }`}
                title="Helpful study resource"
              >
                <ThumbsUp className={`w-3.5 h-3.5 ${note.hasUpvoted ? 'fill-white text-white' : ''}`} />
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
            className="flex-1 min-h-[42px] sm:min-h-[36px] flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white/90 bg-white/10 hover:bg-white/20 rounded-full transition-colors cursor-pointer active:scale-95"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview PDF
          </button>
          <button
            type="button"
            onClick={() => onDownload(note)}
            className="min-h-[42px] sm:min-h-[36px] flex items-center justify-center gap-1.5 py-2 px-4 text-xs font-bold text-black bg-white hover:bg-white/90 rounded-full transition-all cursor-pointer shadow-md active:scale-95"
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
