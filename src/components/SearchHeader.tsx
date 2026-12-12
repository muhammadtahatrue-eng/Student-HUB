import React, { useRef, useEffect, useMemo, useState } from 'react';
import { Search, X, BookOpen, Plus, SlidersHorizontal, ChevronDown, LayoutGrid } from 'lucide-react';
import { FilterState, StudentUser } from '../types/index.ts';
import { MATERIAL_TYPE_LABELS } from '../data/seedData.ts';
import { getAvailableProgramsForFilter } from '../lib/resourceService.ts';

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
  onOpenApps?: () => void;
  pageTitle?: string;
  pageSubtitle?: string;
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
  onOpenApps,
  pageTitle,
  pageSubtitle,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const filterContainerRef = useRef<HTMLDivElement>(null);
  const availablePrograms = useMemo(() => getAvailableProgramsForFilter(), []);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  // Keyboard shortcut '/' to focus search, 'Escape' to close filter panel
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && isFiltersOpen) {
        setIsFiltersOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFiltersOpen]);

  // Close filter panel when clicking outside
  useEffect(() => {
    if (!isFiltersOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        filterContainerRef.current &&
        !filterContainerRef.current.contains(e.target as Node)
      ) {
        setIsFiltersOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isFiltersOpen]);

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
    Boolean(filters.semesterNumber) && filters.semesterNumber !== 'all',
    filters.sortBy !== 'latest'
  ].filter(Boolean).length;

  const hasActiveFilters = Boolean(filters.searchQuery) || activeDropdownFilterCount > 0;

  return (
    <section className="mb-5 sm:mb-6 font-outfit" ref={filterContainerRef}>
      {/* Study Library Header */}
      <div className="mb-4 flex items-start sm:items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {pageTitle || 'Study Library'}
            </h1>
            <span className="sm:hidden text-[11px] font-mono text-cyan-300/85 tabular-nums">
              {totalCount} {totalCount === 1 ? 'doc' : 'docs'}
            </span>
          </div>
          <p className="text-xs text-white/55 mt-0.5 leading-relaxed">
            {pageSubtitle ||
              (canUpload
                ? 'Browse, preview, download, and upload peer-shared study materials.'
                : 'Browse, preview, and download study materials. Sign in to upload your own notes.')}
          </p>
        </div>

        {onOpenApps && (
          <a
            href="/apps"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onOpenApps();
            }}
            className="hidden sm:inline-flex items-center gap-2 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-cyan-400/15 border border-white/15 hover:border-cyan-400/45 text-xs font-semibold text-white/85 hover:text-cyan-200 transition-all cursor-pointer shrink-0 whitespace-nowrap"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span>Apps &amp; PDF Editor</span>
          </a>
        )}
      </div>

      {/* Plus Upload Button + Primary Search Bar + Filters Button */}
      <div className="relative w-full">
        <div className="flex items-center gap-2 sm:gap-2.5">
          {onUploadMaterial && (
            <button
              type="button"
              onClick={onUploadMaterial}
              title={canUpload ? 'Add or upload material' : 'Sign in to add or upload material'}
              aria-label={canUpload ? 'Add or upload material' : 'Sign in to add or upload material'}
              className={`min-h-[44px] sm:min-h-[48px] w-[44px] sm:w-[48px] rounded-2xl flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-95 ${
                canUpload
                  ? 'bg-[#00f0ff] hover:bg-[#00f0ff]/90 text-black shadow-[0_0_20px_rgba(0,240,255,0.25)]'
                  : 'bg-white/5 hover:bg-white/10 border border-white/15 text-cyan-300 hover:text-cyan-200 shadow-lg backdrop-blur-md'
              }`}
            >
              <Plus className="w-5 h-5" />
            </button>
          )}

          <div className="relative flex-1 min-w-0 flex items-center">
            <Search className="w-4 sm:w-5 h-4 sm:h-5 text-white/40 absolute left-3.5 sm:left-4 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={filters.searchQuery}
              onChange={(e) => setFilters(prev => ({ ...prev, searchQuery: e.target.value }))}
              placeholder="Search courses, titles, programs, or uploaders..."
              className="w-full min-h-[44px] sm:min-h-[48px] pl-10 sm:pl-11 pr-10 sm:pr-14 py-2.5 sm:py-3 text-xs sm:text-sm bg-white/5 border border-white/15 rounded-2xl shadow-lg text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#00f0ff]/50 focus:border-[#00f0ff] transition-all backdrop-blur-md"
            />
            {filters.searchQuery ? (
              <button
                type="button"
                onClick={() => setFilters(prev => ({ ...prev, searchQuery: '' }))}
                aria-label="Clear search"
                className="absolute right-2.5 w-8 h-8 flex items-center justify-center text-white/50 hover:text-white cursor-pointer rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-block absolute right-3.5 px-2 py-0.5 text-[11px] font-jetbrains font-medium text-white/40 bg-white/5 rounded border border-white/15">
                /
              </kbd>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsFiltersOpen(prev => !prev)}
            aria-expanded={isFiltersOpen}
            aria-label="Toggle study library filters"
            className={`min-h-[44px] sm:min-h-[48px] px-3.5 sm:px-4 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer shrink-0 shadow-lg backdrop-blur-md active:scale-95 ${
              isFiltersOpen || activeDropdownFilterCount > 0
                ? 'bg-cyan-400/15 border-cyan-400/45 text-cyan-200'
                : 'bg-white/5 hover:bg-white/10 border-white/15 text-white/85 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="hidden xs:inline sm:inline">Filters</span>
            {activeDropdownFilterCount > 0 && (
              <span className="text-[11px] font-mono font-bold text-cyan-300 tabular-nums">
                ({activeDropdownFilterCount})
              </span>
            )}
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                isFiltersOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {/* Collapsible Filter Panel (opened via the Filters button beside search bar) */}
        {isFiltersOpen && (
          <div className="mt-2.5 glass-card p-3.5 sm:p-4 shadow-2xl border border-white/15 animate-in fade-in slide-in-from-top-1 duration-150">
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

              {/* Sort Order */}
              <select
                value={filters.sortBy}
                onChange={(e) => setFilters(prev => ({ ...prev, sortBy: e.target.value as any }))}
                aria-label="Sort Materials"
                className="w-full sm:w-auto min-w-0 min-h-[42px] sm:min-h-0 text-xs font-medium text-white/80 bg-white/5 border border-white/15 rounded-xl px-2.5 sm:px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-1 focus:ring-[#00f0ff] cursor-pointer truncate"
              >
                <option value="latest" className="bg-stone-900 text-white">Newest First</option>
                <option value="popular" className="bg-stone-900 text-white">Most Downloaded</option>
                <option value="pages" className="bg-stone-900 text-white">Page Count</option>
              </select>
            </div>

            <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-white/50">
                <BookOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="tabular-nums font-mono text-white/80 text-[11px] sm:text-xs">
                  {totalCount} {totalCount === 1 ? 'document' : 'documents'} found
                </span>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs font-semibold text-cyan-400 hover:text-white underline cursor-pointer py-0.5"
                >
                  Clear all filters
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
