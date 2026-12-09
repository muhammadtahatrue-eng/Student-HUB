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
  Shield,
  MoreHorizontal,
  X,
  ChevronRight,
  KeyRound
} from 'lucide-react';
import { SupabaseConfig, StudentUser } from '../types/index.ts';
import { useScreenLayout } from '../lib/useScreenLayout.ts';

interface NavbarProps {
  currentTab:
    | 'landing'
    | 'browse'
    | 'resource'
    | 'explore'
    | 'university'
    | 'program'
    | 'forum'
    | 'about'
    | 'products'
    | 'privacy';
  setCurrentTab: (tab: any) => void;
  onNavigatePath?: (path: string) => void;
  supabaseConfig?: SupabaseConfig;
  onOpenSupabaseModal?: () => void;
  user: StudentUser | null;
  onOpenAuthModal: (mode?: 'signin' | 'signup' | 'settings' | 'profile') => void;
  onOpenAiConnector?: () => void;
  onOpenCodeDrawer?: () => void;
  onSignOut?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  onNavigatePath,
  user,
  onOpenAuthModal,
  onOpenAiConnector,
  onSignOut,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const profileContainerRef = useRef<HTMLDivElement>(null);
  const screenLayout = useScreenLayout();

  const handleAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    path: string,
    fallback: () => void
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setIsMobileMoreOpen(false);
    if (onNavigatePath) {
      onNavigatePath(path);
    } else {
      fallback();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateSection = (
    section: 'overview' | 'products' | 'about' | 'privacy'
  ) => {
    setIsMobileMoreOpen(false);
    if (section === 'products') {
      if (onNavigatePath) onNavigatePath('/products');
      else setCurrentTab('products');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (section === 'about') {
      if (onNavigatePath) onNavigatePath('/about');
      else setCurrentTab('about');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (section === 'privacy') {
      if (onNavigatePath) onNavigatePath('/privacy');
      else setCurrentTab('privacy');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (onNavigatePath) onNavigatePath('/');
    else setCurrentTab('landing');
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

  // Close menus on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isMenuOpen) setIsMenuOpen(false);
        if (isMobileMoreOpen) setIsMobileMoreOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen, isMobileMoreOpen]);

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
  const isMoreRouteActive = currentTab === 'about' || currentTab === 'privacy';

  return (
    <>
      {/* Top Cyber-Glass Navigation Header (docks full-width at top, floats as rounded glass pill on scroll) */}
      <div
        className={`sticky z-40 w-full transition-all duration-300 font-outfit ${
          isScrolled ? 'top-3 px-3 sm:px-6' : 'top-0 px-0'
        }`}
      >
        <header
          className={`mx-auto transition-all duration-300 glass-nav ${
            isScrolled
              ? 'max-w-5xl rounded-full border border-white/15 shadow-[0_10px_35px_rgba(0,0,0,0.85),0_0_25px_rgba(0,240,255,0.08)] px-4 sm:px-6'
              : 'w-full border-b border-white/10 px-4 sm:px-6 lg:px-8'
          }`}
        >
          <nav className="mx-auto max-w-6xl w-full h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-6">
            {/* Zone 1: Glowing Brand Lockup */}
            <a
              href="/"
              onClick={(e) => handleAnchorClick(e, '/', () => handleNavigateSection('overview'))}
              className="flex items-center gap-2.5 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] rounded-full group shrink-0 whitespace-nowrap"
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#00f0ff] to-blue-600 shadow-[0_0_18px_rgba(0,240,255,0.45)] flex items-center justify-center transition-transform group-hover:scale-105 shrink-0">
                <GraduationCap className="w-4 h-4 text-black" />
              </div>
              <span className="font-display text-lg font-extrabold tracking-tight bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-transparent">
                Xeusar
              </span>
            </a>

            {/* Zone 2: Pill Nav Links */}
            <div className="hidden md:flex flex-1 items-center justify-center gap-1 lg:gap-1.5 text-xs lg:text-sm font-semibold whitespace-nowrap">
              {[
                {
                  label: 'Overview',
                  href: '/',
                  isActive: currentTab === 'landing',
                  onFallback: () => handleNavigateSection('overview')
                },
                {
                  label: 'Study Library',
                  href: '/library',
                  isActive: currentTab === 'browse',
                  onFallback: () => setCurrentTab('browse')
                },
                {
                  label: 'Past Papers',
                  href: '/past-papers',
                  isActive: false,
                  onFallback: () => setCurrentTab('browse')
                },
                {
                  label: 'Products',
                  href: '/products',
                  isActive: currentTab === 'products',
                  onFallback: () => handleNavigateSection('products')
                },
                {
                  label: 'About Us',
                  href: '/about',
                  isActive: currentTab === 'about',
                  onFallback: () => handleNavigateSection('about')
                },
                {
                  label: 'Privacy Policy',
                  href: '/privacy',
                  isActive: currentTab === 'privacy',
                  onFallback: () => handleNavigateSection('privacy')
                }
              ].map((navItem) => (
                <a
                  key={navItem.label}
                  href={navItem.href}
                  onClick={(e) => handleAnchorClick(e, navItem.href, navItem.onFallback)}
                  className={`px-3 py-1.5 rounded-full transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff] ${
                    navItem.isActive
                      ? 'bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/35 shadow-[0_0_15px_rgba(0,240,255,0.2)]'
                      : 'text-white/70 hover:text-white hover:bg-white/10 border border-transparent'
                  }`}
                >
                  {navItem.label}
                </a>
              ))}
            </div>

            {/* Zone 3: Auth Actions */}
            <div className="flex items-center gap-2 shrink-0">
              {!user || user.isGuest ? (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAuthModal('signin')}
                    className="font-semibold text-white/80 hover:text-white rounded-full hover:bg-white/10 border border-white/10 transition-all cursor-pointer whitespace-nowrap text-xs sm:text-sm px-3.5 min-h-[38px] flex items-center justify-center"
                  >
                    Log In
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuthModal('signup')}
                    className="bg-[#00f0ff] text-black font-bold rounded-full hover:bg-cyan-300 shadow-[0_0_20px_rgba(0,240,255,0.4)] hover:shadow-[0_0_28px_rgba(0,240,255,0.65)] transition-all cursor-pointer whitespace-nowrap text-xs sm:text-sm px-4 min-h-[38px] flex items-center justify-center active:scale-95"
                  >
                    Sign Up
                  </button>
                </>
              ) : (
                <div
                  ref={profileContainerRef}
                  className="relative flex items-center justify-end"
                  onMouseEnter={() => {
                    if (!screenLayout.isTouchDevice) setIsHovered(true);
                  }}
                  onMouseLeave={() => {
                    if (!screenLayout.isTouchDevice) setIsHovered(false);
                  }}
                >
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

                    <div
                      className={`overflow-hidden flex items-center transition-[max-width,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        isExpanded ? 'max-w-[140px] sm:max-w-[160px] opacity-100' : 'max-w-0 opacity-0'
                      }`}
                    >
                      <span
                        className={`pl-2 text-cyan-300 text-xs font-mono font-medium whitespace-nowrap tracking-tight max-w-[128px] sm:max-w-[148px] truncate transition-transform duration-200 ease-out ${
                          isExpanded ? 'translate-x-0' : '-translate-x-1.5'
                        }`}
                      >
                        {displayHandle}
                      </span>
                    </div>
                  </button>

                  {isMenuOpen && (
                    <div
                      className="absolute right-0 top-full mt-2.5 w-52 rounded-2xl bg-[#0b0e14] border border-white/15 shadow-[0_14px_40px_rgba(0,0,0,0.92)] p-1.5 z-50 origin-top-right animate-in fade-in slide-in-from-top-1 duration-150"
                      role="menu"
                      aria-label="Account options"
                    >
                      <div className="px-3 py-2 border-b border-white/10 mb-1 flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full overflow-hidden shrink-0 border border-cyan-400/40 flex items-center justify-center bg-cyan-500/10">
                          {user?.avatarUrl ? (
                            <img
                              src={user.avatarUrl}
                              alt={user.name || 'Student'}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[11px] font-bold text-cyan-300">
                              {(user?.name || 'S').charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-white truncate">
                            {user?.name || 'Student'}
                          </p>
                          <p className="text-[11px] font-mono text-cyan-300/80 truncate">
                            {displayHandle}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsMenuOpen(false);
                          setIsHovered(false);
                          onOpenAuthModal('profile');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 min-h-[42px] text-xs text-white/85 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer text-left group"
                        role="menuitem"
                      >
                        <UserIcon className="w-3.5 h-3.5 text-white/60 group-hover:text-cyan-400 transition-colors shrink-0" />
                        <span className="font-medium">My Profile</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsMenuOpen(false);
                          setIsHovered(false);
                          onOpenAuthModal('settings');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 min-h-[42px] text-xs text-white/85 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer text-left group"
                        role="menuitem"
                      >
                        <Settings className="w-3.5 h-3.5 text-white/60 group-hover:text-cyan-400 transition-colors shrink-0" />
                        <span className="font-medium">Settings</span>
                      </button>

                      {onOpenAiConnector && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsMenuOpen(false);
                            setIsHovered(false);
                            onOpenAiConnector();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 min-h-[42px] text-xs text-white/85 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer text-left group"
                          role="menuitem"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-white/60 group-hover:text-cyan-400 transition-colors shrink-0" />
                          <span className="font-medium">AI Connector &amp; API</span>
                        </button>
                      )}

                      {onSignOut && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsMenuOpen(false);
                            setIsHovered(false);
                            onSignOut();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 min-h-[42px] text-xs text-rose-300/85 hover:text-rose-200 hover:bg-rose-500/10 rounded-xl transition-all cursor-pointer text-left group"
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
        </nav>
      </header>
      </div>

      {/* Mobile "More" Secondary Drawer Sheet (About Us, Privacy Policy, Settings) */}
      {isMobileMoreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center p-2 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] animate-in fade-in duration-150 font-outfit"
          onClick={() => setIsMobileMoreOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#0b0e15] border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.95)] p-3 space-y-1.5 animate-in slide-in-from-bottom-4 duration-150"
          >
            <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/10 mb-1">
              <span className="text-xs font-jetbrains uppercase tracking-wider text-white/60">
                Xeusar Pages &amp; Legal
              </span>
              <button
                type="button"
                onClick={() => setIsMobileMoreOpen(false)}
                aria-label="Close navigation menu"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <a
              href="/about"
              onClick={(e) => handleAnchorClick(e, '/about', () => handleNavigateSection('about'))}
              className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center justify-between text-xs font-semibold transition-colors cursor-pointer ${
                currentTab === 'about'
                  ? 'bg-cyan-400/15 text-cyan-300 border border-cyan-400/35'
                  : 'text-white/85 hover:bg-white/5 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3">
                <Info className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>About Us, FAQs &amp; Terms</span>
              </span>
              <ChevronRight className="w-4 h-4 text-white/40" />
            </a>

            <a
              href="/privacy"
              onClick={(e) => handleAnchorClick(e, '/privacy', () => handleNavigateSection('privacy'))}
              className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center justify-between text-xs font-semibold transition-colors cursor-pointer ${
                currentTab === 'privacy'
                  ? 'bg-cyan-400/15 text-cyan-300 border border-cyan-400/35'
                  : 'text-white/85 hover:bg-white/5 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3">
                <Shield className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>Privacy Policy</span>
              </span>
              <ChevronRight className="w-4 h-4 text-white/40" />
            </a>

            <button
              type="button"
              onClick={() => {
                setIsMobileMoreOpen(false);
                onOpenAuthModal(user && !user.isGuest ? 'profile' : 'signin');
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl flex items-center justify-between text-xs font-semibold text-white/85 hover:bg-white/5 border border-transparent transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <UserIcon className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>{user && !user.isGuest ? 'My Student Profile' : 'Log In / Sign Up'}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-white/40" />
            </button>

            {user && !user.isGuest && onOpenAiConnector && (
              <button
                type="button"
                onClick={() => {
                  setIsMobileMoreOpen(false);
                  onOpenAiConnector();
                }}
                className="w-full min-h-[46px] px-3.5 rounded-xl flex items-center justify-between text-xs font-semibold text-white/85 hover:bg-white/5 border border-transparent transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <KeyRound className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>AI Connector &amp; API</span>
                </span>
                <ChevronRight className="w-4 h-4 text-white/40" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Clean Streamlined 5-Tab Mobile Bottom Navigation Dock (>=44px touch targets) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className={`md:hidden fixed z-40 left-2.5 right-2.5 mx-auto max-w-md bg-[#0b0d14]/94 border border-white/15 shadow-[0_10px_35px_rgba(0,0,0,0.88)] backdrop-blur-2xl flex items-center justify-around gap-1 ${
          screenLayout.isShortLandscape
            ? 'bottom-2 rounded-xl p-1'
            : 'bottom-[max(0.5rem,env(safe-area-inset-bottom))] rounded-2xl p-1.5'
        }`}
      >
        {[
          {
            id: 'overview',
            href: '/',
            label: 'Overview',
            icon: Home,
            isActive: currentTab === 'landing' && !isMobileMoreOpen,
            onFallback: () => handleNavigateSection('overview')
          },
          {
            id: 'browse',
            href: '/library',
            label: 'Library',
            icon: BookOpen,
            isActive: (currentTab === 'browse' || currentTab === 'resource') && !isMobileMoreOpen,
            onFallback: () => {
              setIsMobileMoreOpen(false);
              setCurrentTab('browse');
            }
          },
          {
            id: 'products',
            href: '/products',
            label: 'Products',
            icon: Layers,
            isActive: currentTab === 'products' && !isMobileMoreOpen,
            onFallback: () => handleNavigateSection('products')
          }
        ].map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.id}
              href={item.href}
              onClick={(e) => handleAnchorClick(e, item.href, item.onFallback)}
              className={`min-w-0 flex-1 min-h-[44px] flex items-center justify-center rounded-xl transition-all cursor-pointer active:scale-95 ${
                screenLayout.isShortLandscape
                  ? 'flex-row gap-1.5 px-2 py-1.5'
                  : 'flex-col py-1.5 px-1'
              } ${
                item.isActive
                  ? 'text-[#00f0ff] font-bold bg-white/10'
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
            </a>
          );
        })}

        <button
          type="button"
          onClick={() => {
            setIsMobileMoreOpen(false);
            onOpenAuthModal('settings');
          }}
          className={`min-w-0 flex-1 min-h-[44px] flex items-center justify-center rounded-xl transition-all cursor-pointer active:scale-95 text-cyan-300 font-semibold ${
            screenLayout.isShortLandscape
              ? 'flex-row gap-1.5 px-2 py-1.5'
              : 'flex-col py-1.5 px-1'
          }`}
        >
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name || 'Student'}
              className={`rounded-full object-cover border border-cyan-400 shrink-0 ${
                screenLayout.isShortLandscape ? 'w-4 h-4' : 'w-4 h-4 mb-0.5'
              }`}
            />
          ) : (
            <Settings
              className={`shrink-0 ${
                screenLayout.isShortLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4 mb-0.5'
              }`}
            />
          )}
          <span className="truncate max-w-full text-[11px] leading-tight tracking-tight whitespace-nowrap">
            Settings
          </span>
        </button>

        <button
          type="button"
          onClick={() => setIsMobileMoreOpen((prev) => !prev)}
          aria-expanded={isMobileMoreOpen}
          className={`min-w-0 flex-1 min-h-[44px] flex items-center justify-center rounded-xl transition-all cursor-pointer active:scale-95 ${
            screenLayout.isShortLandscape
              ? 'flex-row gap-1.5 px-2 py-1.5'
              : 'flex-col py-1.5 px-1'
          } ${
            isMobileMoreOpen || isMoreRouteActive
              ? 'text-[#00f0ff] font-bold bg-white/10'
              : 'text-white/65 hover:text-white'
          }`}
        >
          <MoreHorizontal
            className={`shrink-0 ${
              screenLayout.isShortLandscape ? 'w-4 h-4' : 'w-4 h-4 mb-0.5'
            }`}
          />
          <span className="truncate max-w-full text-[11px] leading-tight tracking-tight whitespace-nowrap">
            More
          </span>
        </button>
      </nav>
    </>
  );
};
