import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Upload,
  FileText,
  AlertCircle,
  Loader2
} from 'lucide-react';
import {
  StudyNote,
  MaterialType,
  SupabaseConfig,
  StudentUser,
  DegreeTier
} from '../types/index.ts';
import { SUBJECT_OPTIONS, MATERIAL_TYPE_LABELS } from '../data/seedData.ts';
import { getSupabaseInstance } from '../lib/supabaseClient.ts';
import { getProgramById } from '../lib/programStore.ts';
import {
  MAX_UPLOAD_SIZE_BYTES,
  OVERSIZED_FILE_ERROR_MESSAGE,
  prepareAndValidateUploadFile,
  uploadSharedResource,
  formatBytesReadable,
  deriveCourseCategoryFromUploaderProgram,
  generateInternalCourseCode
} from '../lib/resourceService.ts';
import {
  UPLOAD_COPYRIGHT_NOTICE,
  XEUSAR_CONTACT_EMAIL,
  COPYRIGHT_REPORT_MAILTO
} from '../data/legalAndInfoData.ts';

interface QuickUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newNote: StudyNote) => void;
  supabaseConfig: SupabaseConfig;
  user: StudentUser | null;
}

export const QuickUploadModal: React.FC<QuickUploadModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  supabaseConfig,
  user
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [originalFileSize, setOriginalFileSize] = useState(0);
  const [wasCompressed, setWasCompressed] = useState(false);
  const [isCompressingFile, setIsCompressingFile] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [title, setTitle] = useState('');
  const [courseName, setCourseName] = useState('');
  const [materialType, setMaterialType] = useState<MaterialType>('lecture_notes');
  const [subject, setSubject] = useState('Computer Science');
  const [hasConfirmedCopyrightRights, setHasConfirmedCopyrightRights] = useState(false);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Derive default discipline from user's academic profile when modal opens
  useEffect(() => {
    if (!isOpen) return;

    const targetProgramId = user?.programId || 'bs-cs';
    const matchedProgram = getProgramById(targetProgramId);
    const derivedSubject = deriveCourseCategoryFromUploaderProgram(
      matchedProgram || user?.program || user?.majorOrField || targetProgramId
    );

    setFile(null);
    setOriginalFileSize(0);
    setWasCompressed(false);
    setIsCompressingFile(false);
    setDragActive(false);
    setTitle('');
    setCourseName('');
    setMaterialType('lecture_notes');
    setSubject(derivedSubject || 'Computer Science');
    setHasConfirmedCopyrightRights(false);
    setIsUploading(false);
    setUploadProgress(0);
    setErrorMessage(null);
  }, [isOpen, user?.programId, user?.program, user?.majorOrField]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isUploading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isUploading, onClose]);

  if (!isOpen) return null;

  const validateAndSetFile = async (selectedFile: File) => {
    const lowerName = selectedFile.name.toLowerCase();
    const isSupported =
      selectedFile.type === 'application/pdf' ||
      lowerName.endsWith('.pdf') ||
      selectedFile.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|docx|pptx|xlsx|txt|md)$/i.test(lowerName);

    if (!isSupported) {
      setErrorMessage('Please select a valid PDF document (.pdf), image, or study file.');
      return;
    }

    setIsCompressingFile(true);
    setErrorMessage(null);

    try {
      const prep = await prepareAndValidateUploadFile(selectedFile);
      if (!prep.isValid || prep.compressedSizeBytes > MAX_UPLOAD_SIZE_BYTES) {
        setFile(null);
        setOriginalFileSize(selectedFile.size);
        setWasCompressed(false);
        setErrorMessage(prep.error || OVERSIZED_FILE_ERROR_MESSAGE);
        return;
      }

      setOriginalFileSize(prep.originalSizeBytes);
      setWasCompressed(prep.wasCompressed);
      setFile(prep.file);

      if (!title.trim()) {
        const cleanTitle = selectedFile.name
          .replace(/\.[^.]+$/i, '')
          .replace(/[-_]+/g, ' ')
          .trim();
        setTitle(cleanTitle);
      }
    } catch (err: any) {
      setFile(null);
      setErrorMessage(err?.message || OVERSIZED_FILE_ERROR_MESSAGE);
    } finally {
      setIsCompressingFile(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading || isCompressingFile) return;

    if (!file) {
      setErrorMessage('Please select a PDF or study file to upload.');
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedCourse = courseName.trim();
    if (!trimmedTitle || !trimmedCourse) {
      setErrorMessage('Document title and course/subject name are required.');
      return;
    }

    if (!hasConfirmedCopyrightRights) {
      setErrorMessage(
        'Please confirm that you have the necessary rights or permission to share this material.'
      );
      return;
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      setErrorMessage(OVERSIZED_FILE_ERROR_MESSAGE);
      return;
    }

    setIsUploading(true);
    setUploadProgress(20);
    setErrorMessage(null);

    try {
      const targetProgramId = user?.programId || 'bs-cs';
      const matchedProgram = getProgramById(targetProgramId);
      const programName =
        matchedProgram?.name || user?.program || user?.majorOrField || 'General Studies';
      const degreeTier: DegreeTier =
        matchedProgram?.degreeTier || user?.degreeTier || 'Undergraduate';

      const parsedSem =
        typeof user?.currentSemester === 'number'
          ? user.currentSemester
          : parseInt(String(user?.currentSemester || '').replace(/\D/g, ''), 10);
      const semesterNumber = !isNaN(parsedSem) && parsedSem >= 1 ? parsedSem : 1;

      const currentYear = new Date().getFullYear();
      const supabase = getSupabaseInstance(supabaseConfig);
      const effectiveSubject =
        subject || deriveCourseCategoryFromUploaderProgram(programName, trimmedCourse);
      const internalCode = generateInternalCourseCode(
        trimmedCourse,
        effectiveSubject,
        programName
      );

      const result = await uploadSharedResource({
        file,
        title: trimmedTitle,
        description: '',
        courseCode: internalCode,
        courseName: trimmedCourse,
        subject: effectiveSubject,
        materialType,
        academicYear: currentYear,
        semester: 'Fall Semester',
        semesterNumber,
        professor: 'Course Instructor',
        tags: [],
        uploaderId: user?.id,
        uploaderName: user?.name || 'Anonymous Student',
        uploaderUniversity: user?.university || 'Open Campus',
        universityId: user?.universityId,
        programId: targetProgramId,
        programName,
        degreeTier,
        supabaseClient: supabase,
        supabaseUrl: supabaseConfig.url,
        isConnected: supabaseConfig.isConnected,
        onProgress: (pct) => setUploadProgress(pct)
      });

      onSuccess(result.note);
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to upload material. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-upload-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isUploading) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0A1019]/80 backdrop-blur-md font-outfit"
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-[#101826] border-t sm:border border-white/[0.08] rounded-t-[14px] sm:rounded-[14px] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl text-[#EEF3FA]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 id="quick-upload-title" className="text-[20px] font-semibold text-[#EEF3FA] tracking-tight">
              Quick upload material
            </h2>
            <p className="text-[14px] text-[#8C9BB3] mt-0.5">
              Share your notes or past papers in seconds with just the essentials.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            aria-label="Close Quick Upload"
            className="min-w-[44px] min-h-[44px] p-2 rounded-[10px] text-[#8C9BB3] hover:text-[#EEF3FA] hover:bg-[#162033] transition-colors cursor-pointer disabled:opacity-40 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-[10px] bg-red-500/10 border border-red-500/30 text-red-200 text-[14px] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Compact File Dropzone */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[14px] font-medium text-[#EEF3FA]">
                File (PDF / Image) *
              </label>
              <span className="text-[13px] text-[#8C9BB3]">
                Max <span className="num">5 MB</span>
              </span>
            </div>

            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border border-dashed rounded-[14px] px-4 py-5 text-center cursor-pointer transition-colors ${
                dragActive
                  ? 'border-[#38E1F2] bg-[#38E1F2]/10'
                  : file
                  ? 'border-[#38E1F2]/40 bg-[#162033]'
                  : 'border-white/[0.16] hover:border-[#38E1F2]/50 bg-[#162033]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp,.pdf,.png,.jpg,.jpeg,.webp"
                onChange={handleFileChange}
                className="hidden"
              />

              {isCompressingFile ? (
                <div className="flex items-center justify-center gap-2 text-[14px] text-[#38E1F2]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Preparing file...</span>
                </div>
              ) : file ? (
                <div className="flex items-center justify-center gap-3 text-left">
                  <div className="p-2 rounded-[10px] bg-[#38E1F2]/10 text-[#38E1F2] shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold text-[#EEF3FA] truncate">{file.name}</p>
                    <p className="text-[13px] text-[#8C9BB3]">
                      <span className="num text-[#38E1F2]">{formatBytesReadable(file.size)}</span>
                      {wasCompressed && originalFileSize > file.size
                        ? (
                          <>
                            {' '}(optimized from <span className="num">{formatBytesReadable(originalFileSize)}</span>)
                          </>
                        )
                        : ''}
                    </p>
                  </div>
                  <span className="text-[14px] text-[#8C9BB3] hover:text-[#EEF3FA] underline shrink-0">
                    Change
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <Upload className="w-5 h-5 text-[#38E1F2] mb-1.5" />
                  <p className="text-[14px] font-medium text-[#EEF3FA]">
                    Drop your PDF or study file here, or <span className="text-[#38E1F2] underline">browse</span>
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Document Title */}
          <div>
            <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
              Document Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Week 4 Lecture Notes — Binary Trees"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-[14px] bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 focus:outline-none focus:border-[#38E1F2]"
            />
          </div>

          {/* Course / Subject Name */}
          <div>
            <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
              Course / Subject Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Data Structures & Algorithms"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-[14px] bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 focus:outline-none focus:border-[#38E1F2]"
            />
          </div>

          {/* Material Type & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                Material Type
              </label>
              <select
                value={materialType}
                onChange={(e) => setMaterialType(e.target.value as MaterialType)}
                className="w-full min-h-[44px] px-3 py-2.5 text-[14px] bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] focus:outline-none focus:border-[#38E1F2] cursor-pointer"
              >
                {Object.entries(MATERIAL_TYPE_LABELS)
                  .filter(([k]) => k !== 'all')
                  .map(([key, info]) => (
                    <option key={key} value={key} className="bg-[#101826] text-[#EEF3FA]">
                      {info.label}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                Category
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2.5 text-[14px] bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] focus:outline-none focus:border-[#38E1F2] cursor-pointer"
              >
                {SUBJECT_OPTIONS.filter((s) => s !== 'All Subjects').map((s) => (
                  <option key={s} value={s} className="bg-[#101826] text-[#EEF3FA]">
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Upload Progress */}
          {isUploading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[14px] text-[#8C9BB3]">
                <span>Publishing to Study Library...</span>
                <span className="num text-[#EEF3FA]">{uploadProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#38E1F2] transition-all duration-300 ease-out"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Copyright Confirmation */}
          <label className="flex items-start gap-2.5 p-3 rounded-[10px] bg-[#162033] border border-white/[0.08] cursor-pointer select-none">
            <input
              type="checkbox"
              required
              checked={hasConfirmedCopyrightRights}
              onChange={(e) => setHasConfirmedCopyrightRights(e.target.checked)}
              className="mt-1 w-4 h-4 rounded border-white/30 bg-[#0A1019] text-[#38E1F2] focus:ring-2 focus:ring-[#38E1F2] cursor-pointer accent-[#38E1F2]"
            />
            <span className="text-[14px] text-[#8C9BB3] leading-relaxed">
              {UPLOAD_COPYRIGHT_NOTICE.acknowledgmentLabel}{' '}
              <a
                href={COPYRIGHT_REPORT_MAILTO}
                onClick={(e) => e.stopPropagation()}
                className="text-[#EEF3FA] hover:text-[#38E1F2] hover:underline"
              >
                ({XEUSAR_CONTACT_EMAIL})
              </a>
            </span>
          </label>

          {/* Footer Actions */}
          <div className="pt-4 flex items-center justify-end gap-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              disabled={isUploading}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2.5 text-[14px] font-medium text-[#8C9BB3] hover:text-[#EEF3FA] bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] transition-colors cursor-pointer disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUploading || isCompressingFile || !file || !hasConfirmedCopyrightRights}
              className="flex-1 sm:flex-initial min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[10px] bg-[#38E1F2] hover:bg-[#5ce8f7] disabled:opacity-45 text-[#04222A] font-semibold text-[14px] transition-colors cursor-pointer"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Publish material</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
