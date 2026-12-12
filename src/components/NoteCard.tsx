import React from 'react';
import { Download, ThumbsUp, Eye, Trash2, Edit3 } from 'lucide-react';
import { StudyNote } from '../types/index.ts';
import { MATERIAL_TYPE_LABELS } from '../data/seedData.ts';
import { getNoteCourseCategory, getNoteCourseDisplay } from '../lib/resourceService.ts';
import { getResourcePath, getSubjectPath } from '../lib/seoRoutes.ts';
import { getSubjectDotColor } from '../lib/subjectColors.ts';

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
  const formattedSize =
    note.fileSizeBytes > 1024 * 1024
      ? `${(note.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(note.fileSizeBytes / 1024))} KB`;

  const typeInfo = MATERIAL_TYPE_LABELS[note.materialType] || { label: 'Study note', short: 'Note' };
  const courseCategory = getNoteCourseCategory(note);
  const courseDisplay = getNoteCourseDisplay(note);
  const resourcePath = getResourcePath(note);
  const subjectPath = getSubjectPath(courseCategory);
  const dotColor = getSubjectDotColor(courseCategory);

  const handleLinkNav = (
    e: React.MouseEvent<HTMLAnchorElement>,
    fallbackAction: () => void
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    fallbackAction();
  };

  const descriptionText =
    note.description?.trim() ||
    `${courseCategory} study material for ${courseDisplay || courseCategory}.`;

  return (
    <article className="bg-[#101826] border border-white/[0.08] hover:border-white/[0.16] rounded-[14px] p-6 flex flex-col gap-3 font-outfit text-[#EEF3FA] transition-colors min-w-0">
      {/* Layer 1: Subject dot + name + material type right-aligned */}
      <div className="flex items-center gap-2 text-[14px] text-[#8C9BB3] min-w-0">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: dotColor }}
          aria-hidden="true"
        />
        <a
          href={subjectPath}
          onClick={e =>
            handleLinkNav(e, () =>
              onNavigatePath ? onNavigatePath(subjectPath) : onPreview(note)
            )
          }
          className="text-[#8C9BB3] hover:text-[#EEF3FA] truncate transition-colors rounded"
        >
          {courseCategory}
        </a>

        <div className="ml-auto flex items-center gap-1.5 shrink-0">
          {note.materialType === 'past_exam' ? (
            <a
              href="/past-papers"
              onClick={e =>
                handleLinkNav(e, () =>
                  onNavigatePath ? onNavigatePath('/past-papers') : onPreview(note)
                )
              }
              className="text-[14px] text-[#8C9BB3] hover:text-[#EEF3FA] transition-colors rounded"
            >
              {typeInfo.label}
            </a>
          ) : (
            <span className="text-[14px] text-[#8C9BB3]">{typeInfo.label}</span>
          )}

          {canManage && onEdit && (
            <button
              type="button"
              onClick={() => onEdit(note)}
              aria-label={`Edit ${note.title}`}
              title="Edit resource metadata"
              className="p-1.5 text-[#8C9BB3] hover:text-[#EEF3FA] rounded-[8px] transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}
          {canManage && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(note)}
              aria-label={`Delete ${note.title}`}
              title="Delete shared resource"
              className="p-1.5 text-[#8C9BB3] hover:text-[#EEF3FA] rounded-[8px] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Layer 2: Title */}
      <h3 className="text-[20px] font-semibold tracking-[-0.02em] leading-[1.25] text-[#EEF3FA] break-words">
        <a
          href={resourcePath}
          onClick={e =>
            handleLinkNav(e, () =>
              onOpenResource ? onOpenResource(note) : onPreview(note)
            )
          }
          className="text-inherit hover:text-[#38E1F2] transition-colors line-clamp-2 rounded"
        >
          {note.title}
        </a>
      </h3>

      {/* Layer 3: 2-line description */}
      <p className="flex-1 text-[15px] leading-[1.6] text-[#8C9BB3] line-clamp-2">
        {descriptionText}
      </p>

      {/* Layer 4: Meta row (pages / size / year / likes) */}
      <div className="pt-3.5 border-t border-white/[0.08] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-[#8C9BB3] num">
        <span className="whitespace-nowrap">{note.pageCount} pages</span>
        <span className="whitespace-nowrap">{formattedSize}</span>
        <span className="whitespace-nowrap">{note.academicYear}</span>

        {canUpvote ? (
          <button
            type="button"
            onClick={() => onUpvote(note.id)}
            aria-label={`Like ${note.title}`}
            title="Helpful study resource"
            className={`ml-auto inline-flex items-center gap-1.5 py-1 px-1.5 -mr-1.5 rounded-[8px] transition-colors cursor-pointer ${
              note.hasUpvoted
                ? 'text-[#EEF3FA] font-medium'
                : 'text-[#8C9BB3] hover:text-[#EEF3FA]'
            }`}
          >
            <ThumbsUp className={`w-3.5 h-3.5 ${note.hasUpvoted ? 'fill-current' : ''}`} />
            <span>{note.upvotesCount}</span>
          </button>
        ) : (
          <span
            className="ml-auto inline-flex items-center gap-1.5 text-[#8C9BB3]"
            title="Sign in to like materials"
          >
            <ThumbsUp className="w-3.5 h-3.5" />
            <span>{note.upvotesCount}</span>
          </span>
        )}
      </div>

      {/* Actions: Preview button + icon-only cyan Download button */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPreview(note)}
          className="flex-1 h-9 px-3.5 rounded-[10px] border border-white/[0.16] bg-transparent hover:bg-[#162033] text-[#EEF3FA] text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Eye className="w-4 h-4" />
          <span>Preview</span>
        </button>
        <button
          type="button"
          onClick={() => onDownload(note)}
          aria-label={`Download ${note.title}`}
          title={`Download ${note.title}`}
          className="h-9 w-11 rounded-[10px] bg-[#38E1F2] hover:brightness-105 text-[#04222A] inline-flex items-center justify-center transition-all cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>
    </article>
  );
};
