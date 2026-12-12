import React, { useRef, useEffect, useMemo, useState } from 'react';
import { Search, X, Plus, SlidersHorizontal, ChevronDown, LayoutGrid } from 'lucide-react';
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
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === '/' && targetTag !== 'INPUT' && targetTag !== 'TEXTAREA' && targetTag !== 'SELECT') {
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
    setFilters(prev => ({ ...prev, subject: subj === 'All Subjects' || subj === 'All' ? 'all' : subj }));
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

  const subjectChipList = useMemo(() => {
    const subjects = availableSubjects.filter(s => s && s !== 'All Subjects');
    return ['All', ...subjects];
  }, [availableSubjects]);

  return (
    <section className="mb-6 font-outfit" ref={filterContainerRef}>
      {/* Study Library Header */}
      <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[clamp(28px,3.4vw,40px)] font-semibold tracking-[-0.03em] leading-[1.1] text-[#EEF3FA]">
            {pageTitle || 'Study Library'}
          </h1>
          <p className="mt-2 text-[15px] text-[#8C9BB3] max-w-[56ch]">
            {pageSubtitle ||
              (canUpload
                ? 'Browse, preview, download and upload peer-shared study materials.'
                : 'Browse, preview and download notes and past papers shared by other students.')}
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
            className="hidden sm:inline-flex items-center gap-2 h-9 px-3.5 rounded-[10px] border border-white/[0.16] bg-transparent hover:bg-[#162033] text-[14px] font-medium text-[#EEF3FA] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <LayoutGrid className="w-4 h-4 text-[#8C9BB3]" />
            <span>Apps &amp; PDF editor</span>
          </a>
        )}
      </div>

      {/* Primary Search Bar + Filters Button + Upload CTA */}
      <div className="relative w-full">
        <div className={`flex flex-wrap items-center gap-3 ${isFiltersOpen ? 'mb-4' : 'mb-2'}`}>
          <label className="flex-1 basis-[240px] min-w-0 flex items-center gap-2.5 h-12 px-4 rounded-[12px] bg-[#101826] border border-white/[0.08] focus-within:border-[#38E1F2] text-[#8C9BB3] transition-colors">
            <Search className="w-[18px] h-[18px] shrink-0" />
            <input
              ref={searchInputRef}
              type="search"
              value={filters.searchQuery}
              onChange={(e) => setFilters(prev => ({ ...prev, searchQuery: e.target.value }))}
              placeholder="Search by course, title or uploader"
              aria-label="Search materials"
              className="flex-1 min-w-0 bg-transparent border-0 text-[15px] text-[#EEF3FA] placeholder:text-[#8C9BB3] focus:outline-none"
            />
            {filters.searchQuery ? (
              <button
                type="button"
                onClick={() => setFilters(prev => ({ ...prev, searchQuery: '' }))}
                aria-label="Clear search"
                className="w-8 h-8 flex items-center justify-center text-[#8C9BB3] hover:text-[#EEF3FA] cursor-pointer rounded-[8px]"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-block text-[13px] text-[#8C9BB3] border border-white/[0.16] rounded-[6px] px-[7px] py-[1px]">
                /
              </kbd>
            )}
          </label>

          <button
            type="button"
            onClick={() => setIsFiltersOpen(prev => !prev)}
            aria-expanded={isFiltersOpen}
            aria-label="Toggle study library filters"
            className={`h-11 px-4 rounded-[10px] border text-[15px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
              isFiltersOpen || activeDropdownFilterCount > 0
                ? 'bg-[#162033] border-white/[0.16] text-[#EEF3FA]'
                : 'bg-transparent hover:bg-[#162033] border-white/[0.16] text-[#EEF3FA]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 text-[#8C9BB3] shrink-0" />
            <span>Filters</span>
            {activeDropdownFilterCount > 0 && (
              <span className="num text-[13px] text-[#8C9BB3]">
                ({activeDropdownFilterCount})
              </span>
            )}
            <ChevronDown
              className={`w-4 h-4 text-[#8C9BB3] transition-transform duration-150 ${
                isFiltersOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {onUploadMaterial && (
            <button
              type="button"
              onClick={onUploadMaterial}
              className="h-11 px-5 rounded-[10px] bg-[#38E1F2] hover:brightness-105 text-[#04222A] text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Upload notes</span>
            </button>
          )}
        </div>

        {/* Collapsible Filter Panel */}
        {isFiltersOpen && (
          <div className="mb-6 rounded-[14px] bg-[#101826] border border-white/[0.08] p-4 space-y-4">
            {/* Subject Filter Chips */}
            <div className="space-y-2">
              <div className="text-[13px] font-medium text-[#8C9BB3]">Subject</div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Subject">
                {subjectChipList.map((subj) => {
                  const isSelected =
                    subj === 'All' ? filters.subject === 'all' : filters.subject === subj;
                  return (
                    <button
                      key={subj}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSubjectSelect(subj)}
                      className={`h-9 px-3.5 rounded-[8px] border text-[14px] font-medium transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#EEF3FA] border-[#EEF3FA] text-[#0A1019]'
                          : 'bg-[#162033] border-white/[0.08] text-[#8C9BB3] hover:text-[#EEF3FA] hover:border-white/[0.16]'
                      }`}
                    >
                      {subj}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 min-w-0">
              <select
                value={filters.programId || 'all'}
                onChange={(e) => setFilters(prev => ({ ...prev, programId: e.target.value }))}
                aria-label="Filter by Degree Program"
                className="w-full min-w-0 min-h-[44px] text-[14px] text-[#EEF3FA] bg-[#162033] border border-white/[0.08] rounded-[10px] px-3 focus:outline-none focus:border-[#38E1F2] cursor-pointer"
              >
                <option value="all">All degree programs</option>
                {availablePrograms.map(prog => (
                  <option key={prog.id} value={prog.id}>
                    {prog.name}
                  </option>
                ))}
              </select>

              <select
                value={filters.semesterNumber || 'all'}
                onChange={(e) => setFilters(prev => ({ ...prev, semesterNumber: e.target.value }))}
                aria-label="Filter by Semester"
                className="w-full min-w-0 min-h-[44px] text-[14px] text-[#EEF3FA] bg-[#162033] border border-white/[0.08] rounded-[10px] px-3 focus:outline-none focus:border-[#38E1F2] cursor-pointer"
              >
                <option value="all">All semesters</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                  <option key={s} value={String(s)}>
                    Semester {s}
                  </option>
                ))}
              </select>

              {availableCourses.length > 0 && (
                <select
                  value={filters.courseCode}
                  onChange={(e) => setFilters(prev => ({ ...prev, courseCode: e.target.value }))}
                  aria-label="Filter by Course"
                  className="w-full min-w-0 min-h-[44px] text-[14px] text-[#EEF3FA] bg-[#162033] border border-white/[0.08] rounded-[10px] px-3 focus:outline-none focus:border-[#38E1F2] cursor-pointer"
                >
                  <option value="all">All courses</option>
                  {availableCourses.map(course => (
                    <option key={course} value={course}>
                      {course}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={filters.materialType}
                onChange={(e) => setFilters(prev => ({ ...prev, materialType: e.target.value }))}
                aria-label="Filter by Resource Type"
                className="w-full min-w-0 min-h-[44px] text-[14px] text-[#EEF3FA] bg-[#162033] border border-white/[0.08] rounded-[10px] px-3 focus:outline-none focus:border-[#38E1F2] cursor-pointer"
              >
                <option value="all">All types</option>
                {Object.entries(MATERIAL_TYPE_LABELS)
                  .filter(([k]) => k !== 'all')
                  .map(([key, info]) => (
                    <option key={key} value={key}>
                      {info.label}
                    </option>
                  ))}
              </select>

              {availableYears.length > 0 && (
                <select
                  value={filters.academicYear}
                  onChange={(e) => setFilters(prev => ({ ...prev, academicYear: e.target.value }))}
                  aria-label="Filter by Academic Year"
                  className="w-full min-w-0 min-h-[44px] text-[14px] text-[#EEF3FA] bg-[#162033] border border-white/[0.08] rounded-[10px] px-3 focus:outline-none focus:border-[#38E1F2] cursor-pointer"
                >
                  <option value="all">All years</option>
                  {availableYears.map(yr => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={filters.sortBy}
                onChange={(e) => setFilters(prev => ({ ...prev, sortBy: e.target.value as FilterState['sortBy'] }))}
                aria-label="Sort Materials"
                className="w-full min-w-0 min-h-[44px] text-[14px] text-[#EEF3FA] bg-[#162033] border border-white/[0.08] rounded-[10px] px-3 focus:outline-none focus:border-[#38E1F2] cursor-pointer"
              >
                <option value="latest">Newest first</option>
                <option value="popular">Most downloaded</option>
                <option value="pages">Page count</option>
              </select>
            </div>

            <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-[14px]">
              <span className="text-[#8C9BB3]">
                <span className="num text-[#EEF3FA]">{totalCount}</span>{' '}
                {totalCount === 1 ? 'material' : 'materials'} found
              </span>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-[14px] font-medium text-[#EEF3FA] hover:text-[#38E1F2] underline cursor-pointer py-1"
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
