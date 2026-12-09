import React, { useRef, useEffect, useMemo, useState } from 'react';
import { Search, X, BookOpen, Upload, Lock, SlidersHorizontal, ChevronDown } from 'lucide-react';
import { FilterState, StudentUser } from '../types/index.ts';
import { MATERIAL_TYPE_LABELS } from '../data/seedData.ts';
import { getAvailableProgramsForFilter } from '../lib/resourceService.ts';
import { getSubjectPath } from '../lib/seoRoutes.ts';

interface SearchHeaderProps {
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  totalCount: number;
  availableCourses?: string[];
  availableYears?: string[];
  availableSubjects?: string[];
  user?: StudentUser | null;
  canUpload?: boolean;
  onUploadMaterial?: () => void;
  onNavigatePath?: (path: string) => void;
}

export const SearchHeader: React.FC<SearchHeaderProps> = ({
  filters,
  setFilters,
  totalCount,
  availableCourses = [],
  availableYears = [],
  availableSubjects = [],
  canUpload = false,
  onUploadMaterial,
  onNavigatePath,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const availablePrograms = useMemo(() => getAvailableProgramsForFilter(), []);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Keyboard shortcut '/' to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSubjectSelect = (subj: string) => {
    setFilters(prev => ({ ...prev, subject: subj === 'All Subjects' ? 'all' : subj }));
  };

  const clearAllFilters = () => {
    setFilters({
      searchQuery: '',
      materialType: 'all',
      subject: 'all',
      courseCode: 'all',
      academicYear: 'all',
      programId: 'all',
      semesterNumber: 'all',
      sortBy: 'latest'
    });
  };

  const activeDropdownFilterCount = [
    filters.materialType !== 'all',
    filters.subject !== 'all',
    filters.courseCode !== 'all',
    filters.academicYear !== 'all',
    Boolean(filters.programId) && filters.programId !== 'all',
    Boolean(filters.semesterNumber) && filters.semesterNumber !== 'all'
  ].filter(Boolean).length;

  const hasActiveFilters = Boolean(filters.searchQuery) || activeDropdownFilterCount > 0;

  const activeSubject = filters.subject !== 'all' ? filters.subject : '';
  const isPastPapersView = filters.materialType === 'past_exam';

  const pageHeading = activeSubject
    ? `${activeSubject} Study Notes & Past Papers`
    : isPastPapersView
    ? 'Past Papers & Exam Archive'
    : 'Study Library';

  const pageSubtitle = activeSubject
    ? `Browse downloadable PDF lecture notes, NET-1 & university past papers, and revision sheets for ${activeSubject}.`
    : isPastPapersView
    ? 'Explore solved and unsolved entrance test and university past papers including NET-1, Mathematics, English, and Computer Science.'
    : canUpload
    ? 'Browse, preview, download, and upload peer-shared study materials.'
    : 'Browse, preview, and download public lecture notes, past papers, and exam guides.';

  const quickCategoryLinks = useMemo(() => {
    const curatedSubjects = ['Mathematics', 'English', 'Computer Science', 'Physics', 'Engineering'];
    const dynamicSubjects = availableSubjects.filter(
      (s) => s !== 'All Subjects' && !curatedSubjects.includes(s)
    );
    const allOrdered = [...curatedSubjects, ...dynamicSubjects].slice(0, 7);
    return [
      { label: 'All Materials', path: '/library', isActive: !activeSubject && !isPastPapersView },
      { label: 'Past Papers', path: '/past-papers', isActive: !activeSubject && isPastPapersView },
      ...allOrdered.map((subj) => ({
        label: subj,
        path: getSubjectPath(subj),
        isActive: activeSubject.toLowerCase() === subj.toLowerCase()
      }))
    ];
  }, [availableSubjects, activeSubject, isPastPapersView]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (!onNavigatePath || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigatePath(path);
  };

  return (
    <section className="mb-5 sm:mb-6 font-outfit">
      {/* Study Library Header & Upload Material Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-cyan-100 to-[#00f0ff] bg-clip-text text-transparent">
              {pageHeading}
            </h1>
            <span className="sm:hidden text-[11px] font-mono text-[#00f0ff] bg-[#00f0ff]/10 border border-[#00f0ff]/30 px-2.5 py-0.5 rounded-full tabular-nums shrink-0">
              {totalCount} {totalCount === 1 ? 'doc' : 'docs'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-white/60 mt-0.5 leading-relaxed">
            {pageSubtitle}
          </p>
        </div>

        {onUploadMaterial && (
          canUpload ? (
            <button
              type="button"
              onClick={onUploadMaterial}
              className="w-full sm:w-auto min-h-[42px] sm:min-h-[40px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full bg-[#00f0ff] hover:bg-cyan-300 text-black font-bold text-xs shadow-[0_0_22px_rgba(0,240,255,0.35)] hover:shadow-[0_0_30px_rgba(0,240,255,0.55)] transition-all cursor-pointer active:scale-95 shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Material</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onUploadMaterial}
              title="Only registered users can upload materials"
              className="w-full sm:w-auto min-h-[42px] sm:min-h-[40px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/15 hover:border-[#00f0ff]/40 text-white font-semibold text-xs transition-all cursor-pointer shrink-0"
            >
              <Lock className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>Sign in to Upload</span>
            </button>
          )
        )}
      </div>

      {/* Crawlable Category & Subject Strip */}
      <nav aria-label="Subject and category links" className="flex flex-wrap items-center gap-2 mb-3.5">
        {quickCategoryLinks.map((item) => (
          <a
            key={item.path}
            href={item.path}
            onClick={(e) => handleLinkClick(e, item.path)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              item.isActive
                ? 'bg-[#00f0ff]/15 border-[#00f0ff]/45 text-[#00f0ff] font-semibold'
                : 'bg-white/5 border-white/10 text-white/70 hover:text-white hover:border-white/30'
            }`}
          >
            {item.label}
          </a>
        ))}
      </nav>

      {/* Primary Search Bar */}
      <div className="w-full mb-3 sm:mb-4">
        <div className="relative flex items-center">
          <Search className="w-4 sm:w-5 h-4 sm:h-5 text-[#00f0ff]/70 absolute left-3.5 sm:left-4 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={filters.searchQuery}
            onChange={(e) => setFilters(prev => ({ ...prev, searchQuery: e.target.value }))}
            placeholder="Search courses, titles, programs, or uploaders..."
            className="w-full min-h-[46px] pl-10 sm:pl-11 pr-11 sm:pr-24 py-2.5 sm:py-3 text-xs sm:text-sm bg-black/50 border border-white/15 rounded-2xl text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#00f0ff]/40 focus:border-[#00f0ff] transition-all backdrop-blur-xl shadow-[0_4px_24px_rgba(0,0,0,0.4)]"
          />
          {filters.searchQuery ? (
            <button
              type="button"
              onClick={() => setFilters(prev => ({ ...prev, searchQuery: '' }))}
              aria-label="Clear search"
              className="absolute right-2.5 w-8 h-8 flex items-center justify-center text-white/60 hover:text-white cursor-pointer rounded-full hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-block absolute right-3.5 px-2 py-0.5 text-[11px] font-jetbrains font-medium text-[#00f0ff]/80 bg-[#00f0ff]/10 rounded-md border border-[#00f0ff]/25">
              /
            </kbd>
          )}
        </div>
      </div>

      {/* Adaptive Filter Controls Bar (Collapsible drawer on mobile <640px, inline row on sm+) */}
      <div className="glass-card rounded-2xl p-3 sm:p-4">
        {/* Mobile Filter Toggle & Quick Sort Row */}
        <div className="flex sm:hidden items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(prev => !prev)}
            aria-expanded={mobileFiltersOpen}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              mobileFiltersOpen || activeDropdownFilterCount > 0
                ? 'bg-cyan-400/15 border-cyan-400/45 text-cyan-200'
                : 'bg-white/5 border-white/15 text-white/85'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>
              Filters{activeDropdownFilterCount > 0 ? ` (${activeDropdownFilterCount})` : ''}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${
                mobileFiltersOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div className="flex items-center gap-2 min-w-0 flex-1 justify-end">
            <select
              value={filters.sortBy}
              onChange={(e) => setFilters(prev => ({ ...prev, sortBy: e.target.value as any }))}
              aria-label="Sort Materials"
              className="min-h-[42px] max-w-[165px] w-full text-xs font-medium text-white/85 bg-white/5 border border-white/15 rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[#00f0ff] cursor-pointer truncate"
            >
              <option value="latest" className="bg-stone-900 text-white">Newest First</option>
              <option value="popular" className="bg-stone-900 text-white">Most Downloaded</option>
              <option value="pages" className="bg-stone-900 text-white">Page Count</option>
            </select>
          </div>
        </div>

        {/* Desktop always-visible flex row; Mobile collapsible 2-column grid */}
        <div
          className={`${
            mobileFiltersOpen ? 'mt-3 pt-3 border-t border-white/10 block' : 'hidden'
          } sm:mt-0 sm:pt-0 sm:border-t-0 sm:flex sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4`}
        >
          <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 min-w-0">
            {/* Degree Program & Major Selector */}
            <select
              value={filters.programId || 'all'}
              onChange={(e) => setFilters(prev => ({ ...prev, programId: e.target.value }))}
              aria-label="Filter by Degree Program"
              className="w-full sm:w-auto min-w-0 min-h-[42px] sm:min-h-0 text-xs font-medium text-white/80 bg-white/5 border border-white/15 rounded-xl px-2.5 sm:px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-1 focus:ring-[#00f0ff] cursor-pointer truncate"
            >
              <option value="all" className="bg-stone-900 text-white">All Degree Programs</option>
              {availablePrograms.map(prog => (
                <option key={prog.id} value={prog.id} className="bg-stone-900 text-white">
                  {prog.name}
                </option>
              ))}
            </select>

            {/* Semester Selector */}
            <select
              value={filters.semesterNumber || 'all'}
              onChange={(e) => setFilters(prev => ({ ...prev, semesterNumber: e.target.value }))}
              aria-label="Filter by Semester"
              className="w-full sm:w-auto min-w-0 min-h-[42px] sm:min-h-0 text-xs font-medium text-white/80 bg-white/5 border border-white/15 rounded-xl px-2.5 sm:px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-1 focus:ring-[#00f0ff] cursor-pointer truncate"
            >
              <option value="all" className="bg-stone-900 text-white">All Semesters</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                <option key={s} value={String(s)} className="bg-stone-900 text-white">
                  Semester {s}
                </option>
              ))}
            </select>

            {/* Course Category / Discipline Selector */}
            {availableSubjects.length > 0 && (
              <select
                value={filters.subject === 'all' ? 'All Subjects' : filters.subject}
                onChange={(e) => handleSubjectSelect(e.target.value)}
                aria-label="Filter by Course Category"
                className="w-full sm:w-auto min-w-0 min-h-[42px] sm:min-h-0 text-xs font-medium text-white/80 bg-white/5 border border-white/15 rounded-xl px-2.5 sm:px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-1 focus:ring-[#00f0ff] cursor-pointer truncate"
              >
                {availableSubjects.map(subj => (
                  <option key={subj} value={subj} className="bg-stone-900 text-white">
                    {subj === 'All Subjects' ? 'All Categories' : subj}
                  </option>
                ))}
              </select>
            )}

            {/* Course Name Selector */}
            {availableCourses.length > 0 && (
              <select
                value={filters.courseCode}
                onChange={(e) => setFilters(prev => ({ ...prev, courseCode: e.target.value }))}
                aria-label="Filter by Course"
                className="w-full sm:w-auto min-w-0 min-h-[42px] sm:min-h-0 text-xs font-medium text-white/80 bg-white/5 border border-white/15 rounded-xl px-2.5 sm:px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-1 focus:ring-[#00f0ff] cursor-pointer truncate"
              >
                <option value="all" className="bg-stone-900 text-white">All Courses</option>
                {availableCourses.map(course => (
                  <option key={course} value={course} className="bg-stone-900 text-white">
                    {course}
                  </option>
                ))}
              </select>
            )}

            {/* Resource Type Selector */}
            <select
              value={filters.materialType}
              onChange={(e) => setFilters(prev => ({ ...prev, materialType: e.target.value }))}
              aria-label="Filter by Resource Type"
              className="w-full sm:w-auto min-w-0 min-h-[42px] sm:min-h-0 text-xs font-medium text-white/80 bg-white/5 border border-white/15 rounded-xl px-2.5 sm:px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-1 focus:ring-[#00f0ff] cursor-pointer truncate"
            >
              <option value="all" className="bg-stone-900 text-white">All Types</option>
              {Object.entries(MATERIAL_TYPE_LABELS)
                .filter(([k]) => k !== 'all')
                .map(([key, info]) => (
                  <option key={key} value={key} className="bg-stone-900 text-white">
                    {info.label}
                  </option>
                ))}
            </select>

            {/* Dynamic Academic Year Selector */}
            {availableYears.length > 0 && (
              <select
                value={filters.academicYear}
                onChange={(e) => setFilters(prev => ({ ...prev, academicYear: e.target.value }))}
                aria-label="Filter by Academic Year"
                className="w-full sm:w-auto min-w-0 min-h-[42px] sm:min-h-0 text-xs font-medium text-white/80 bg-white/5 border border-white/15 rounded-xl px-2.5 sm:px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-1 focus:ring-[#00f0ff] cursor-pointer truncate"
              >
                <option value="all" className="bg-stone-900 text-white">All Years</option>
                {availableYears.map(yr => (
                  <option key={yr} value={yr} className="bg-stone-900 text-white">
                    {yr}
                  </option>
                ))}
              </select>
            )}

            {/* Desktop Sort Order (Mobile already shows Sort in top row) */}
            <select
              value={filters.sortBy}
              onChange={(e) => setFilters(prev => ({ ...prev, sortBy: e.target.value as any }))}
              aria-label="Sort Materials"
              className="hidden sm:block text-xs font-medium text-white/80 bg-white/5 border border-white/15 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#00f0ff] cursor-pointer"
            >
              <option value="latest" className="bg-stone-900 text-white">Newest First</option>
              <option value="popular" className="bg-stone-900 text-white">Most Downloaded</option>
              <option value="pages" className="bg-stone-900 text-white">Page Count</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-semibold text-cyan-400 hover:text-white underline sm:ml-1 cursor-pointer py-2 sm:py-1 text-left xs:col-span-2 sm:col-span-1"
              >
                Clear all filters
              </button>
            )}
          </div>

          {/* Dynamic Status / Active Count (Desktop & Tablet) */}
          <div className="hidden sm:flex items-center gap-2 text-xs text-white/50 shrink-0">
            <BookOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="tabular-nums font-mono text-white/80 text-[11px] sm:text-xs">
              {totalCount} {totalCount === 1 ? 'document' : 'documents'} found
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
