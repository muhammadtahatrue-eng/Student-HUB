import React, { useState, useRef, useEffect } from 'react';
import {
  GraduationCap,
  Home,
  BookOpen,
  User as UserIcon,
  Settings,
  LogOut,
  Layers,
  Info,
  Shield
} from 'lucide-react';
import { SupabaseConfig, StudentUser } from '../types/index.ts';
import { useScreenLayout } from '../lib/useScreenLayout.ts';

interface NavbarProps {
  currentTab:
    | 'landing'
    | 'browse'
    | 'upload'
    | 'explore'
    | 'university'
    | 'program'
    | 'forum'
    | 'about'
    | 'products'
    | 'privacy';
  setCurrentTab: (tab: any) => void;
  supabaseConfig?: SupabaseConfig;
  onOpenSupabaseModal?: () => void;
  user: StudentUser | null;
  onOpenAuthModal: (mode?: 'signin' | 'signup' | 'settings' | 'profile') => void;
  onOpenCodeDrawer?: () => void;
  onSignOut?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  user,
  onOpenAuthModal,
  onSignOut,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const profileContainerRef = useRef<HTMLDivElement>(null);
  const screenLayout = useScreenLayout();

  const handleNavigateSection = (
    section: 'overview' | 'products' | 'about' | 'privacy'
  ) => {
    if (section === 'products') {
      setCurrentTab('products');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (section === 'about') {
      setCurrentTab('about');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (section === 'privacy') {
      setCurrentTab('privacy');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setCurrentTab('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Close floating account menu on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileContainerRef.current &&
        !profileContainerRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    };

    if (isMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isMenuOpen]);

  // Close menu on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMenuOpen) {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen]);

  // Track scroll position to dock navbar at top on home page and float as rounded pill on scroll
  useEffect(() => {
    let rafId: number | null = null;

    const updateScrollState = () => {
      const scrollY = Math.max(
        0,
        window.scrollY || document.documentElement.scrollTop || 0
      );
      setIsScrolled(scrollY > 24);
    };

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        updateScrollState();
        rafId = null;
      });
    };

    updateScrollState();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [currentTab]);

  const displayHandle = user?.username
    ? `@${user.username}`
    : user?.name || 'student';

  const isExpanded = isHovered || isMenuOpen;
  const isDockedAtTop = currentTab === 'landing' && !isScrolled;

  return (
    <>
      {/* Top Glass Navigation Header (Attached to top on home at scroll 0, floats with rounded edges on scroll) */}
      <header
        className={`sticky z-40 w-full font-outfit transition-all duration-300 ease-out ${
          isDockedAtTop ? 'top-0 px-0' : 'top-2 sm:top-4 px-3 sm:px-6'
        }`}
      >
        <nav
          className={`mx-auto w-full backdrop-blur-xl transition-all duration-300 ease-out ${
            isDockedAtTop
              ? 'max-w-full bg-black/75 rounded-none px-4 sm:px-8 lg:px-12 xl:px-16 py-3 sm:py-3.5 border-b border-white/10 shadow-lg'
              : 'max-w-[min(94vw,1520px)] bg-black/65 rounded-2xl sm:rounded-full px-3.5 sm:px-7 py-2 sm:py-3 border border-white/10 shadow-2xl'
          }`}
        >
          <div className="w-full flex items-center justify-between gap-3 sm:gap-6">
          {/* Left Side: Brand Lockup */}
          <div className="flex items-center shrink-0">
            <button
              onClick={() => handleNavigateSection('overview')}
              className="flex items-center gap-2 sm:gap-2.5 cursor-pointer text-left focus:outline-none group shrink-0"
            >
              <div className="w-7 h-7 sm:w-8 sm:h-8 bg-white rounded-lg flex items-center justify-center transition-transform group-hover:scale-105 shrink-0">
                <GraduationCap className="w-4 h-4 text-black" />
              </div>
              <span className="text-base sm:text-xl font-bold tracking-tighter uppercase text-white group-hover:text-white/90">
                Xeusar
              </span>
            </button>
          </div>

          {/* Center: Desktop Navigation Buttons (Balanced & scaled dynamically by screen width/ratio) */}
          <div
            className={`hidden md:flex flex-1 items-center justify-center font-medium text-white/70 whitespace-nowrap ${
              screenLayout.width >= 1680
                ? 'gap-8 text-[15px]'
                : screenLayout.width >= 1320
                ? 'gap-5 text-sm'
                : screenLayout.width >= 960
                ? 'gap-3 text-sm'
                : 'gap-1.5 text-xs'
            }`}
          >
            {[
              {
                label: 'Overview',
                isActive: currentTab === 'landing',
                onClick: () => handleNavigateSection('overview')
              },
              {
                label: 'Study Library',
                isActive: currentTab === 'browse',
                onClick: () => setCurrentTab('browse')
              },
              {
                label: 'Products',
                isActive: currentTab === 'products',
                onClick: () => handleNavigateSection('products')
              },
              {
                label: 'About Us',
                isActive: currentTab === 'about',
                onClick: () => handleNavigateSection('about')
              },
              {
                label: 'Privacy Policy',
                isActive: currentTab === 'privacy',
                onClick: () => handleNavigateSection('privacy')
              }
            ].map((navItem) => (
              <button
                key={navItem.label}
                type="button"
                onClick={navItem.onClick}
                className={`rounded-full transition-colors cursor-pointer ${
                  screenLayout.width >= 1680
                    ? 'px-4 py-1.5'
                    : screenLayout.width >= 960
                    ? 'px-3 py-1.5'
                    : 'px-2.5 py-1'
                } ${
                  navItem.isActive
                    ? 'text-white font-semibold bg-white/10'
                    : 'hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {navItem.label}
              </button>
            ))}
          </div>

          {/* Right Side: Auth Actions (when logged out) or Crisp Sliding Profile Pill (when logged in) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {!user || user.isGuest ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuthModal('signin')}
                  className={`font-medium text-white/75 hover:text-white rounded-full hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap ${
                    screenLayout.isUltraNarrow ? 'text-[11px] px-2 py-1' : 'text-xs px-2.5 sm:px-3.5 py-1.5'
                  }`}
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuthModal('signup')}
                  className={`bg-white text-black font-semibold rounded-full hover:bg-white/90 transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)] cursor-pointer whitespace-nowrap ${
                    screenLayout.isUltraNarrow ? 'text-[11px] px-3 py-1.5' : 'text-xs px-3.5 sm:px-4 py-1.5 sm:py-2'
                  }`}
                >
                  Sign Up
                </button>
              </>
            ) : (
              <div
                ref={profileContainerRef}
                className="relative flex items-center justify-end"
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
              >
                {/* Crisp Sliding Profile & Username Pill Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMenuOpen((prev) => !prev);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={isMenuOpen}
                  aria-label={`User profile for ${displayHandle}. Click to open account options.`}
                  className={`group/profile relative h-9 rounded-full flex items-center pl-0.5 overflow-hidden cursor-pointer select-none border transition-[background-color,border-color,box-shadow,padding] duration-200 ease-out ${
                    isExpanded
                      ? 'bg-[#0d1017] border-cyan-400/70 shadow-[0_0_18px_rgba(0,240,255,0.28)] pr-3'
                      : 'bg-black/70 border-white/20 hover:border-white/40 shadow-[0_2px_10px_rgba(0,0,0,0.5)] pr-0.5'
                  }`}
                >
                  {/* User Profile Avatar: stays 1:1 pixel sharp without fractional scaling */}
                  <div
                    className={`w-8 h-8 rounded-full overflow-hidden shrink-0 flex items-center justify-center border transition-colors duration-200 ${
                      isExpanded ? 'border-cyan-400/60' : 'border-transparent'
                    }`}
                  >
                    {user?.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name || 'Student'}
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-gradient-to-tr from-cyan-500/25 to-blue-500/25 text-cyan-300 font-bold flex items-center justify-center text-xs">
                        {(user?.name || 'S').charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>

                  {/* Crisp Sliding Username Reveal */}
                  <div
                    className={`overflow-hidden flex items-center transition-[max-width,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      isExpanded ? 'max-w-[160px] opacity-100' : 'max-w-0 opacity-0'
                    }`}
                  >
                    <span
                      className={`pl-2 text-cyan-300 text-xs font-mono font-medium whitespace-nowrap tracking-tight max-w-[148px] truncate transition-transform duration-200 ease-out ${
                        isExpanded ? 'translate-x-0' : '-translate-x-1.5'
                      }`}
                    >
                      {displayHandle}
                    </span>
                  </div>
                </button>

                {/* Floating Option Window (My Profile, Settings & Logout) */}
                {isMenuOpen && (
                  <div
                    className="absolute right-0 top-full mt-2.5 w-48 rounded-2xl bg-[#0b0e14] border border-white/15 shadow-[0_14px_40px_rgba(0,0,0,0.92)] p-1.5 z-50 origin-top-right animate-in fade-in slide-in-from-top-1 duration-150"
                    role="menu"
                    aria-label="Account options"
                  >
                    {/* User Identity Header inside Option Window */}
                    <div className="px-3 py-2 border-b border-white/10 mb-1 flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-full overflow-hidden shrink-0 border border-cyan-400/40 flex items-center justify-center bg-cyan-500/10">
                        {user?.avatarUrl ? (
                          <img
                            src={user.avatarUrl}
                            alt={user.name || 'Student'}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[10px] font-bold text-cyan-300">
                            {(user?.name || 'S').charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-white truncate">
                          {user?.name || 'Student'}
                        </p>
                        <p className="text-[10px] font-mono text-cyan-300/80 truncate">
                          {displayHandle}
                        </p>
                      </div>
                    </div>

                    {/* Option 1: My Profile */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMenuOpen(false);
                        setIsHovered(false);
                        onOpenAuthModal('profile');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-white/85 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer text-left group"
                      role="menuitem"
                    >
                      <UserIcon className="w-3.5 h-3.5 text-white/60 group-hover:text-cyan-400 transition-colors shrink-0" />
                      <span className="font-medium">My Profile</span>
                    </button>

                    {/* Option 2: Settings */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMenuOpen(false);
                        setIsHovered(false);
                        onOpenAuthModal('settings');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-white/85 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer text-left group"
                      role="menuitem"
                    >
                      <Settings className="w-3.5 h-3.5 text-white/60 group-hover:text-cyan-400 transition-colors shrink-0" />
                      <span className="font-medium">Settings</span>
                    </button>

                    {/* Option 3: Logout */}
                    {onSignOut && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsMenuOpen(false);
                          setIsHovered(false);
                          onSignOut();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-rose-300/85 hover:text-rose-200 hover:bg-rose-500/10 rounded-xl transition-all cursor-pointer text-left group"
                        role="menuitem"
                      >
                        <LogOut className="w-3.5 h-3.5 text-rose-400/80 group-hover:text-rose-400 transition-colors shrink-0" />
                        <span className="font-medium">Logout</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
          </div>
        </nav>
      </header>

      {/* Mobile Floating Bottom Navigation Dock (Adapts layout & button scale to device screen ratio) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className={`md:hidden fixed z-40 bg-[#0c0d14]/92 border border-white/15 shadow-[0_10px_35px_rgba(0,0,0,0.85)] backdrop-blur-2xl flex items-center justify-around gap-0.5 ${
          screenLayout.isShortLandscape
            ? 'bottom-2 inset-x-4 rounded-xl p-1'
            : screenLayout.isUltraNarrow
            ? 'bottom-2 inset-x-2 rounded-2xl p-1'
            : 'bottom-3 inset-x-3 rounded-2xl p-1.5'
        }`}
      >
        {[
          {
            id: 'overview',
            label: 'Overview',
            icon: Home,
            isActive: currentTab === 'landing',
            onClick: () => handleNavigateSection('overview')
          },
          {
            id: 'browse',
            label: 'Library',
            icon: BookOpen,
            isActive: currentTab === 'browse',
            onClick: () => setCurrentTab('browse')
          },
          {
            id: 'products',
            label: 'Products',
            icon: Layers,
            isActive: currentTab === 'products',
            onClick: () => handleNavigateSection('products')
          },
          {
            id: 'about',
            label: screenLayout.width < 430 ? 'About' : 'About Us',
            icon: Info,
            isActive: currentTab === 'about',
            onClick: () => handleNavigateSection('about')
          },
          {
            id: 'privacy',
            label: screenLayout.width < 480 ? 'Privacy' : 'Privacy Policy',
            icon: Shield,
            isActive: currentTab === 'privacy',
            onClick: () => handleNavigateSection('privacy')
          }
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`min-w-0 flex-1 flex items-center justify-center rounded-xl transition-all cursor-pointer active:scale-95 ${
                screenLayout.isShortLandscape
                  ? 'flex-row gap-1.5 py-1.5 px-1.5'
                  : screenLayout.isUltraNarrow
                  ? 'flex-col py-1 px-0.5'
                  : 'flex-col py-1.5 px-1'
              } ${
                item.isActive
                  ? 'text-[#00f0ff] font-bold bg-white/10'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              <Icon
                className={`shrink-0 ${
                  screenLayout.isShortLandscape
                    ? 'w-3.5 h-3.5'
                    : screenLayout.isUltraNarrow
                    ? 'w-3.5 h-3.5 mb-0.5'
                    : 'w-4 h-4 mb-0.5'
                }`}
              />
              <span
                className={`truncate max-w-full tracking-tight ${
                  screenLayout.isUltraNarrow ? 'text-[9px]' : 'text-[10px]'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onOpenAuthModal('settings')}
          className={`min-w-0 flex-1 flex items-center justify-center rounded-xl transition-all cursor-pointer active:scale-95 text-cyan-300 font-semibold ${
            screenLayout.isShortLandscape
              ? 'flex-row gap-1.5 py-1.5 px-1.5'
              : screenLayout.isUltraNarrow
              ? 'flex-col py-1 px-0.5'
              : 'flex-col py-1.5 px-1'
          }`}
        >
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name || 'Student'}
              className={`rounded-full object-cover border border-cyan-400 shrink-0 ${
                screenLayout.isShortLandscape
                  ? 'w-3.5 h-3.5'
                  : screenLayout.isUltraNarrow
                  ? 'w-3.5 h-3.5 mb-0.5'
                  : 'w-4 h-4 mb-0.5'
              }`}
            />
          ) : (
            <Settings
              className={`shrink-0 ${
                screenLayout.isShortLandscape
                  ? 'w-3.5 h-3.5'
                  : screenLayout.isUltraNarrow
                  ? 'w-3.5 h-3.5 mb-0.5'
                  : 'w-4 h-4 mb-0.5'
              }`}
            />
          )}
          <span
            className={`truncate max-w-full tracking-tight ${
              screenLayout.isUltraNarrow ? 'text-[9px]' : 'text-[10px]'
            }`}
          >
            Settings
          </span>
        </button>
      </nav>
    </>
  );
};
