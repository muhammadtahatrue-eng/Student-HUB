import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Upload,
  FileText,
  AlertCircle,
  Loader2,
  ArrowUpRight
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
  onOpenDetailedUpload?: () => void;
  supabaseConfig: SupabaseConfig;
  user: StudentUser | null;
}

export const QuickUploadModal: React.FC<QuickUploadModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onOpenDetailedUpload,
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-outfit"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#0d1016] border border-white/15 rounded-2xl p-5 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)] text-white animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-[#00f0ff] font-jetbrains font-semibold">
              Study Library
            </span>
            <h2 id="quick-upload-title" className="text-lg sm:text-xl font-bold text-white tracking-tight mt-0.5">
              Quick Upload Material
            </h2>
            <p className="text-xs text-white/55 mt-0.5">
              Share your notes or past papers in seconds with just the essentials.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            aria-label="Close Quick Upload"
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 text-xs flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Compact File Dropzone */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-white/80">
                File (PDF / Image) *
              </label>
              <span className="text-[11px] font-jetbrains text-cyan-300/80">
                Max 5 MB
              </span>
            </div>

            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border border-dashed rounded-xl px-4 py-5 text-center cursor-pointer transition-all ${
                dragActive
                  ? 'border-[#00f0ff] bg-[#00f0ff]/10'
                  : file
                  ? 'border-emerald-400/50 bg-emerald-950/20'
                  : 'border-white/20 hover:border-[#00f0ff]/50 bg-white/[0.03]'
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
                <div className="flex items-center justify-center gap-2 text-xs text-cyan-300 font-jetbrains">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Preparing file...</span>
                </div>
              ) : file ? (
                <div className="flex items-center justify-center gap-3 text-left">
                  <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-300 shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">{file.name}</p>
                    <p className="text-[11px] text-emerald-300 font-mono">
                      {formatBytesReadable(file.size)}
                      {wasCompressed && originalFileSize > file.size
                        ? ` (optimized from ${formatBytesReadable(originalFileSize)})`
                        : ''}
                    </p>
                  </div>
                  <span className="text-[11px] text-white/50 underline shrink-0">
                    Change
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <Upload className="w-5 h-5 text-cyan-400 mb-1.5" />
                  <p className="text-xs font-medium text-white">
                    Drop your PDF or study file here, or <span className="text-[#00f0ff] underline">browse</span>
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Document Title */}
          <div>
            <label className="block text-xs font-semibold text-white/80 mb-1.5">
              Document Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Week 4 Lecture Notes — Binary Trees"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder:text-white/30 focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]/40"
            />
          </div>

          {/* Course / Subject Name */}
          <div>
            <label className="block text-xs font-semibold text-white/80 mb-1.5">
              Course / Subject Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Data Structures & Algorithms"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder:text-white/30 focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]/40"
            />
          </div>

          {/* Material Type & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-white/80 mb-1.5">
                Material Type
              </label>
              <select
                value={materialType}
                onChange={(e) => setMaterialType(e.target.value as MaterialType)}
                className="w-full px-3 py-2.5 text-xs bg-stone-900 border border-white/15 rounded-xl text-white focus:outline-none focus:border-[#00f0ff] cursor-pointer"
              >
                {Object.entries(MATERIAL_TYPE_LABELS)
                  .filter(([k]) => k !== 'all')
                  .map(([key, info]) => (
                    <option key={key} value={key}>
                      {info.label}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/80 mb-1.5">
                Category
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2.5 text-xs bg-stone-900 border border-white/15 rounded-xl text-white focus:outline-none focus:border-[#00f0ff] cursor-pointer"
              >
                {SUBJECT_OPTIONS.filter((s) => s !== 'All Subjects').map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Upload Progress */}
          {isUploading && (
            <div className="space-y-1.5 font-jetbrains">
              <div className="flex items-center justify-between text-[11px] text-white/70">
                <span>Publishing to Study Library...</span>
                <span className="tabular-nums">{uploadProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#00f0ff] transition-all duration-300 ease-out"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Copyright Confirmation */}
          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer select-none">
            <input
              type="checkbox"
              required
              checked={hasConfirmedCopyrightRights}
              onChange={(e) => setHasConfirmedCopyrightRights(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-white/30 bg-black text-[#00f0ff] focus:ring-2 focus:ring-[#00f0ff] cursor-pointer accent-[#00f0ff]"
            />
            <span className="text-[11px] text-white/75 leading-relaxed">
              {UPLOAD_COPYRIGHT_NOTICE.acknowledgmentLabel}{' '}
              <a
                href={COPYRIGHT_REPORT_MAILTO}
                onClick={(e) => e.stopPropagation()}
                className="text-cyan-300 hover:underline font-jetbrains"
              >
                ({XEUSAR_CONTACT_EMAIL})
              </a>
            </span>
          </label>

          {/* Footer Actions */}
          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 border-t border-white/10">
            {onOpenDetailedUpload ? (
              <button
                type="button"
                disabled={isUploading}
                onClick={() => {
                  onClose();
                  onOpenDetailedUpload();
                }}
                className="inline-flex items-center justify-center sm:justify-start gap-1 text-[11px] font-medium text-white/50 hover:text-[#00f0ff] transition-colors cursor-pointer disabled:opacity-40"
              >
                <span>Need more options? Full upload form</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isUploading}
                className="px-4 py-2 text-xs font-semibold text-white/65 hover:text-white rounded-xl transition-colors cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUploading || isCompressingFile || !file || !hasConfirmedCopyrightRights}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00f0ff] hover:bg-[#00f0ff]/90 disabled:opacity-45 text-black font-bold text-xs transition-all cursor-pointer shadow-[0_0_20px_rgba(0,240,255,0.2)]"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    <span>Publish Material</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
