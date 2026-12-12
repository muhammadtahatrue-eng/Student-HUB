import React, { useState } from 'react';
import {
  Home,
  BookOpen,
  User as UserIcon,
  Compass,
  GraduationCap,
  PanelLeftClose,
  ChevronRight,
  MessageSquare,
  KeyRound,
  LayoutGrid
} from 'lucide-react';
import { StudentUser, FilterState, SupabaseConfig } from '../types/index.ts';
import { isAdminAccount } from '../lib/profileService.ts';
import { useScreenLayout } from '../lib/useScreenLayout.ts';

interface VerticalTaskbarProps {
  currentTab: 'landing' | 'browse' | 'apps' | 'explore' | 'program' | 'university' | 'forum';
  setCurrentTab: (tab: any) => void;
  filters?: FilterState;
  setFilters?: React.Dispatch<React.SetStateAction<FilterState>>;
  user: StudentUser | null;
  onOpenMyProgram: () => void;
  onOpenMyUniversity?: () => void;
  onOpenExplore: () => void;
  onOpenAuthModal: (mode?: 'signin' | 'signup' | 'settings' | 'profile') => void;
  onOpenAiConnector?: () => void;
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
  onOpenAiConnector,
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

  // Switch to a full bottom dock on ALL mobile viewports (portrait phones + short landscape)
  // so main views get 100% full width on mobile with zero left-gutter cramping.
  const isBottomDock = screenLayout.isMobile;
  const density = screenLayout.density;

  if (isBottomDock) {
    const mobileItems: {
      id: string;
      label: string;
      icon: React.FC<{ className?: string }>;
      isActive: boolean;
      onClick: () => void;
    }[] = [
      {
        id: 'overview',
        label: 'Overview',
        icon: Home,
        isActive: currentTab === 'landing',
        onClick: () => setCurrentTab('landing')
      },
      {
        id: 'browse',
        label: 'Library',
        icon: BookOpen,
        isActive: currentTab === 'browse' && (!filters || filters.materialType === 'all'),
        onClick: () => {
          setCurrentTab('browse');
          if (setFilters) {
            setFilters(prev => ({ ...prev, materialType: 'all' }));
          }
        }
      },
      {
        id: 'apps',
        label: 'Apps',
        icon: LayoutGrid,
        isActive: currentTab === 'apps',
        onClick: () => setCurrentTab('apps')
      }
    ];

    if (isAdmin) {
      mobileItems.push(
        {
          id: 'program',
          label: 'Program',
          icon: GraduationCap,
          isActive: currentTab === 'program' || currentTab === 'university',
          onClick: onOpenMyProgram
        },
        {
          id: 'explore',
          label: 'Explore',
          icon: Compass,
          isActive: currentTab === 'explore',
          onClick: onOpenExplore
        },
        {
          id: 'forum',
          label: 'Forum',
          icon: MessageSquare,
          isActive: currentTab === 'forum',
          onClick: () => setCurrentTab('forum')
        }
      );
    }

    const accountLabel =
      user && !user.isGuest ? 'Profile' : 'Log In';

    return (
      <nav
        aria-label="Mobile Taskbar"
        className={`fixed z-40 left-2.5 right-2.5 mx-auto max-w-md bg-[#0b0d14]/94 border border-white/15 shadow-[0_10px_35px_rgba(0,0,0,0.88)] backdrop-blur-2xl flex items-center justify-around gap-1 font-outfit select-none ${
          screenLayout.isShortLandscape
            ? 'bottom-2 rounded-xl p-1'
            : 'bottom-[max(0.5rem,env(safe-area-inset-bottom))] rounded-2xl p-1.5'
        }`}
      >
        {mobileItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`min-w-0 flex-1 min-h-[44px] flex items-center justify-center rounded-xl transition-all cursor-pointer active:scale-95 ${
                screenLayout.isShortLandscape
                  ? 'flex-row gap-1.5 px-2 py-1.5'
                  : 'flex-col py-1.5 px-1'
              } ${
                item.isActive
                  ? 'bg-cyan-400/15 text-[#00f0ff] font-bold'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              <Icon
                className={`shrink-0 ${
                  screenLayout.isShortLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4 mb-0.5'
                }`}
              />
              <span className="truncate max-w-full text-[11px] leading-tight tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onOpenAuthModal(user && !user.isGuest ? 'profile' : 'signin')}
          className={`min-w-0 flex-1 min-h-[44px] flex items-center justify-center rounded-xl transition-all cursor-pointer active:scale-95 text-white/75 hover:text-white ${
            screenLayout.isShortLandscape
              ? 'flex-row gap-1.5 px-2 py-1.5'
              : 'flex-col py-1.5 px-1'
          }`}
        >
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name || 'Student'}
              className={`rounded-full object-cover border border-cyan-400/70 shrink-0 ${
                screenLayout.isShortLandscape ? 'w-4 h-4' : 'w-4 h-4 mb-0.5'
              }`}
            />
          ) : (
            <UserIcon
              className={`shrink-0 ${
                screenLayout.isShortLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4 mb-0.5'
              }`}
            />
          )}
          <span className="truncate max-w-full text-[11px] leading-tight tracking-tight whitespace-nowrap">
            {accountLabel}
          </span>
        </button>
      </nav>
    );
  }

  // Tablet & Desktop floating left vertical taskbar
  const asidePositionClass = `fixed top-1/2 -translate-y-1/2 z-40 font-outfit select-none transition-transform duration-200 ${
    density === 'balanced' ? 'left-2.5 md:left-3.5' : 'left-3 md:left-4'
  }`;

  const containerLayoutClass =
    'flex-col items-center gap-1.5 p-1.5 rounded-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto no-scrollbar';

  const buttonSizeClass =
    density === 'balanced'
      ? 'w-12 min-h-[42px] px-1 py-1 rounded-xl flex-col gap-0.5'
      : 'w-14 min-h-[46px] px-1 py-1.5 rounded-xl flex-col gap-1';

  const iconSizeClass = density === 'balanced' ? 'w-4 h-4' : 'w-[18px] h-[18px]';
  const labelTextClass =
    density === 'balanced'
      ? 'text-[9px] leading-none tracking-tight whitespace-nowrap'
      : 'text-[10px] leading-none tracking-tight whitespace-nowrap';
  const dividerClass = 'w-6 h-px bg-white/10 my-0.5 shrink-0';
  const tooltipClass =
    'pointer-events-none absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-[#0d1117] text-white text-[11px] font-medium font-outfit rounded-md border border-white/12 shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-50';

  if (isMinimized) {
    return (
      <aside
        aria-label="Vertical Taskbar (Minimized)"
        className="fixed left-3 top-1/2 -translate-y-1/2 z-40 font-outfit select-none"
      >
        <div className="glass-nav border border-white/15 hover:border-[#00f0ff]/40 rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.85)] p-1.5 flex flex-col items-center gap-1.5 transition-all">
          <button
            type="button"
            onClick={toggleMinimized}
            aria-label="Maximize taskbar"
            title="Maximize taskbar"
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#00f0ff]/15 hover:bg-[#00f0ff]/30 text-[#00f0ff] transition-colors cursor-pointer active:scale-95 relative group"
          >
            <ChevronRight className="w-4 h-4" />
            <span className={tooltipClass}>Expand Taskbar</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('landing')}
            aria-label="Overview"
            title="Overview"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer relative group ${
              currentTab === 'landing'
                ? 'bg-[#00f0ff] text-black'
                : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
          >
            <Home className="w-4 h-4" />
            <span className={tooltipClass}>Overview</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCurrentTab('browse');
              if (setFilters) {
                setFilters(prev => ({ ...prev, materialType: 'all' }));
              }
            }}
            aria-label="Study Library"
            title="Study Library"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer relative group ${
              currentTab === 'browse'
                ? 'bg-[#00f0ff] text-black'
                : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span className={tooltipClass}>Study Library</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('apps')}
            aria-label="Apps"
            title="Apps & PDF Editor"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer relative group ${
              currentTab === 'apps'
                ? 'bg-[#00f0ff] text-black'
                : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span className={tooltipClass}>Apps &amp; PDF Editor</span>
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside aria-label="Taskbar" className={asidePositionClass}>
      <div
        className={`glass-nav border border-white/15 shadow-[0_12px_40px_rgba(0,0,0,0.85),0_0_25px_rgba(0,240,255,0.08)] flex ${containerLayoutClass}`}
      >
        <button
          type="button"
          onClick={toggleMinimized}
          aria-label="Minimize sidebar"
          title="Minimize sidebar"
          className="w-10 h-8 rounded-lg flex items-center justify-center text-white/50 hover:text-[#00f0ff] hover:bg-white/10 transition-colors cursor-pointer relative group active:scale-95 shrink-0"
        >
          <PanelLeftClose className="w-4 h-4" />
          <span className={tooltipClass}>Minimize Taskbar</span>
        </button>

        <div className={dividerClass} />

        <button
          type="button"
          onClick={() => setCurrentTab('landing')}
          aria-label="Overview"
          className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 shrink-0 ${
            currentTab === 'landing'
              ? 'bg-[#00f0ff] text-black font-bold shadow-[0_0_18px_rgba(0,240,255,0.45)]'
              : 'text-white/65 hover:text-white hover:bg-white/10'
          }`}
        >
          <Home className={iconSizeClass} />
          <span className={labelTextClass}>Home</span>
          <span className={tooltipClass}>Overview</span>
        </button>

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
              ? 'bg-[#00f0ff] text-black font-bold shadow-[0_0_18px_rgba(0,240,255,0.45)]'
              : 'text-white/65 hover:text-white hover:bg-white/10'
          }`}
        >
          <BookOpen className={iconSizeClass} />
          <span className={labelTextClass}>Library</span>
          <span className={tooltipClass}>Study Library</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('apps')}
          aria-label="Apps"
          className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 shrink-0 ${
            currentTab === 'apps'
              ? 'bg-[#00f0ff] text-black font-bold shadow-[0_0_18px_rgba(0,240,255,0.45)]'
              : 'text-white/65 hover:text-white hover:bg-white/10'
          }`}
        >
          <LayoutGrid className={iconSizeClass} />
          <span className={labelTextClass}>Apps</span>
          <span className={tooltipClass}>Apps &amp; PDF Editor</span>
        </button>

        {isAdmin && (
          <>
            <button
              type="button"
              onClick={onOpenMyProgram}
              aria-label="My Program"
              className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 shrink-0 ${
                currentTab === 'program' || currentTab === 'university'
                  ? 'bg-[#00f0ff] text-black font-bold shadow-[0_0_18px_rgba(0,240,255,0.45)]'
                  : 'text-white/65 hover:text-white hover:bg-white/10'
              }`}
            >
              <GraduationCap className={iconSizeClass} />
              <span className={labelTextClass}>Program</span>
              <span className={tooltipClass}>
                {user?.program ? `My Program: ${user.program}` : 'Set My Program'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenExplore}
              aria-label="Explore Programs"
              className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 shrink-0 ${
                currentTab === 'explore'
                  ? 'bg-[#00f0ff] text-black font-bold shadow-[0_0_18px_rgba(0,240,255,0.45)]'
                  : 'text-white/65 hover:text-white hover:bg-white/10'
              }`}
            >
              <Compass className={iconSizeClass} />
              <span className={labelTextClass}>Explore</span>
              <span className={tooltipClass}>Explore Programs</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentTab('forum')}
              aria-label="Forum"
              className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 shrink-0 ${
                currentTab === 'forum'
                  ? 'bg-[#00f0ff] text-black font-bold shadow-[0_0_18px_rgba(0,240,255,0.45)]'
                  : 'text-white/65 hover:text-white hover:bg-white/10'
              }`}
            >
              <MessageSquare className={iconSizeClass} />
              <span className={labelTextClass}>Forum</span>
              <span className={tooltipClass}>Public Forum</span>
            </button>
          </>
        )}

        <div className={dividerClass} />

        {user && !user.isGuest && onOpenAiConnector && (
          <button
            type="button"
            onClick={onOpenAiConnector}
            aria-label="AI Connector & API"
            className={`${buttonSizeClass} flex items-center justify-center transition-colors duration-150 cursor-pointer relative group active:scale-95 text-white/65 hover:text-cyan-300 hover:bg-white/10 shrink-0`}
          >
            <KeyRound className={iconSizeClass} />
            <span className={labelTextClass}>API</span>
            <span className={tooltipClass}>AI Connector &amp; API</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenAuthModal(user && !user.isGuest ? 'profile' : 'signin')}
          aria-label="User Profile & Settings"
          className={`${buttonSizeClass} flex items-center justify-center transition-all duration-200 cursor-pointer relative group active:scale-95 text-white/65 hover:text-white hover:bg-white/10 shrink-0`}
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
          <span className={labelTextClass}>
            {user && !user.isGuest ? 'Profile' : 'Log In'}
          </span>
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
