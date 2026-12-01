import React, { useState } from 'react';
import {
  Home,
  BookOpen,
  PlusCircle,
  User as UserIcon,
  Compass,
  GraduationCap,
  PanelLeftClose,
  ChevronRight,
  ChevronUp,
  MessageSquare
} from 'lucide-react';
import { StudentUser, FilterState, SupabaseConfig } from '../types/index.ts';
import { isAdminAccount } from '../lib/profileService.ts';
import { useScreenLayout } from '../lib/useScreenLayout.ts';

interface VerticalTaskbarProps {
  currentTab: 'landing' | 'browse' | 'upload' | 'explore' | 'program' | 'university' | 'forum';
  setCurrentTab: (tab: any) => void;
  filters?: FilterState;
  setFilters?: React.Dispatch<React.SetStateAction<FilterState>>;
  user: StudentUser | null;
  onOpenMyProgram: () => void;
  onOpenMyUniversity?: () => void;
  onOpenExplore: () => void;
  onOpenAuthModal: (mode?: 'signin' | 'signup' | 'settings' | 'profile') => void;
  onOpenCodeDrawer?: () => void;
  supabaseConfig?: SupabaseConfig;
  onOpenSupabaseModal?: () => void;
}

export const VerticalTaskbar: React.FC<VerticalTaskbarProps> = ({
  currentTab,
  setCurrentTab,
  filters,
  setFilters,
  user,
  onOpenMyProgram,
  onOpenExplore,
  onOpenAuthModal,
}) => {
  const isAdmin = isAdminAccount(user);
  const screenLayout = useScreenLayout();
  const [isMinimized, setIsMinimized] = useState<boolean>(() => {
    try {
      return localStorage.getItem('studyvault_taskbar_minimized') === 'true';
    } catch {
      return false;
    }
  });

  const toggleMinimized = () => {
    setIsMinimized(prev => {
      const next = !prev;
      try {
        localStorage.setItem('studyvault_taskbar_minimized', String(next));
      } catch {}
      return next;
    });
  };

  const isHorizontalDock = screenLayout.isShortLandscape;
  const density = screenLayout.density;

  // Dynamic sizing classes scaled to the current device screen ratio & viewport density
  const asidePositionClass = isHorizontalDock
    ? 'fixed bottom-2.5 left-1/2 -translate-x-1/2 z-40 font-outfit select-none max-w-[calc(100vw-1rem)]'
    : `fixed top-1/2 -translate-y-1/2 z-40 font-outfit select-none transition-transform duration-200 ${
        density === 'compact'
          ? 'left-2'
          : density === 'balanced'
          ? 'left-3.5'
          : 'left-5 md:left-6'
      }`;

  const containerLayoutClass = isHorizontalDock
    ? 'flex-row items-center gap-1.5 p-1.5 rounded-2xl overflow-x-auto no-scrollbar'
    : density === 'compact'
    ? 'flex-col items-center gap-1 p-1.5 rounded-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto no-scrollbar'
    : density === 'balanced'
    ? 'flex-col items-center gap-1.5 p-2 rounded-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto no-scrollbar'
    : 'flex-col items-center gap-2 p-2.5 rounded-3xl max-h-[calc(100dvh-2rem)] overflow-y-auto no-scrollbar';

  const buttonSizeClass =
    isHorizontalDock || density === 'compact'
      ? 'w-8 h-8 rounded-xl'
      : density === 'balanced'
      ? 'w-9 h-9 rounded-xl'
      : 'w-10 h-10 rounded-full';

  const iconSizeClass =
    isHorizontalDock || density === 'compact'
      ? 'w-4 h-4'
      : density === 'balanced'
      ? 'w-4 h-4'
      : 'w-[18px] h-[18px]';

  const dividerClass = isHorizontalDock
    ? 'h-5 w-px bg-white/15 mx-0.5 shrink-0'
    : 'w-5 h-px bg-white/15 my-0.5 shrink-0';

  const tooltipPositionClass = isHorizontalDock
    ? 'bottom-full mb-2.5 left-1/2 -translate-x-1/2'
    : 'left-full ml-3 top-1/2 -translate-y-1/2';

  const tooltipClass = `pointer-events-none absolute ${tooltipPositionClass} px-2.5 py-1 bg-black/90 backdrop-blur-md text-white text-[11px] font-medium font-outfit rounded-lg border border-white/15 shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-50`;

  // Minimized collapsed state: Sleek mini handle with maximize button
  if (isMinimized) {
    return (
      <aside
        aria-label="Vertical Taskbar (Minimized)"
        className={
          isHorizontalDock
            ? 'fixed bottom-2.5 left-1/2 -translate-x-1/2 z-40 font-outfit select-none'
            : 'fixed left-2 sm:left-3 top-1/2 -translate-y-1/2 z-40 font-outfit select-none'
        }
      >
        <div
          className={`bg-black/80 backdrop-blur-2xl border border-white/20 hover:border-cyan-400/50 rounded-2xl shadow-2xl p-1.5 flex ${
            isHorizontalDock ? 'flex-row' : 'flex-col'
          } items-center gap-1.5 transition-all group`}
        >
          <button
            type="button"
            onClick={toggleMinimized}
            aria-label="Maximize taskbar"
            title="Maximize taskbar"
            className="w-8 h-8 rounded-xl flex items-center justify-center bg-cyan-400/10 hover:bg-cyan-400 text-cyan-300 hover:text-black transition-all cursor-pointer shadow-[0_0_15px_rgba(0,240,255,0.25)] active:scale-95 relative"
          >
            {isHorizontalDock ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
            <span className={tooltipClass}>Maximize Taskbar</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('landing')}
            aria-label="Overview"
            title="Back to Landing"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    );
  }

  // Maximized adaptive taskbar
  return (
    <aside aria-label="Taskbar" className={asidePositionClass}>
      <div
        className={`bg-black/75 backdrop-blur-2xl border border-white/15 shadow-2xl shadow-black/90 flex ${containerLayoutClass}`}
      >
        {/* Minimize Button */}
        <button
          type="button"
          onClick={toggleMinimized}
          aria-label="Minimize sidebar"
          title="Minimize sidebar"
          className={`${buttonSizeClass} flex items-center justify-center text-white/40 hover:text-cyan-300 hover:bg-white/10 transition-all cursor-pointer relative group active:scale-95 shrink-0`}
        >
          <PanelLeftClose className={iconSizeClass} />
          <span className={tooltipClass}>Minimize Taskbar</span>
        </button>

        <div className={dividerClass} />

        {/* Task 1: Overview (Landing page) */}
        <button
          type="button"
          onClick={() => setCurrentTab('landing')}
          aria-label="Overview"
          className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 shrink-0 ${
            currentTab === 'landing'
              ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,240,255,0.4)] font-bold'
              : 'text-white/60 hover:text-white hover:bg-white/10'
          }`}
        >
          <Home className={iconSizeClass} />
          <span className={tooltipClass}>Overview</span>
        </button>

        {/* Task 2: Study Library */}
        <button
          type="button"
          onClick={() => {
            setCurrentTab('browse');
            if (setFilters) {
              setFilters(prev => ({ ...prev, materialType: 'all' }));
            }
          }}
          aria-label="Study Library"
          className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 shrink-0 ${
            currentTab === 'browse' && (!filters || filters.materialType === 'all')
              ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,240,255,0.4)] font-bold'
              : 'text-white/60 hover:text-white hover:bg-white/10'
          }`}
        >
          <BookOpen className={iconSizeClass} />
          <span className={tooltipClass}>Study Library</span>
        </button>

        {/* Upload Material (Registered & Verified Users Only) */}
        {Boolean(user && !user.isGuest && (user.emailConfirmed || user.emailConfirmedAt)) && (
          <button
            type="button"
            onClick={() => setCurrentTab('upload')}
            aria-label="Upload Material"
            className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 shrink-0 ${
              currentTab === 'upload'
                ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,240,255,0.4)] font-bold'
                : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
          >
            <PlusCircle className={iconSizeClass} />
            <span className={tooltipClass}>Upload Material</span>
          </button>
        )}

        {isAdmin && (
          <>
            {/* Task 3: My Program (Admin Only) */}
            <button
              type="button"
              onClick={onOpenMyProgram}
              aria-label="My Program"
              className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 shrink-0 ${
                currentTab === 'program' || currentTab === 'university'
                  ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,240,255,0.4)] font-bold'
                  : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
            >
              <GraduationCap className={iconSizeClass} />
              <span className={tooltipClass}>
                {user?.program ? `My Program: ${user.program}` : 'Set My Program'}
              </span>
            </button>

            {/* Task 4: Explore Programs (Admin Only) */}
            <button
              type="button"
              onClick={onOpenExplore}
              aria-label="Explore Programs"
              className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 shrink-0 ${
                currentTab === 'explore'
                  ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,240,255,0.4)] font-bold'
                  : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
            >
              <Compass className={iconSizeClass} />
              <span className={tooltipClass}>Explore Programs</span>
            </button>

            {/* Task 5: Public Forum / Threads (Admin Only) */}
            <button
              type="button"
              onClick={() => setCurrentTab('forum')}
              aria-label="Forum"
              className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 shrink-0 ${
                currentTab === 'forum'
                  ? 'bg-cyan-400 text-black shadow-[0_0_15px_rgba(0,240,255,0.4)] font-bold'
                  : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
            >
              <MessageSquare className={iconSizeClass} />
              <span className={tooltipClass}>Public Forum</span>
            </button>
          </>
        )}

        {/* Gutter separator */}
        <div className={dividerClass} />

        {/* Student Profile & Settings */}
        <button
          type="button"
          onClick={() => onOpenAuthModal(user && !user.isGuest ? 'profile' : 'signin')}
          aria-label="User Profile & Settings"
          className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 text-white/60 hover:text-white hover:bg-white/10 shrink-0`}
        >
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name || 'Student'}
              className="w-5 h-5 rounded-lg object-cover border border-white/20"
            />
          ) : (
            <UserIcon className={iconSizeClass} />
          )}
          <span className={tooltipClass}>
            {user && !user.isGuest
              ? user.username
                ? `@${user.username}`
                : user.name
              : 'Log In / Sign Up'}
          </span>
        </button>
      </div>
    </aside>
  );
};
