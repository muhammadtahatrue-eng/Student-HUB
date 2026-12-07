import React from 'react';
import { FileText, Download, ThumbsUp, Eye, Trash2, Edit3 } from 'lucide-react';
import { StudyNote } from '../types/index.ts';
import { MATERIAL_TYPE_LABELS } from '../data/seedData.ts';
import { getNoteCourseCategory, getNoteCourseDisplay } from '../lib/resourceService.ts';

interface NoteCardProps {
  note: StudyNote;
  onPreview: (note: StudyNote) => void;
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

  return (
    <article className="glass-card p-4 sm:p-5 flex flex-col justify-between font-outfit text-white group min-w-0">
      <div className="min-w-0">
        {/* Unboxed Metadata Line with typographic separators (Zero-Pill Discipline) */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center flex-wrap gap-1.5 text-xs text-[#8b95a5] font-jetbrains min-w-0">
            <span className="font-semibold text-cyan-300 tracking-wide break-words">{courseCategory}</span>
            {courseDisplay && courseDisplay.toLowerCase() !== courseCategory.toLowerCase() && (
              <>
                <span aria-hidden="true" className="text-white/20">·</span>
                <span className="break-words text-[#b3bccb]">{courseDisplay}</span>
              </>
            )}
            <span aria-hidden="true" className="text-white/20">·</span>
            <span className="text-[#8b95a5]">{typeInfo.label}</span>
          </div>

          {canManage && (onEdit || onDelete) && (
            <div className="flex items-center gap-1 shrink-0">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(note)}
                  className="p-2 -mr-1 text-white/45 hover:text-cyan-300 transition-colors cursor-pointer rounded-lg"
                  title="Edit resource metadata"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(note)}
                  className="p-2 -mr-1 text-white/45 hover:text-rose-400 transition-colors cursor-pointer rounded-lg"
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
          <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-[#9aa3b2] mb-1.5 font-jetbrains">
            {note.programName && <span className="truncate max-w-full">{note.programName}</span>}
            {note.programName && note.semesterNumber && (
              <span aria-hidden="true" className="text-white/20">·</span>
            )}
            {note.semesterNumber && <span>Semester {note.semesterNumber}</span>}
          </div>
        )}

        {/* Note Title */}
        <h3
          onClick={() => onPreview(note)}
          className="text-base sm:text-lg font-bold text-white leading-snug mb-2 hover:text-cyan-200 cursor-pointer line-clamp-2 transition-colors break-words"
        >
          {note.title}
        </h3>

        {/* Note Description */}
        <p className="text-xs text-[#8b95a5] leading-relaxed line-clamp-3 mb-4">
          {note.description}
        </p>

        {/* Academic Details Metadata: Clean unboxed text */}
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#7e8899] mb-4 pb-3 border-t border-white/[0.08] pt-3">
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
        <div className="flex items-center justify-between text-xs text-[#8b95a5] mb-3.5 font-jetbrains">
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
                className={`flex items-center gap-1 py-1 px-1.5 -mr-1.5 rounded-md transition-colors cursor-pointer ${
                  note.hasUpvoted
                    ? 'text-cyan-300 font-semibold'
                    : 'text-[#8b95a5] hover:text-white'
                }`}
                title="Helpful study resource"
              >
                <ThumbsUp className={`w-3.5 h-3.5 ${note.hasUpvoted ? 'fill-cyan-300 text-cyan-300' : ''}`} />
                {note.upvotesCount}
              </button>
            ) : (
              <span
                className="flex items-center gap-1 text-[#7e8899]"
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
            className="flex-1 min-h-[40px] sm:min-h-[36px] flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white bg-white/[0.08] hover:bg-white/[0.14] rounded-lg transition-colors cursor-pointer active:scale-[0.99]"
          >
            <Eye className="w-3.5 h-3.5 text-cyan-300" />
            <span>Preview PDF</span>
          </button>
          <button
            type="button"
            onClick={() => onDownload(note)}
            className="min-h-[40px] sm:min-h-[36px] flex items-center justify-center gap-1.5 py-2 px-4 text-xs font-semibold text-[#07090d] bg-white hover:bg-[#e5e9f0] rounded-lg transition-colors cursor-pointer active:scale-[0.99]"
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
