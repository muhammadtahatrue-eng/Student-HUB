import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileText,
  Upload,
  BookOpen,
  Filter,
  CheckCircle2,
  AlertCircle,
  Code2,
  Database,
  Search,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { StudyNote, FilterState, SupabaseConfig, StudentUser } from './types/index.ts';
import {
  getSavedSupabaseConfig,
  getSupabaseInstance,
  fetchAllNotes,
  fetchGlobalPlatformMetrics,
  GlobalPlatformMetrics,
  toggleUpvoteLocal,
  syncNoteUpvoteToSupabase,
  incrementDownloadCountLocal,
  syncNoteDownloadToSupabase,
  isValidHttpUrl,
  clearUserSpecificLocalState,
  signOutCurrentUser
} from './lib/supabaseClient.ts';
import { LightRays, RaysOrigin } from './components/LightRays.tsx';
import { Navbar } from './components/Navbar.tsx';
import { LandingHero } from './components/LandingHero.tsx';
import { SearchHeader } from './components/SearchHeader.tsx';
import { NoteCard } from './components/NoteCard.tsx';
import { PDFPreviewModal } from './components/PDFPreviewModal.tsx';
import { QuickUploadModal } from './components/QuickUploadModal.tsx';
import { SupabaseModal } from './components/SupabaseModal.tsx';
import { CodeExportModal } from './components/CodeExportModal.tsx';
import { AuthModal, AuthModalMode } from './components/AuthModal.tsx';
import { UserSettingsModal, UserSettingsTab } from './components/UserSettingsModal.tsx';
import { AuthPages, AuthPageMode, AuthCallbackBanner } from './components/AuthPages.tsx';
import { VerificationBanner } from './components/VerificationBanner.tsx';
import { ProfilePages, ProfileManagementSection } from './components/ProfilePages.tsx';
import {
  fetchAuthenticatedUserProfile,
  loadUserAppearanceFromLocal,
  saveUserAppearanceToLocal,
  saveRegisteredUserAppearanceSettings,
  DEFAULT_USER_SETTINGS,
  isAdminAccount
} from './lib/profileService.ts';
import { DemoModal } from './components/DemoModal.tsx';
import { Footer } from './components/Footer.tsx';
import { BackToTopButton } from './components/BackToTopButton.tsx';
import { VerticalTaskbar } from './components/VerticalTaskbar.tsx';
import { ExploreUniversitiesView } from './components/university/ExploreUniversitiesView.tsx';
import { UniversityDirectoryView, UniversityTabKey } from './components/university/UniversityDirectoryView.tsx';
import { UniversitySetupModal } from './components/university/UniversitySetupModal.tsx';
import {
  findUniversityByNameOrFuzzy,
  syncUniversitiesFromSupabase
} from './lib/universityStore.ts';
import { AcademicProgram, MaterialType } from './types/index.ts';
import { ExploreProgramsView } from './components/program/ExploreProgramsView.tsx';
import { ProgramDirectoryView, ProgramTabKey } from './components/program/ProgramDirectoryView.tsx';
import { ProgramSetupModal } from './components/program/ProgramSetupModal.tsx';
import {
  ensureSystemProgramForRegisteredStudent,
  syncProgramsFromSupabase
} from './lib/programStore.ts';
import {
  noteBelongsToProgram,
  updateSharedResource,
  deleteSharedResource,
  getAvailableProgramsForFilter,
  getNoteCourseCategory,
  getNoteCourseDisplay,
  deriveCourseCategoryFromUploaderProgram,
  canUserDeleteNote
} from './lib/resourceService.ts';
import { MATERIAL_TYPE_LABELS, SUBJECT_OPTIONS } from './data/seedData.ts';
import { resolveViewablePdfForNote } from './lib/pdfViewerService.ts';
import { PublicForumView } from './components/forum/PublicForumView.tsx';
import { InfoCenterView } from './components/InfoCenterView.tsx';
import { InfoCenterSectionId } from './data/legalAndInfoData.ts';
import { ProductsView } from './components/ProductsView.tsx';
import { PrivacyPolicyView } from './components/PrivacyPolicyView.tsx';
import { PublicResourceView } from './components/PublicResourceView.tsx';
import {
  getResourcePath,
  parseResourceIdFromPath,
  getSubjectPath,
  parseSubjectFromPath,
  isNoteIndexable
} from './lib/seoRoutes.ts';
import {
  applySeoMetadata,
  buildHomeSeoMetadata,
  buildLibrarySeoMetadata,
  buildResourceSeoMetadata,
  buildInfoCenterSeoMetadata,
  buildProductsSeoMetadata,
  buildPrivacySeoMetadata,
  buildAppsSeoMetadata,
  buildPrivateRouteSeoMetadata
} from './lib/seoService.ts';
import { AppsHubView, BuiltInAppId } from './components/apps/AppsHubView.tsx';

const DEFAULT_FLARE_COLOR = '#9ca3af'; // Ash Grey default
const DEFAULT_RAY_ORIGIN: RaysOrigin = 'top-center';
const DEFAULT_FLARE_BRIGHTNESS = 0.5; // 50% default intensity

const HOLOGRAPHIC_NEON_COLORS = [
  '#9ca3af', // Ash Grey (Default)
  'rgb',     // RGB Spectrum
  '#00f0ff', // Cyber Cyan
  '#ffffff', // Pure White
  '#10b981', // Aurora Emerald
  '#b388ff', // Ultraviolet Hologram
  '#f59e0b', // Solar Amber
  '#ff007f', // Neon Magenta
  '#00ffff', // Electric Aqua
  '#ff3366', // Neon Crimson
  '#39ff14', // Matrix Green
  '#d946ef', // Cyber Fuchsia
];

export type AppTab =
  | 'landing'
  | 'browse'
  | 'apps'
  | 'resource'
  | 'explore'
  | 'program'
  | 'university'
  | 'forum'
  | 'about'
  | 'products'
  | 'privacy'
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'reset-password'
  | 'profile-setup'
  | 'profile-management';

const isAdminOnlyTab = (tab: AppTab): boolean =>
  tab === 'explore' || tab === 'program' || tab === 'university' || tab === 'forum';

export default function App() {
  // Navigation including dedicated authentication, profile, and crawlable resource routes
  const [currentTab, setCurrentTab] = useState<AppTab>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.replace(/^#/, '');
      const search = window.location.search;
      const pathname = window.location.pathname.replace(/\/+$/, '');
      if (
        search.includes('type=recovery') ||
        hash.includes('type=recovery') ||
        hash === 'reset-password' ||
        pathname === '/reset-password'
      ) {
        return 'reset-password';
      }
      if (hash === 'login' || pathname === '/login') return 'login';
      if (hash === 'signup' || pathname === '/signup') return 'signup';
      if (hash === 'forgot-password' || pathname === '/forgot-password') return 'forgot-password';
      if (hash === 'profile-setup' || pathname === '/profile-setup') return 'profile-setup';
      if (hash === 'profile' || pathname === '/profile') return 'profile-management';
      if (hash === 'products' || pathname === '/products') return 'products';
      if (
        hash === 'privacy' ||
        hash === 'privacy-policy' ||
        pathname === '/privacy' ||
        pathname === '/privacy-policy'
      ) {
        return 'privacy';
      }
      if (
        hash === 'about' ||
        hash === 'faq' ||
        hash === 'terms' ||
        hash === 'copyright' ||
        hash === 'contact' ||
        pathname === '/about' ||
        pathname === '/faq' ||
        pathname === '/terms' ||
        pathname === '/copyright' ||
        pathname === '/contact'
      ) {
        return 'about';
      }
      if (
        hash === 'forum' ||
        hash.startsWith('forum/post/') ||
        pathname === '/forum' ||
        pathname.startsWith('/forum/post/')
      ) {
        return 'forum';
      }
      if (pathname.startsWith('/resources/')) return 'resource';
      if (
        hash === 'browse' ||
        pathname === '/browse' ||
        pathname === '/library' ||
        pathname === '/past-papers' ||
        pathname.startsWith('/subject/') ||
        hash === 'upload' ||
        pathname === '/upload'
      ) {
        return 'browse';
      }
      if (pathname === '/apps' || pathname.startsWith('/apps/') || hash === 'apps') {
        return 'apps';
      }
      if (hash === 'explore' || pathname === '/explore') return 'explore';
      if (hash === 'program' || pathname === '/program') return 'program';
      if (hash === 'university' || pathname === '/university') return 'university';
    }
    return 'landing';
  });
  const [activeResourceId, setActiveResourceId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return parseResourceIdFromPath(window.location.pathname);
    }
    return null;
  });
  const [activeAppId, setActiveAppId] = useState<BuiltInAppId | null>(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.replace(/\/+$/, '');
      if (p === '/apps/pdf-editor') return 'pdf-editor';
    }
    return null;
  });
  const [infoCenterSection, setInfoCenterSection] = useState<InfoCenterSectionId>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.replace(/^#/, '');
      const pathname = window.location.pathname.replace(/\/+$/, '').replace(/^\/+/, '');
      if (hash === 'faq' || hash === 'terms' || hash === 'copyright' || hash === 'contact') {
        return hash;
      }
      if (
        pathname === 'faq' ||
        pathname === 'terms' ||
        pathname === 'copyright' ||
        pathname === 'contact'
      ) {
        return pathname;
      }
    }
    return 'about';
  });
  const [initialForumPostId, setInitialForumPostId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.replace(/^#/, '');
      const pathname = window.location.pathname.replace(/\/+$/, '');
      if (hash.startsWith('forum/post/')) {
        return hash.replace('forum/post/', '').trim() || null;
      }
      if (pathname.startsWith('/forum/post/')) {
        return pathname.replace('/forum/post/', '').trim() || null;
      }
    }
    return null;
  });
  const [postLoginDestination, setPostLoginDestination] = useState<AppTab>('landing');
  const [profileSection, setProfileSection] = useState<ProfileManagementSection>('profile');

  useEffect(() => {
    const syncStateFromBrowserLocation = () => {
      const hash = window.location.hash.replace(/^#/, '');
      const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
      if (pathname.startsWith('/resources/')) {
        setActiveResourceId(parseResourceIdFromPath(pathname));
        setCurrentTab('resource');
        return;
      }
      setActiveResourceId(null);
      if (pathname === '/past-papers') {
        setFilters(prev => ({
          ...prev,
          searchQuery: '',
          materialType: 'past_exam',
          subject: 'all',
          courseCode: 'all',
          academicYear: 'all'
        }));
        setCurrentTab('browse');
        return;
      }
      if (pathname.startsWith('/subject/')) {
        const parsedSubj = parseSubjectFromPath(pathname);
        setFilters(prev => ({
          ...prev,
          searchQuery: '',
          materialType: 'all',
          subject: parsedSubj || 'all',
          courseCode: 'all',
          academicYear: 'all'
        }));
        setCurrentTab('browse');
        return;
      }
      if (pathname === '/apps' || pathname === '/apps/pdf-editor' || hash === 'apps') {
        setActiveAppId(pathname === '/apps/pdf-editor' ? 'pdf-editor' : null);
        setCurrentTab('apps');
        return;
      }
      if (pathname === '/library' || pathname === '/browse' || hash === 'browse') {
        setCurrentTab('browse');
        return;
      }
      if (pathname === '/products' || hash === 'products') {
        setCurrentTab('products');
        return;
      }
      if (pathname === '/privacy' || pathname === '/privacy-policy' || hash === 'privacy' || hash === 'privacy-policy') {
        setCurrentTab('privacy');
        return;
      }
      if (
        pathname === '/about' ||
        pathname === '/faq' ||
        pathname === '/terms' ||
        pathname === '/copyright' ||
        pathname === '/contact'
      ) {
        setInfoCenterSection(pathname.slice(1) as InfoCenterSectionId);
        setCurrentTab('about');
        return;
      }
      if (
        hash === 'about' ||
        hash === 'faq' ||
        hash === 'terms' ||
        hash === 'copyright' ||
        hash === 'contact'
      ) {
        setInfoCenterSection(hash as InfoCenterSectionId);
        setCurrentTab('about');
        return;
      }
      if (hash === 'forum' || pathname === '/forum') {
        setCurrentTab('forum');
        return;
      }
      if (hash.startsWith('forum/post/') || pathname.startsWith('/forum/post/')) {
        const postId = hash.startsWith('forum/post/')
          ? hash.replace('forum/post/', '').trim()
          : pathname.replace('/forum/post/', '').trim();
        if (postId) {
          setInitialForumPostId(postId);
          setCurrentTab('forum');
        }
        return;
      }
      if (pathname === '/' && !hash) {
        setCurrentTab('landing');
      }
    };

    window.addEventListener('hashchange', syncStateFromBrowserLocation);
    window.addEventListener('popstate', syncStateFromBrowserLocation);
    return () => {
      window.removeEventListener('hashchange', syncStateFromBrowserLocation);
      window.removeEventListener('popstate', syncStateFromBrowserLocation);
    };
  }, []);

  // Active program directory state
  const [selectedProgramId, setSelectedProgramId] = useState<string>(() => {
    try {
      const savedUser = localStorage.getItem('studyvault_active_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        if (parsed.programId) return parsed.programId;
      }
    } catch {}
    return 'bs-cs';
  });
  const [programSubTab, setProgramSubTab] = useState<ProgramTabKey>('overview');
  const [isProgramSetupOpen, setIsProgramSetupOpen] = useState(false);

  // Active university directory state (kept for backward-compatibility)
  const [selectedUniversityId, setSelectedUniversityId] = useState<string>(() => {
    try {
      const savedUser = localStorage.getItem('studyvault_active_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        if (parsed.universityId) return parsed.universityId;
        const matched = findUniversityByNameOrFuzzy(parsed.university);
        if (matched) return matched.id;
      }
    } catch {}
    return 'nust';
  });
  const [universitySubTab, setUniversitySubTab] = useState<UniversityTabKey>('overview');
  const [isUniversitySetupOpen, setIsUniversitySetupOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<StudyNote | null>(null);

  // Supabase & Authenticated User state
  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig>(getSavedSupabaseConfig());
  const [user, setUser] = useState<StudentUser | null>(() => {
    try {
      const saved = localStorage.getItem('studyvault_active_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          parsed &&
          parsed.id &&
          parsed.id !== 'student-local' &&
          !parsed.isGuest &&
          parsed.emailConfirmed === true
        ) {
          if (parsed.programId || parsed.program || parsed.majorOrField) {
            const sysProg = ensureSystemProgramForRegisteredStudent({
              studentId: parsed.id,
              programId: parsed.programId,
              programName: parsed.program || parsed.majorOrField,
              degreeTier: parsed.degreeTier
            });
            if (sysProg) {
              parsed.programId = sysProg.id;
              parsed.program = sysProg.name;
            }
          }
          return parsed;
        }
      }
    } catch {}
    return null;
  });

  // Email verification & auth callback state
  const [isAuthInitializing, setIsAuthInitializing] = useState<boolean>(() => {
    const cfg = getSavedSupabaseConfig();
    if (cfg.isConnected && isValidHttpUrl(cfg.url)) return true;
    if (typeof window !== 'undefined') {
      const rawUrl = `${window.location.search}${window.location.hash}`;
      if (
        rawUrl.includes('access_token=') ||
        rawUrl.includes('code=') ||
        rawUrl.includes('token_hash=') ||
        rawUrl.includes('error=') ||
        rawUrl.includes('error_code=')
      ) {
        return true;
      }
    }
    return false;
  });
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [authCallbackBanner, setAuthCallbackBanner] = useState<AuthCallbackBanner | null>(null);
  const processedAuthCallbackRef = useRef<string | null>(null);
  const isPasswordRecoveryFlowRef = useRef<boolean>(
    typeof window !== 'undefined' &&
      (window.location.search.includes('type=recovery') ||
        window.location.hash.includes('type=recovery') ||
        window.location.hash === '#reset-password' ||
        window.location.pathname.replace(/\/+$/, '') === '/reset-password')
  );
  const profileHydrationRef = useRef<{
    signature: string;
    promise: Promise<StudentUser>;
  } | null>(null);

  // Modal visibility
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);
  const [isCodeExportOpen, setIsCodeExportOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('signin');
  const [isUserSettingsOpen, setIsUserSettingsOpen] = useState(false);
  const [userSettingsTab, setUserSettingsTab] = useState<UserSettingsTab>('profile');
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);
  const [isQuickUploadOpen, setIsQuickUploadOpen] = useState(false);
  const [previewNote, setPreviewNote] = useState<StudyNote | null>(null);

  // LightRays atmospheric background effect state
  // Default is Ash Grey color (#9ca3af), Top-Center position ('top-center'), Locked (true), and 50% (0.5) on slider.
  // For registered users, their personalized background settings are saved and restored from their profile.
  const [rayColor, setRayColor] = useState<string>(() => {
    if (user && !user.isGuest && (user.emailConfirmed || user.emailConfirmedAt)) {
      const localApp = loadUserAppearanceFromLocal(user.id);
      return user.settings?.rayColor || localApp?.rayColor || DEFAULT_FLARE_COLOR;
    }
    return DEFAULT_FLARE_COLOR;
  });
  const [rayOrigin, setRayOrigin] = useState<RaysOrigin>(() => {
    if (user && !user.isGuest && (user.emailConfirmed || user.emailConfirmedAt)) {
      const localApp = loadUserAppearanceFromLocal(user.id);
      return (
        (user.settings?.rayOrigin as RaysOrigin) ||
        (localApp?.rayOrigin as RaysOrigin) ||
        DEFAULT_RAY_ORIGIN
      );
    }
    return DEFAULT_RAY_ORIGIN;
  });
  const [isFlareLocked, setIsFlareLocked] = useState<boolean>(() => {
    if (user && !user.isGuest && (user.emailConfirmed || user.emailConfirmedAt)) {
      const localApp = loadUserAppearanceFromLocal(user.id);
      if (typeof user.settings?.flareLocked === 'boolean') return user.settings.flareLocked;
      if (typeof localApp?.flareLocked === 'boolean') return localApp.flareLocked;
    }
    return true;
  });
  const [rayPulsating, setRayPulsating] = useState<boolean>(true);
  const [rayBrightness, setRayBrightness] = useState<number>(() => {
    if (user && !user.isGuest && (user.emailConfirmed || user.emailConfirmedAt)) {
      const localApp = loadUserAppearanceFromLocal(user.id);
      const savedBrightness =
        typeof user.settings?.rayBrightness === 'number'
          ? user.settings.rayBrightness
          : localApp?.rayBrightness;
      if (
        typeof savedBrightness === 'number' &&
        !Number.isNaN(savedBrightness) &&
        savedBrightness >= 0.05 &&
        savedBrightness <= 1.0
      ) {
        return savedBrightness;
      }
    }
    return DEFAULT_FLARE_BRIGHTNESS;
  });
  const [homeScrollBlur, setHomeScrollBlur] = useState<number>(0);
  const flareSaveTimeoutRef = useRef<number | null>(null);
  const hydratedFlareUserIdRef = useRef<string | null>(
    user && !user.isGuest && (user.emailConfirmed || user.emailConfirmedAt) ? user.id : null
  );

  // Hydrate registered user's saved background settings on login/session restore,
  // or revert to default (Locked, Top-Center, Ash Grey, 50%) when signed out
  useEffect(() => {
    const isVerifiedUser = Boolean(
      user && !user.isGuest && (user.emailConfirmed || user.emailConfirmedAt)
    );

    if (isVerifiedUser && user) {
      if (hydratedFlareUserIdRef.current !== user.id) {
        hydratedFlareUserIdRef.current = user.id;
        const localApp = loadUserAppearanceFromLocal(user.id);
        const resolvedLocked =
          typeof user.settings?.flareLocked === 'boolean'
            ? user.settings.flareLocked
            : typeof localApp?.flareLocked === 'boolean'
            ? localApp.flareLocked
            : true;
        const resolvedColor =
          user.settings?.rayColor || localApp?.rayColor || DEFAULT_FLARE_COLOR;
        const resolvedOrigin =
          (user.settings?.rayOrigin as RaysOrigin) ||
          (localApp?.rayOrigin as RaysOrigin) ||
          DEFAULT_RAY_ORIGIN;
        const rawBrightness =
          typeof user.settings?.rayBrightness === 'number'
            ? user.settings.rayBrightness
            : localApp?.rayBrightness;
        const resolvedBrightness =
          typeof rawBrightness === 'number' &&
          !Number.isNaN(rawBrightness) &&
          rawBrightness >= 0.05 &&
          rawBrightness <= 1.0
            ? rawBrightness
            : DEFAULT_FLARE_BRIGHTNESS;

        setIsFlareLocked(resolvedLocked);
        setRayColor(resolvedColor);
        setRayOrigin(resolvedOrigin);
        setRayBrightness(resolvedBrightness);
      }
    } else if (hydratedFlareUserIdRef.current !== null) {
      hydratedFlareUserIdRef.current = null;
      setIsFlareLocked(true);
      setRayColor(DEFAULT_FLARE_COLOR);
      setRayOrigin(DEFAULT_RAY_ORIGIN);
      setRayBrightness(DEFAULT_FLARE_BRIGHTNESS);
    }
  }, [user?.id, user?.emailConfirmed, user?.emailConfirmedAt, user?.isGuest]);

  // Persist background settings for registered users (immediate local cache + debounced Supabase sync)
  const persistRegisteredUserFlareSettings = (
    overrides: Partial<{
      flareLocked: boolean;
      rayColor: string;
      rayOrigin: RaysOrigin;
      rayBrightness: number;
    }>
  ) => {
    const isVerifiedUser = Boolean(
      user && !user.isGuest && (user.emailConfirmed || user.emailConfirmedAt)
    );
    if (!isVerifiedUser || !user) return;

    const nextAppearance = {
      flareLocked: overrides.flareLocked ?? isFlareLocked,
      rayColor: overrides.rayColor ?? rayColor,
      rayOrigin: overrides.rayOrigin ?? rayOrigin,
      rayBrightness: overrides.rayBrightness ?? rayBrightness
    };

    // 1. Save immediately to per-user localStorage
    saveUserAppearanceToLocal(user.id, nextAppearance);

    // 2. Update active user state and studyvault_active_user cache
    setUser((prev) => {
      if (!prev || prev.id !== user.id) return prev;
      const updatedUser: StudentUser = {
        ...prev,
        settings: {
          ...DEFAULT_USER_SETTINGS,
          ...(prev.settings || {}),
          flareLocked: nextAppearance.flareLocked,
          rayColor: nextAppearance.rayColor,
          rayOrigin: nextAppearance.rayOrigin,
          rayBrightness: nextAppearance.rayBrightness
        }
      };
      try {
        localStorage.setItem('studyvault_active_user', JSON.stringify(updatedUser));
      } catch {}
      return updatedUser;
    });

    // 3. Debounced sync to Supabase (user_settings_preferences + auth.users metadata)
    if (flareSaveTimeoutRef.current !== null) {
      window.clearTimeout(flareSaveTimeoutRef.current);
    }
    const targetUserId = user.id;
    flareSaveTimeoutRef.current = window.setTimeout(() => {
      const supabase = supabaseConfig.isConnected ? getSupabaseInstance(supabaseConfig) : null;
      saveRegisteredUserAppearanceSettings(supabase, targetUserId, nextAppearance).catch(() => {});
      flareSaveTimeoutRef.current = null;
    }, 350);
  };

  // Scroll-driven blur effect on the Home (landing) page only:
  // Blurs the background flare as the user scrolls down so all content stays legible,
  // and smoothly restores to 0 (original sharp flare) when scrolling back up.
  useEffect(() => {
    if (currentTab !== 'landing') {
      setHomeScrollBlur(0);
      return;
    }

    let rafId: number | null = null;
    const updateScrollBlur = () => {
      const scrollY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
      // Smoothstep easing from 0px to 560px scroll depth for feather-soft start and stop
      const rawProgress = Math.min(1, scrollY / 560);
      const easedProgress = rawProgress * rawProgress * (3 - 2 * rawProgress);
      setHomeScrollBlur(Number((easedProgress * 28).toFixed(2)));
    };

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        updateScrollBlur();
        rafId = null;
      });
    };

    updateScrollBlur();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [currentTab]);

  // Calculate LightRays origin dynamically from cursor click position
  const getOriginFromCursorPosition = (clientX: number, clientY: number): RaysOrigin => {
    const normX = clientX / window.innerWidth;
    const normY = clientY / window.innerHeight;

    // Mid-screen side edge clicks
    if (normY >= 0.35 && normY <= 0.65) {
      if (normX < 0.25) return 'left';
      if (normX > 0.75) return 'right';
    }

    // Upper hemisphere clicks
    if (normY < 0.5) {
      if (normX < 0.35) return 'top-left';
      if (normX > 0.65) return 'top-right';
      return 'top-center';
    }
    // Lower hemisphere clicks
    if (normX < 0.35) return 'bottom-left';
    if (normX > 0.65) return 'bottom-right';
    return 'bottom-center';
  };

  // Flare setting handlers (automatically saved for registered users)
  const handleToggleFlareLock = (locked: boolean) => {
    setIsFlareLocked(locked);
    persistRegisteredUserFlareSettings({ flareLocked: locked });
    triggerToast(
      locked
        ? 'Background flare locked: frozen at latest position & color'
        : 'Background flare unlocked: dynamic corner and color shifting enabled'
    );
  };

  const handleChangeRayColor = (color: string) => {
    setRayColor(color);
    persistRegisteredUserFlareSettings({ rayColor: color });
  };

  const handleChangeRayOrigin = (origin: RaysOrigin) => {
    setRayOrigin(origin);
    persistRegisteredUserFlareSettings({ rayOrigin: origin });
  };

  const handleChangeRayBrightness = (brightness: number) => {
    const clamped = Math.min(1.0, Math.max(0.05, Number(brightness.toFixed(2))));
    setRayBrightness(clamped);
    persistRegisteredUserFlareSettings({ rayBrightness: clamped });
  };

  const handleResetFlare = () => {
    setRayColor(DEFAULT_FLARE_COLOR);
    setRayOrigin(DEFAULT_RAY_ORIGIN);
    setIsFlareLocked(true);
    setRayBrightness(DEFAULT_FLARE_BRIGHTNESS);
    persistRegisteredUserFlareSettings({
      flareLocked: true,
      rayColor: DEFAULT_FLARE_COLOR,
      rayOrigin: DEFAULT_RAY_ORIGIN,
      rayBrightness: DEFAULT_FLARE_BRIGHTNESS
    });
    triggerToast('Flare reset to default Ash Grey (Top Center, Locked, 50% Intensity)');
  };

  // Cursor click interaction: shifts LightRays origin based on click position and cycles neon hue
  // When locked, stops switching corners and freezes color changing
  useEffect(() => {
    const handleCursorClick = (e: MouseEvent) => {
      // When flare is locked, stop switching corners and freeze color changes
      if (isFlareLocked) {
        return;
      }

      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, button, [role="button"], [role="menuitem"], a, label')) {
        return;
      }

      // Dynamic origin shifting according to cursor click coordinates
      const dynamicOrigin = getOriginFromCursorPosition(e.clientX, e.clientY);
      setRayOrigin(dynamicOrigin);

      // Holographic neon color shifting
      const pool = HOLOGRAPHIC_NEON_COLORS.filter(
        c => c.toLowerCase() !== rayColor.toLowerCase()
      );
      const nextColor = pool[Math.floor(Math.random() * pool.length)];
      setRayColor(nextColor);

      persistRegisteredUserFlareSettings({
        rayOrigin: dynamicOrigin,
        rayColor: nextColor
      });
    };

    window.addEventListener('click', handleCursorClick);
    return () => window.removeEventListener('click', handleCursorClick);
  }, [isFlareLocked, rayColor, rayOrigin, rayBrightness, user]);

  // Notes & Global Platform Metrics state
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [globalMetrics, setGlobalMetrics] = useState<GlobalPlatformMetrics>({
    registeredUsersCount: 0,
    uploadedMaterialsCount: 0,
    totalDownloadsCount: 0,
    isSynced: false,
    updatedAt: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const notesRef = useRef<StudyNote[]>(notes);
  notesRef.current = notes;
  const userRef = useRef<StudentUser | null>(user);
  userRef.current = user;

  // Filters state (initialized cleanly from /past-papers, /subject/:slug, or ?q= URL)
  const [filters, setFilters] = useState<FilterState>(() => {
    let initialMaterialType = 'all';
    let initialSubject = 'all';
    let initialQuery = '';

    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname.replace(/\/+$/, '');
      const params = new URLSearchParams(window.location.search);
      initialQuery = params.get('q') || '';
      if (pathname === '/past-papers') {
        initialMaterialType = 'past_exam';
      } else if (pathname.startsWith('/subject/')) {
        initialSubject = parseSubjectFromPath(pathname) || 'all';
      } else {
        const paramSubject = params.get('subject');
        const paramType = params.get('type');
        if (paramSubject) initialSubject = paramSubject;
        if (paramType) initialMaterialType = paramType;
      }
    }

    return {
      searchQuery: initialQuery,
      materialType: initialMaterialType,
      subject: initialSubject,
      courseCode: 'all',
      academicYear: 'all',
      programId: 'all',
      semesterNumber: 'all',
      sortBy: 'latest'
    };
  });

  // Temporary toast feedback
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const refreshGlobalMetrics = async (overrideNotes?: StudyNote[]) => {
    const supabase = supabaseConfig.isConnected
      ? getSupabaseInstance(supabaseConfig)
      : null;
    const latestMetrics = await fetchGlobalPlatformMetrics(
      supabase,
      overrideNotes ?? notesRef.current,
      userRef.current?.id
    );
    setGlobalMetrics(latestMetrics);
  };

  // Refresh notes, global metrics, programs, and universities whenever the authenticated user changes
  useEffect(() => {
    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase || !supabaseConfig.isConnected) {
      refreshGlobalMetrics().catch(() => {});
      return;
    }
    fetchAllNotes(supabase, user?.id)
      .then((res) => {
        setNotes(res.notes);
        refreshGlobalMetrics(res.notes).catch(() => {});
        syncProgramsFromSupabase(supabase, res.notes).catch(() => {});
        syncUniversitiesFromSupabase(supabase, res.notes).catch(() => {});
      })
      .catch(() => {
        refreshGlobalMetrics().catch(() => {});
      });
  }, [user?.id, supabaseConfig.isConnected]);

  // Keep Home page global metrics updating in real time across devices via focus + periodic polling
  useEffect(() => {
    const supabase = supabaseConfig.isConnected
      ? getSupabaseInstance(supabaseConfig)
      : null;
    if (!supabase || !isValidHttpUrl(supabaseConfig.url)) return;

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      refreshGlobalMetrics().catch(() => {});
      if (currentTab === 'landing') {
        fetchAllNotes(supabase, userRef.current?.id)
          .then((res) => {
            setNotes(res.notes);
            refreshGlobalMetrics(res.notes).catch(() => {});
          })
          .catch(() => {});
      }
    };

    if (currentTab === 'landing') {
      refreshGlobalMetrics().catch(() => {});
    }

    const intervalMs = currentTab === 'landing' ? 8000 : 20000;
    const intervalId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      refreshGlobalMetrics().catch(() => {});
    }, intervalMs);

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [currentTab, supabaseConfig.isConnected, supabaseConfig.url, supabaseConfig.anonKey]);

  // Safe data loader & Supabase Auth / Email Verification Callback Handler
  useEffect(() => {
    const isDeletedOrInvalidAuthUserError = (err: any): boolean => {
      if (!err) return false;
      const status = Number(err.status || err.statusCode || 0);
      const code = String(err.code || '').toLowerCase();
      const msg = String(err.message || '').toLowerCase();
      if (status === 401 || status === 403 || status === 404) return true;
      if (
        code === 'user_not_found' ||
        code === 'session_not_found' ||
        code === 'bad_jwt' ||
        msg.includes('user from sub claim in jwt does not exist') ||
        msg.includes('user not found') ||
        msg.includes('does not exist') ||
        msg.includes('invalid claim') ||
        msg.includes('jwt')
      ) {
        return true;
      }
      return false;
    };

    async function loadData() {
      setIsLoading(true);
      const supabase = getSupabaseInstance(supabaseConfig);
      const result = await fetchAllNotes(supabase, userRef.current?.id);
      setNotes(result.notes);
      setIsLoading(false);
      refreshGlobalMetrics(result.notes).catch(() => {});
      syncProgramsFromSupabase(supabase, result.notes).catch(() => {});
      syncUniversitiesFromSupabase(supabase, result.notes).catch(() => {});
    }
    loadData();

    const supabase = getSupabaseInstance(supabaseConfig);
    if (supabase && supabaseConfig.isConnected && isValidHttpUrl(supabaseConfig.url)) {
      let isMounted = true;

      try {
        const channel = supabase
          .channel('studyvault_public_notes')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'study_notes' },
            (payload: any) => {
              if (payload?.eventType === 'DELETE' && payload?.old?.id) {
                const deletedId = String(payload.old.id);
                setNotes(prev => prev.filter(n => n.id !== deletedId));
                setPreviewNote(prev => (prev?.id === deletedId ? null : prev));
              }
              loadData();
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'study_note_upvotes' },
            () => {
              loadData();
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'profiles' },
            () => {
              refreshGlobalMetrics().catch(() => {});
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'academic_information' },
            () => {
              refreshGlobalMetrics().catch(() => {});
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'program_discussions' },
            () => {
              loadData();
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'program_doubts' },
            () => {
              loadData();
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'university_discussions' },
            () => {
              loadData();
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'university_doubts' },
            () => {
              loadData();
            }
          )
          .subscribe();

        const cleanUpAuthCallbackUrl = () => {
          if (typeof window !== 'undefined') {
            window.history.replaceState({}, document.title, window.location.pathname || '/');
          }
        };

        // Deduplicates concurrent profile hydrations between initial callback check and onAuthStateChange
        const hydrateUserDeduplicated = (authUser: any): Promise<StudentUser> => {
          const sig = `${authUser.id}::${authUser.email_confirmed_at || ''}::${authUser.updated_at || ''}`;
          if (profileHydrationRef.current && profileHydrationRef.current.signature === sig) {
            return profileHydrationRef.current.promise;
          }
          const promise = fetchAuthenticatedUserProfile(supabase, authUser);
          profileHydrationRef.current = { signature: sig, promise };
          return promise;
        };

        const initializeAuthAndProcessCallback = async () => {
          if (typeof window === 'undefined') {
            if (isMounted) setIsAuthInitializing(false);
            return;
          }

          const rawSearch = window.location.search;
          const rawHash = window.location.hash;
          const callbackSignature = `${rawSearch}${rawHash}`;

          const searchParams = new URLSearchParams(rawSearch);
          // Handle potential double-# fragments gracefully if an old email link had #profile-setup#access_token=...
          const normalizedHash = rawHash.replace(/^#/, '').replace(/#/g, '&');
          const hashParams = new URLSearchParams(normalizedHash);

          const errorParam = searchParams.get('error') || hashParams.get('error');
          const errorCode = searchParams.get('error_code') || hashParams.get('error_code');
          const errorDescription =
            searchParams.get('error_description') || hashParams.get('error_description');

          const codeParam = searchParams.get('code');
          const tokenHashParam = searchParams.get('token_hash') || hashParams.get('token_hash');
          const typeParam = searchParams.get('type') || hashParams.get('type');
          const hasImplicitToken =
            hashParams.has('access_token') || hashParams.has('refresh_token');

          if (typeParam === 'recovery') {
            isPasswordRecoveryFlowRef.current = true;
          }

          const hasCallbackParams = Boolean(
            errorParam ||
              errorCode ||
              errorDescription ||
              codeParam ||
              tokenHashParam ||
              hasImplicitToken ||
              typeParam === 'recovery'
          );

          const isNewCallbackToProcess =
            hasCallbackParams && processedAuthCallbackRef.current !== callbackSignature;

          if (isNewCallbackToProcess) {
            processedAuthCallbackRef.current = callbackSignature;
          }

          // 1. Wait for Supabase's built-in detectSessionInUrl initialization first before any manual exchange
          // so a single-use PKCE ?code= is never exchanged twice concurrently.
          let {
            data: { session },
            error: sessionError
          } = await supabase.auth.getSession();

          let sessionUser = session?.user ?? null;
          let callbackError: string | null = null;

          // 2. Coordinate manual token/code exchange with detectSessionInUrl:
          // - token_hash + type (OTP link) is NEVER consumed automatically by detectSessionInUrl, so always verify it even if a prior session was cached.
          // - codeParam (PKCE) and standard implicit hashes ARE consumed by detectSessionInUrl during getSession(), so only exchange manually if !sessionUser.
          if (isNewCallbackToProcess) {
            let didManualExchange = false;

            if (tokenHashParam && typeParam) {
              didManualExchange = true;
              const { error: otpErr } = await supabase.auth.verifyOtp({
                token_hash: tokenHashParam,
                type: typeParam as any
              });
              if (otpErr) {
                callbackError = otpErr.message;
              }
            } else if (!sessionUser && codeParam) {
              didManualExchange = true;
              const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(codeParam);
              if (exchangeErr) {
                callbackError = exchangeErr.message;
              }
            } else if (!sessionUser && hasImplicitToken && rawHash.indexOf('#', 1) !== -1) {
              // Recovery for legacy links with double hash (#profile-setup#access_token=...)
              didManualExchange = true;
              const accessToken = hashParams.get('access_token');
              const refreshToken = hashParams.get('refresh_token');
              if (accessToken && refreshToken) {
                const { error: setSessionErr } = await supabase.auth.setSession({
                  access_token: accessToken,
                  refresh_token: refreshToken
                });
                if (setSessionErr) {
                  callbackError = setSessionErr.message;
                }
              }
            }

            if (didManualExchange) {
              // Re-read session after manual exchange attempt
              const refreshed = await supabase.auth.getSession();
              session = refreshed.data.session;
              sessionError = refreshed.error;
              sessionUser = session?.user ?? null;
            }
          }

          // 3. Always verify the cached sessionUser against Supabase server via getUser()
          // so that if an account was deleted in Supabase Dashboard, the stale local JWT is immediately cleared.
          if (sessionUser) {
            const { data: freshUserData, error: freshUserErr } = await supabase.auth.getUser();
            if (freshUserData?.user) {
              sessionUser = freshUserData.user;
            } else if (!freshUserErr || isDeletedOrInvalidAuthUserError(freshUserErr)) {
              const staleUserId = sessionUser.id;
              sessionUser = null;
              await signOutCurrentUser(supabase, staleUserId);
            }
          }

          if (hasCallbackParams) {
            cleanUpAuthCallbackUrl();
          }

          if (!isMounted) return;

          // 4. Only display an expired/invalid link error if NO valid session was established
          if ((errorParam || errorCode || errorDescription || callbackError) && !sessionUser) {
            isPasswordRecoveryFlowRef.current = false;
            const rawErrText = (
              callbackError ||
              errorDescription ||
              errorParam ||
              ''
            )
              .replace(/\+/g, ' ')
              .trim();
            const lowerDesc = rawErrText.toLowerCase();
            const friendlyError =
              errorCode === 'otp_expired' ||
              lowerDesc.includes('expired') ||
              lowerDesc.includes('invalid')
                ? 'This email verification or recovery link has expired or has already been used. Please log in if your account is already verified, or request a new link.'
                : rawErrText || 'Email verification could not be completed. Please try again.';

            setAuthCallbackBanner({ type: 'error', text: friendlyError });
            setCurrentTab('login');
            setIsAuthInitializing(false);
            return;
          }

          // 5. Preserve password recovery routing — never let normal landing or profile-setup redirect overwrite it
          if ((isPasswordRecoveryFlowRef.current || typeParam === 'recovery') && sessionUser) {
            isPasswordRecoveryFlowRef.current = true;
            setAuthCallbackBanner(null);
            if (sessionUser.email_confirmed_at) {
              const hydrated = await hydrateUserDeduplicated(sessionUser);
              if (isMounted) {
                setUser(hydrated);
                try {
                  localStorage.setItem('studyvault_active_user', JSON.stringify(hydrated));
                } catch {}
              }
            }
            if (isMounted) {
              setCurrentTab('reset-password');
              setIsAuthInitializing(false);
            }
            return;
          }

          if (!sessionError && sessionUser) {
            const isVerified = Boolean(sessionUser.email_confirmed_at);

            if (!isVerified) {
              // User is still unverified
              setPendingVerificationEmail(sessionUser.email || null);
              setUser(null);
              try {
                localStorage.removeItem('studyvault_active_user');
              } catch {}
              await supabase.auth.signOut().catch(() => {});
              setCurrentTab('login');
              setIsAuthInitializing(false);
              return;
            }

            // User's email_confirmed_at is verified
            setPendingVerificationEmail(null);
            const hydrated = await hydrateUserDeduplicated(sessionUser);
            if (!isMounted) return;

            setUser(hydrated);
            try {
              localStorage.setItem('studyvault_active_user', JSON.stringify(hydrated));
            } catch {}

            // Re-check recovery ref in case PASSWORD_RECOVERY event fired while profile was hydrating
            if (isPasswordRecoveryFlowRef.current) {
              setAuthCallbackBanner(null);
              setCurrentTab('reset-password');
              setIsAuthInitializing(false);
              return;
            }

            if (!hydrated.setupCompleted) {
              setAuthCallbackBanner(null);
              setCurrentTab('profile-setup');
              if (isNewCallbackToProcess && typeParam !== 'recovery') {
                triggerToast('Email verified! Welcome to Xeusar. Please complete your profile setup.');
              }
            } else if (isNewCallbackToProcess && typeParam !== 'recovery') {
              setAuthCallbackBanner(null);
              setCurrentTab('landing');
              triggerToast(`Email verified! Welcome to Xeusar, ${hydrated.name}.`);
            } else {
              setCurrentTab((prev) =>
                prev === 'login' || prev === 'signup' || prev === 'profile-setup'
                  ? 'landing'
                  : prev
              );
            }
          } else if (!sessionUser) {
            clearUserSpecificLocalState();
            setUser(null);
          }

          setIsAuthInitializing(false);
        };

        initializeAuthAndProcessCallback().catch(() => {
          if (isMounted) setIsAuthInitializing(false);
        });

        // Listen for live Supabase Auth state transitions (including email verification completion & password recovery)
        const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
          if (!isMounted) return;

          if (event === 'PASSWORD_RECOVERY') {
            isPasswordRecoveryFlowRef.current = true;
            setAuthCallbackBanner(null);
            setCurrentTab('reset-password');
            if (session?.user?.email_confirmed_at) {
              const hydrated = await hydrateUserDeduplicated(session.user);
              if (isMounted) {
                setUser(hydrated);
                try {
                  localStorage.setItem('studyvault_active_user', JSON.stringify(hydrated));
                } catch {}
              }
            }
            return;
          }

          if (session?.user) {
            let activeAuthUser: any = session.user;
            const { data: freshUserData, error: freshUserErr } = await supabase.auth.getUser();
            if (freshUserData?.user) {
              activeAuthUser = freshUserData.user;
            } else if (!freshUserErr || isDeletedOrInvalidAuthUserError(freshUserErr)) {
              await signOutCurrentUser(supabase, activeAuthUser.id);
              if (isMounted) {
                setUser(null);
                setCurrentTab('landing');
              }
              return;
            }

            const isVerified = Boolean(activeAuthUser.email_confirmed_at);

            if (!isVerified) {
              setPendingVerificationEmail(activeAuthUser.email || null);
              setUser(null);
              try {
                localStorage.removeItem('studyvault_active_user');
              } catch {}
              setCurrentTab('login');
              return;
            }

            setPendingVerificationEmail(null);
            const hydrated = await hydrateUserDeduplicated(activeAuthUser);
            if (!isMounted) return;

            setUser(hydrated);
            try {
              localStorage.setItem('studyvault_active_user', JSON.stringify(hydrated));
            } catch {}

            if (isPasswordRecoveryFlowRef.current) {
              setCurrentTab('reset-password');
              return;
            }

            if (!hydrated.setupCompleted) {
              setCurrentTab((prev) =>
                prev === 'reset-password' ? 'reset-password' : 'profile-setup'
              );
            }
          } else if (event === 'SIGNED_OUT') {
            isPasswordRecoveryFlowRef.current = false;
            profileHydrationRef.current = null;
            clearUserSpecificLocalState();
            setUser(null);
          }
        });

        return () => {
          isMounted = false;
          supabase.removeChannel(channel);
          authListener?.subscription?.unsubscribe();
        };
      } catch {
        setIsAuthInitializing(false);
      }
    } else {
      setIsAuthInitializing(false);
    }
  }, [supabaseConfig.isConnected, supabaseConfig.url, supabaseConfig.anonKey]);

  // Enforce protected routes & email verification via Supabase Auth email_confirmed_at
  // Unregistered users can only access 'landing', 'browse' (Study Library), and auth pages; all other pages require sign-in/registration.
  useEffect(() => {
    if (isAuthInitializing) return;

    // Ensure an in-flight auth callback in the URL is never interrupted by route guards
    const searchParams = new URLSearchParams(window.location.search);
    const rawHash = window.location.hash.startsWith('#')
      ? window.location.hash.substring(1)
      : window.location.hash;
    const normalizedHashQuery = rawHash.replace(/#/g, '&');
    const hashParams = new URLSearchParams(normalizedHashQuery);
    const hasActiveCallbackParams = Boolean(
      searchParams.get('code') ||
        searchParams.get('token_hash') ||
        hashParams.get('access_token') ||
        hashParams.get('refresh_token') ||
        hashParams.get('token_hash')
    );
    if (hasActiveCallbackParams) return;

    // Features restricted to registered & verified users only (unregistered users may only access 'landing' and 'browse' Library)
    const isRegisteredOnlyTab =
      currentTab === 'profile-setup' ||
      currentTab === 'profile-management' ||
      currentTab === 'explore' ||
      currentTab === 'program' ||
      currentTab === 'university' ||
      currentTab === 'forum';

    const isDashboardOrProfileSetupView = isRegisteredOnlyTab || currentTab === 'browse';

    let isCancelled = false;

    const verifySessionAndEnforceGuard = async () => {
      if (isAdminOnlyTab(currentTab) && !isAdminAccount(user)) {
        setCurrentTab('landing');
        return;
      }

      const supabase = supabaseConfig.isConnected
        ? getSupabaseInstance(supabaseConfig)
        : null;

      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (isCancelled) return;

        let sessionUser = data.session?.user ?? null;

        if (sessionUser) {
          const { data: freshUserData, error: freshUserErr } = await supabase.auth.getUser();
          if (isCancelled) return;
          if (freshUserData?.user) {
            sessionUser = freshUserData.user;
          } else {
            const status = Number((freshUserErr as any)?.status || 0);
            const code = String((freshUserErr as any)?.code || '').toLowerCase();
            const msg = String(freshUserErr?.message || '').toLowerCase();
            if (
              !freshUserErr ||
              status === 401 ||
              status === 403 ||
              status === 404 ||
              code === 'user_not_found' ||
              code === 'session_not_found' ||
              msg.includes('does not exist') ||
              msg.includes('user not found') ||
              msg.includes('jwt')
            ) {
              const staleId = sessionUser.id;
              sessionUser = null;
              await signOutCurrentUser(supabase, staleId);
              if (!isCancelled) {
                setUser(null);
              }
            }
          }
        } else if (user && !user.isGuest) {
          // If Supabase is connected and has no active session, never keep a stale local user logged in
          clearUserSpecificLocalState(user.id);
          setUser(null);
        }

        // Explicitly check email_confirmed_at on the Supabase Auth user
        if (sessionUser && !sessionUser.email_confirmed_at) {
          if (sessionUser.email && pendingVerificationEmail !== sessionUser.email) {
            setPendingVerificationEmail(sessionUser.email);
          }
          if (user) {
            setUser(null);
            try {
              localStorage.removeItem('studyvault_active_user');
            } catch {}
          }
          if (isDashboardOrProfileSetupView) {
            if (isRegisteredOnlyTab && !isAdminOnlyTab(currentTab)) {
              setPostLoginDestination(currentTab);
            }
            setCurrentTab('login');
          }
          return;
        }

        // If user has a pending unverified email (e.g. after signup/login attempt where session is null or unconfirmed)
        if (pendingVerificationEmail && (!sessionUser || !sessionUser.email_confirmed_at)) {
          if (isDashboardOrProfileSetupView) {
            if (isRegisteredOnlyTab && !isAdminOnlyTab(currentTab)) {
              setPostLoginDestination(currentTab);
            }
            setCurrentTab('login');
          }
          return;
        }

        const hasConfirmedSupabaseEmail = Boolean(
          sessionUser && sessionUser.email_confirmed_at
        );
        const isVerifiedAuthenticated = hasConfirmedSupabaseEmail;

        // Block unverified local user objects from accessing profile-setup or any dashboard view
        if (user && !user.isGuest && !hasConfirmedSupabaseEmail) {
          clearUserSpecificLocalState(user.id);
          setUser(null);
          if (isDashboardOrProfileSetupView && isRegisteredOnlyTab) {
            setCurrentTab('login');
          }
          return;
        }

        // Unregistered users can ONLY access 'landing' and 'browse' (Library).
        // Any attempt to access other pages redirects to the sign-in/login window first.
        if (isRegisteredOnlyTab && !isVerifiedAuthenticated) {
          if (isAdminOnlyTab(currentTab)) {
            setCurrentTab('landing');
          } else {
            setPostLoginDestination(currentTab);
            setCurrentTab('login');
          }
          return;
        }

        // Redirect verified users who haven't completed onboarding immediately to profile-setup
        if (
          isVerifiedAuthenticated &&
          user &&
          !user.isGuest &&
          user.setupCompleted === false &&
          currentTab !== 'profile-setup' &&
          currentTab !== 'reset-password' &&
          !isPasswordRecoveryFlowRef.current
        ) {
          setCurrentTab('profile-setup');
        }
        return;
      }

      // Fallback guard when Supabase client is not connected
      const isVerifiedLocal = Boolean(
        user && !user.isGuest && (user.emailConfirmedAt || user.emailConfirmed === true)
      );

      if (pendingVerificationEmail && isDashboardOrProfileSetupView) {
        setCurrentTab('login');
        return;
      }

      if (isRegisteredOnlyTab && !isVerifiedLocal) {
        if (isAdminOnlyTab(currentTab)) {
          setCurrentTab('landing');
        } else {
          setPostLoginDestination(currentTab);
          setCurrentTab('login');
        }
        return;
      }

      if (
        isVerifiedLocal &&
        user?.setupCompleted === false &&
        currentTab !== 'profile-setup' &&
        currentTab !== 'reset-password' &&
        !isPasswordRecoveryFlowRef.current
      ) {
        setCurrentTab('profile-setup');
      }
    };

    verifySessionAndEnforceGuard();

    return () => {
      isCancelled = true;
    };
  }, [
    currentTab,
    user,
    isAuthInitializing,
    pendingVerificationEmail,
    supabaseConfig.isConnected,
    supabaseConfig.url,
    supabaseConfig.anonKey,
  ]);

  // Extract distinct courses (by course name / uploader's course) for quick navigation
  const availableCourses = useMemo(() => {
    const set = new Set<string>();
    notes.forEach(n => {
      const displayCourse = getNoteCourseDisplay(n);
      if (displayCourse) set.add(displayCourse);
    });
    return Array.from(set).sort();
  }, [notes]);

  // Extract distinct academic years dynamically
  const availableYears = useMemo(() => {
    const set = new Set<string>();
    notes.forEach(n => {
      if (n.academicYear) set.add(String(n.academicYear));
    });
    return Array.from(set).sort().reverse();
  }, [notes]);

  // Extract distinct course categories / subjects dynamically (including standard categories like Engineering)
  const availableSubjects = useMemo(() => {
    const set = new Set<string>(
      SUBJECT_OPTIONS.filter(s => s !== 'All Subjects')
    );
    notes.forEach(n => {
      const cat = getNoteCourseCategory(n);
      if (cat) set.add(cat);
    });
    return ['All Subjects', ...Array.from(set)];
  }, [notes]);

  // Filtered & Sorted notes (Unified Study Library; restricts private/non-public notes for public visitors)
  const isRegisteredUserForVisibility = Boolean(
    user && !user.isGuest && (user.emailConfirmed === true || Boolean(user.emailConfirmedAt))
  );

  const publicVisibleNotes = useMemo(() => {
    return notes.filter(note => {
      const isPrivateOrRestricted =
        Boolean(note.isRestricted) || String(note.visibility || '').toLowerCase() === 'private';
      if (!isPrivateOrRestricted) return true;
      if (isRegisteredUserForVisibility && canUserDeleteNote(note, user)) return true;
      return isRegisteredUserForVisibility && isAdminAccount(user);
    });
  }, [notes, isRegisteredUserForVisibility, user]);

  const filteredNotes = useMemo(() => {
    const q = filters.searchQuery.trim().toLowerCase();

    return publicVisibleNotes
      .filter(note => {
        const noteCategory = getNoteCourseCategory(note);
        const noteCourseDisplay = getNoteCourseDisplay(note);

        if (q) {
          const matchTitle = note.title.toLowerCase().includes(q);
          const matchCategory = noteCategory.toLowerCase().includes(q);
          const matchCourseDisplay = noteCourseDisplay.toLowerCase().includes(q);
          const matchCourseName = (note.courseName || '').toLowerCase().includes(q);
          const matchProgram = (note.programName || '').toLowerCase().includes(q);
          const matchUploader = (note.uploaderName || '').toLowerCase().includes(q);
          const matchSubj = note.subject.toLowerCase().includes(q);
          const matchProf = note.professor.toLowerCase().includes(q);
          const matchDesc = note.description.toLowerCase().includes(q);
          const matchTags = note.tags.some(t => t.toLowerCase().includes(q));
          if (
            !matchTitle &&
            !matchCategory &&
            !matchCourseDisplay &&
            !matchCourseName &&
            !matchProgram &&
            !matchUploader &&
            !matchSubj &&
            !matchProf &&
            !matchDesc &&
            !matchTags
          ) {
            return false;
          }
        }

        if (filters.programId && filters.programId !== 'all') {
          if (!noteBelongsToProgram(note, filters.programId)) {
            return false;
          }
        }

        if (filters.semesterNumber && filters.semesterNumber !== 'all') {
          const semNum = parseInt(filters.semesterNumber, 10);
          if (!isNaN(semNum) && note.semesterNumber !== semNum) {
            return false;
          }
        }

        if (filters.materialType !== 'all' && note.materialType !== filters.materialType) {
          return false;
        }

        if (
          filters.subject !== 'all' &&
          noteCategory !== filters.subject &&
          note.subject !== filters.subject
        ) {
          return false;
        }

        if (
          filters.courseCode !== 'all' &&
          noteCourseDisplay !== filters.courseCode &&
          note.courseName !== filters.courseCode &&
          note.courseCode !== filters.courseCode
        ) {
          return false;
        }

        if (filters.academicYear !== 'all' && String(note.academicYear) !== filters.academicYear) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (filters.sortBy === 'popular') {
          return b.downloadsCount - a.downloadsCount;
        }
        if (filters.sortBy === 'pages') {
          return b.pageCount - a.pageCount;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [publicVisibleNotes, filters]);

  // Document Handlers
  const handlePreviewNote = (note: StudyNote) => {
    setPreviewNote(note);
  };

  const handleDownloadNote = async (note: StudyNote) => {
    const nextDownloads = incrementDownloadCountLocal(note.id, true);
    const supabase = getSupabaseInstance(supabaseConfig);
    setNotes(prev =>
      prev.map(n => (n.id === note.id ? { ...n, downloadsCount: n.downloadsCount + 1 } : n))
    );
    setGlobalMetrics(prev => ({
      ...prev,
      totalDownloadsCount: prev.totalDownloadsCount + 1
    }));

    syncNoteDownloadToSupabase(supabase, note.id, nextDownloads)
      .then((serverCount) => {
        if (typeof serverCount === 'number') {
          setNotes(prev =>
            prev.map(n => (n.id === note.id ? { ...n, downloadsCount: serverCount } : n))
          );
        }
        refreshGlobalMetrics().catch(() => {});
      })
      .catch(() => {});

    const { blobUrl } = await resolveViewablePdfForNote(note);
    const cleanDownloadName =
      note.fileName ||
      `${getNoteCourseDisplay(note).replace(/[^a-zA-Z0-9_-]+/g, '_')}_Notes.pdf`;
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = cleanDownloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

    triggerToast(`Downloaded "${cleanDownloadName}"`);
  };

  const handleUpvoteNote = (noteId: string) => {
    if (!isRegisteredUser) {
      triggerToast('Unregistered visitors can only view and download materials. Sign in to upvote.');
      return;
    }
    const { upvoted, count } = toggleUpvoteLocal(noteId, user?.id);
    const supabase = getSupabaseInstance(supabaseConfig);
    syncNoteUpvoteToSupabase(supabase, noteId, user?.id, upvoted, count).catch(() => {});
    setNotes(prev =>
      prev.map(n =>
        n.id === noteId ? { ...n, upvotesCount: count, hasUpvoted: upvoted } : n
      )
    );

    if (previewNote && previewNote.id === noteId) {
      setPreviewNote(prev =>
        prev ? { ...prev, upvotesCount: count, hasUpvoted: upvoted } : null
      );
    }

    triggerToast(upvoted ? 'Upvoted study resource!' : 'Removed upvote');
  };

  const handleUploadSuccess = (newNote: StudyNote, options?: { openPreview?: boolean }) => {
    const nextNotes = [newNote, ...notes.filter(n => n.id !== newNote.id)];
    setNotes(nextNotes);
    const supabase = getSupabaseInstance(supabaseConfig);
    refreshGlobalMetrics(nextNotes).catch(() => {});
    syncProgramsFromSupabase(supabase, nextNotes).catch(() => {});
    syncUniversitiesFromSupabase(supabase, nextNotes).catch(() => {});
    if (newNote.isUnsynced) {
      triggerToast(
        newNote.syncError ||
          `"${newNote.title}" saved locally only — run the Supabase SQL migration to share across accounts.`
      );
      return;
    }
    setCurrentTab('browse');
    if (options?.openPreview !== false) {
      setPreviewNote(newNote);
    }
    triggerToast(
      isAdminAccount(user)
        ? `"${newNote.title}" published to Study Library & ${newNote.programName || 'My Program'}!`
        : `"${newNote.title}" published to Study Library!`
    );
  };

  const handleDeleteSharedNote = async (note: StudyNote) => {
    if (!canUserDeleteNote(note, user)) {
      triggerToast('Permission denied: Only the uploader can delete this document.');
      return;
    }
    try {
      const supabase = getSupabaseInstance(supabaseConfig);
      if (!supabase && !note.isUnsynced && !note.id.startsWith('seed-')) {
        triggerToast('Database connection is required to permanently delete this upload.');
        return;
      }
      await deleteSharedResource(note.id, supabase, user, note);
      const remainingNotes = notes.filter(n => n.id !== note.id);
      setNotes(remainingNotes);
      if (previewNote?.id === note.id) {
        setPreviewNote(null);
      }
      refreshGlobalMetrics(remainingNotes).catch(() => {});
      triggerToast(`Permanently deleted "${note.title}" from the site and database.`);
    } catch (err: any) {
      triggerToast(err?.message || 'Only the uploader can delete this document.');
    }
  };

  const handleSaveEditedNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNote) return;
    if (!canUserDeleteNote(editingNote, user)) {
      triggerToast('Permission denied: Only the uploader can edit this document.');
      setEditingNote(null);
      return;
    }
    try {
      const supabase = getSupabaseInstance(supabaseConfig);
      const updated = await updateSharedResource({
        noteId: editingNote.id,
        title: editingNote.title,
        description: editingNote.description,
        courseCode: editingNote.courseCode,
        courseName: editingNote.courseName,
        subject: editingNote.subject,
        materialType: editingNote.materialType,
        semesterNumber: editingNote.semesterNumber,
        programId: editingNote.programId,
        programName: editingNote.programName,
        professor: editingNote.professor,
        supabaseClient: supabase,
        currentUser: user
      });
      if (updated) {
        setNotes(prev => prev.map(n => (n.id === updated.id ? updated : n)));
        if (previewNote?.id === updated.id) {
          setPreviewNote(updated);
        }
        triggerToast(`Updated "${updated.title}" across Study Library & My Program`);
      }
    } catch (err: any) {
      triggerToast(err?.message || 'Only the uploader can edit this document.');
    }
    setEditingNote(null);
  };

  const isRegisteredUser = Boolean(
    user && !user.isGuest && (user.emailConfirmed === true || Boolean(user.emailConfirmedAt))
  );
  const isAdmin = isAdminAccount(user);

  const navigateToPath = (rawPath: string) => {
    const targetPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    const cleanPath = targetPath.replace(/\/+$/, '') || '/';
    isPasswordRecoveryFlowRef.current = false;

    if (cleanPath.startsWith('/resources/')) {
      const resId = parseResourceIdFromPath(cleanPath);
      setActiveResourceId(resId);
      setCurrentTab('resource');
      if (typeof window !== 'undefined' && window.location.pathname !== cleanPath) {
        window.history.pushState({}, document.title, cleanPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setActiveResourceId(null);

    if (cleanPath === '/past-papers') {
      setFilters(prev => ({
        ...prev,
        searchQuery: '',
        materialType: 'past_exam',
        subject: 'all',
        courseCode: 'all',
        academicYear: 'all'
      }));
      setCurrentTab('browse');
      if (typeof window !== 'undefined' && window.location.pathname !== '/past-papers') {
        window.history.pushState({}, document.title, '/past-papers');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (cleanPath.startsWith('/subject/')) {
      const subjName = parseSubjectFromPath(cleanPath, availableSubjects);
      setFilters(prev => ({
        ...prev,
        searchQuery: '',
        materialType: 'all',
        subject: subjName || 'all',
        courseCode: 'all',
        academicYear: 'all'
      }));
      setCurrentTab('browse');
      if (typeof window !== 'undefined' && window.location.pathname !== cleanPath) {
        window.history.pushState({}, document.title, cleanPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (cleanPath === '/library' || cleanPath === '/browse') {
      setFilters(prev => ({
        ...prev,
        materialType: 'all',
        subject: 'all',
        courseCode: 'all',
        academicYear: 'all'
      }));
      handleNavigateTab('browse');
      return;
    }

    if (
      cleanPath === '/about' ||
      cleanPath === '/faq' ||
      cleanPath === '/terms' ||
      cleanPath === '/copyright' ||
      cleanPath === '/contact'
    ) {
      handleOpenInfoCenter(cleanPath.slice(1) as InfoCenterSectionId);
      return;
    }

    if (cleanPath === '/apps' || cleanPath === '/apps/pdf-editor') {
      const targetApp: BuiltInAppId | null = cleanPath === '/apps/pdf-editor' ? 'pdf-editor' : null;
      setActiveAppId(targetApp);
      setCurrentTab('apps');
      if (typeof window !== 'undefined' && window.location.pathname !== cleanPath) {
        window.history.pushState({}, document.title, cleanPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (cleanPath === '/products') {
      handleNavigateTab('products');
      return;
    }

    if (cleanPath === '/privacy' || cleanPath === '/privacy-policy') {
      handleNavigateTab('privacy');
      return;
    }

    handleNavigateTab('landing');
  };

  const handleOpenResourcePage = (note: StudyNote) => {
    const resourcePath = getResourcePath(note);
    setActiveResourceId(note.id);
    setCurrentTab('resource');
    if (typeof window !== 'undefined' && window.location.pathname !== resourcePath) {
      window.history.pushState({}, document.title, resourcePath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenInfoCenter = (section: InfoCenterSectionId = 'about') => {
    isPasswordRecoveryFlowRef.current = false;
    setActiveResourceId(null);
    setInfoCenterSection(section);
    setCurrentTab('about');
    if (typeof window !== 'undefined') {
      const targetPath = `/${section}`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, document.title, targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateTab = (targetTab: AppTab) => {
    if (targetTab !== 'reset-password') {
      isPasswordRecoveryFlowRef.current = false;
    }

    if (targetTab !== 'resource') {
      setActiveResourceId(null);
    }

    if (isAdminOnlyTab(targetTab) && !isAdmin) {
      setCurrentTab('landing');
      triggerToast('This section is currently available to admin accounts only.');
      return;
    }

    const isPublicTab =
      targetTab === 'landing' ||
      targetTab === 'browse' ||
      targetTab === 'apps' ||
      targetTab === 'resource' ||
      targetTab === 'about' ||
      targetTab === 'products' ||
      targetTab === 'privacy' ||
      targetTab === 'login' ||
      targetTab === 'signup' ||
      targetTab === 'forgot-password' ||
      targetTab === 'reset-password';

    if (!isPublicTab && !isRegisteredUser) {
      setPostLoginDestination(targetTab);
      setCurrentTab('login');
      triggerToast('Please sign in or register an account to access this page.');
      return;
    }

    if (isRegisteredUser && user?.setupCompleted === false && targetTab !== 'profile-setup' && targetTab !== 'reset-password') {
      setCurrentTab('profile-setup');
      return;
    }

    if (targetTab === 'about') {
      setInfoCenterSection('about');
    }

    if (typeof window !== 'undefined') {
      let nextUrl: string | null = null;
      if (targetTab === 'products') {
        nextUrl = '/products';
      } else if (targetTab === 'apps') {
        nextUrl = activeAppId === 'pdf-editor' ? '/apps/pdf-editor' : '/apps';
      } else if (targetTab === 'privacy') {
        nextUrl = '/privacy';
      } else if (targetTab === 'about') {
        nextUrl = '/about';
      } else if (targetTab === 'browse') {
        if (filters.materialType === 'past_exam' && filters.subject === 'all' && !filters.searchQuery) {
          nextUrl = '/past-papers';
        } else if (filters.subject !== 'all' && filters.materialType === 'all' && !filters.searchQuery) {
          nextUrl = getSubjectPath(filters.subject);
        } else {
          nextUrl = '/library';
        }
      } else if (targetTab === 'landing') {
        nextUrl = '/';
      }
      if (nextUrl && window.location.pathname + window.location.hash !== nextUrl) {
        window.history.pushState({}, document.title, nextUrl);
      }
    }

    if (
      targetTab === 'browse' ||
      targetTab === 'explore' ||
      targetTab === 'program' ||
      targetTab === 'university'
    ) {
      const supabase = getSupabaseInstance(supabaseConfig);
      if (supabase) {
        fetchAllNotes(supabase, user?.id).then((res) => {
          setNotes(res.notes);
          syncProgramsFromSupabase(supabase, res.notes).catch(() => {});
          syncUniversitiesFromSupabase(supabase, res.notes).catch(() => {});
        }).catch(() => {});
      }
    }

    setCurrentTab(targetTab);
  };

  // Resolve resource state for dedicated public resource view
  const activeResourceResolution = useMemo(() => {
    if (currentTab !== 'resource' || !activeResourceId) {
      return { note: null as StudyNote | null, status: 'not-found' as const };
    }
    const matched = notes.find(n => String(n.id) === String(activeResourceId));
    if (!matched) {
      return {
        note: null,
        status: isLoading ? ('loading' as const) : ('not-found' as const)
      };
    }
    const isPrivateOrRestricted =
      Boolean(matched.isRestricted) ||
      String(matched.visibility || '').toLowerCase() === 'private';
    const hasPrivateAccess =
      !isPrivateOrRestricted ||
      (isRegisteredUser && (canUserDeleteNote(matched, user) || isAdmin));

    if (!hasPrivateAccess) {
      return { note: null, status: 'restricted' as const };
    }

    return {
      note: matched,
      status: isPrivateOrRestricted && !isNoteIndexable(matched) ? ('restricted' as const) : ('ready' as const)
    };
  }, [currentTab, activeResourceId, notes, isLoading, isRegisteredUser, user, isAdmin]);

  // Synchronize Library filter URL cleanly between /library, /past-papers, and /subject/:slug
  useEffect(() => {
    if (currentTab !== 'browse' || typeof window === 'undefined') return;
    let desiredPath = '/library';
    if (
      filters.materialType === 'past_exam' &&
      filters.subject === 'all' &&
      !filters.searchQuery.trim() &&
      filters.courseCode === 'all' &&
      filters.academicYear === 'all'
    ) {
      desiredPath = '/past-papers';
    } else if (
      filters.subject !== 'all' &&
      filters.materialType === 'all' &&
      !filters.searchQuery.trim() &&
      filters.courseCode === 'all' &&
      filters.academicYear === 'all'
    ) {
      desiredPath = getSubjectPath(filters.subject);
    }
    if (window.location.pathname !== desiredPath) {
      window.history.replaceState({}, document.title, desiredPath);
    }
  }, [
    currentTab,
    filters.materialType,
    filters.subject,
    filters.searchQuery,
    filters.courseCode,
    filters.academicYear
  ]);

  // Dynamically update document <title>, description, canonical URL, Open Graph, robots & JSON-LD
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentPath = window.location.pathname || '/';
    if (currentTab === 'landing') {
      applySeoMetadata(buildHomeSeoMetadata());
    } else if (currentTab === 'browse') {
      applySeoMetadata(buildLibrarySeoMetadata(filters, currentPath, filteredNotes.length));
    } else if (currentTab === 'resource') {
      applySeoMetadata(
        buildResourceSeoMetadata(
          activeResourceResolution.note,
          activeResourceResolution.status,
          currentPath
        )
      );
    } else if (currentTab === 'apps') {
      applySeoMetadata(buildAppsSeoMetadata(activeAppId));
    } else if (currentTab === 'about') {
      applySeoMetadata(buildInfoCenterSeoMetadata(infoCenterSection));
    } else if (currentTab === 'products') {
      applySeoMetadata(buildProductsSeoMetadata());
    } else if (currentTab === 'privacy') {
      applySeoMetadata(buildPrivacySeoMetadata());
    } else {
      applySeoMetadata(buildPrivateRouteSeoMetadata(currentPath));
    }
  }, [
    currentTab,
    activeAppId,
    infoCenterSection,
    filters,
    filteredNotes.length,
    activeResourceResolution.note,
    activeResourceResolution.status
  ]);

  const handleOpenMyProgram = () => {
    if (!isAdmin) {
      triggerToast('My Program is currently restricted to admin accounts.');
      return;
    }
    if (!isRegisteredUser) {
      setPostLoginDestination('program');
      setCurrentTab('login');
      triggerToast('Please sign in or register an account to access My Program.');
      return;
    }
    if (user?.setupCompleted === false) {
      setCurrentTab('profile-setup');
      return;
    }
    if (user?.programId || user?.program || user?.majorOrField) {
      let targetProgramId = user.programId;
      if (!targetProgramId && (user.program || user.majorOrField)) {
        const sysProg = ensureSystemProgramForRegisteredStudent({
          studentId: user.id,
          programName: user.program || user.majorOrField,
          degreeTier: user.degreeTier
        });
        if (sysProg) {
          targetProgramId = sysProg.id;
        }
      }
      if (targetProgramId) {
        setSelectedProgramId(targetProgramId);
      }
      setProgramSubTab('overview');
      setCurrentTab('program');
    } else {
      setIsProgramSetupOpen(true);
    }
  };

  const handleSelectProgram = (program: string | AcademicProgram, subTab: ProgramTabKey = 'overview') => {
    if (!isAdmin) {
      triggerToast('Academic Programs are currently restricted to admin accounts.');
      return;
    }
    if (!isRegisteredUser) {
      setPostLoginDestination('program');
      setCurrentTab('login');
      triggerToast('Please sign in or register an account to view academic programs.');
      return;
    }
    const progId = typeof program === 'string' ? program : program.id;
    setSelectedProgramId(progId);
    setProgramSubTab(subTab);
    setCurrentTab('program');
  };

  const handleSaveUserProgram = (program: AcademicProgram, semester?: string | number) => {
    if (!isRegisteredUser || !user) {
      setPostLoginDestination('landing');
      setCurrentTab('login');
      return;
    }
    const updatedUser: StudentUser = {
      ...user,
      degreeTier: program.degreeTier,
      program: program.name,
      programId: program.id,
      currentSemester: semester || 1
    };
    setUser(updatedUser);
    try {
      localStorage.setItem('studyvault_active_user', JSON.stringify(updatedUser));
    } catch {}
    triggerToast(`Enrolled in ${program.name} (${program.degreeTier})`);
    if (isAdmin) {
      setSelectedProgramId(program.id);
      setProgramSubTab('overview');
      setCurrentTab('program');
    }
  };

  const handleOpenMyUniversity = () => {
    handleOpenMyProgram();
  };

  const handleOpenExplore = () => {
    if (!isAdmin) {
      triggerToast('Explore Programs is currently restricted to admin accounts.');
      return;
    }
    if (!isRegisteredUser) {
      setPostLoginDestination('explore');
      setCurrentTab('login');
      triggerToast('Please sign in or register an account to explore programs.');
      return;
    }
    setCurrentTab('explore');
  };

  const handleSelectUniversity = (uniId: string) => {
    if (!isAdmin) {
      triggerToast('Academic Programs are currently restricted to admin accounts.');
      return;
    }
    if (!isRegisteredUser) {
      setPostLoginDestination('program');
      setCurrentTab('login');
      return;
    }
    setSelectedProgramId(uniId);
    setProgramSubTab('overview');
    setCurrentTab('program');
  };

  const handleSaveUserUniversity = (universityName: string, universityId?: string) => {
    if (!isRegisteredUser || !user) {
      setPostLoginDestination('university');
      setCurrentTab('login');
      return;
    }
    const updatedUser: StudentUser = {
      ...user,
      university: universityName,
      universityId: universityId
    };
    setUser(updatedUser);
    try {
      localStorage.setItem('studyvault_active_user', JSON.stringify(updatedUser));
    } catch {}
    triggerToast(`Primary campus set to ${universityName}`);
    if (universityId) {
      setSelectedUniversityId(universityId);
      setUniversitySubTab('overview');
      setCurrentTab('university');
    }
  };

  const handleOpenQuickUploadInLibrary = () => {
    if (!isRegisteredUser) {
      setPostLoginDestination('browse');
      setCurrentTab('login');
      triggerToast('Please sign in or register an account to upload study materials.');
      return;
    }
    if (user?.setupCompleted === false) {
      setCurrentTab('profile-setup');
      return;
    }
    setCurrentTab('browse');
    setIsQuickUploadOpen(true);
  };

  const handleSignOut = async () => {
    const previousUserId = user?.id;
    isPasswordRecoveryFlowRef.current = false;
    profileHydrationRef.current = null;
    const supabase = getSupabaseInstance(supabaseConfig);
    await signOutCurrentUser(supabase, previousUserId);
    setPendingVerificationEmail(null);
    setAuthCallbackBanner(null);
    setUser(null);
    setCurrentTab('login');
    triggerToast('Signed out of Xeusar account');
  };

  const handleOpenAuthOrProfileRoute = (
    mode: 'signin' | 'signup' | 'settings' | 'profile' = 'signin'
  ) => {
    if (mode === 'signin') {
      setCurrentTab('login');
      return;
    }
    if (mode === 'signup') {
      setCurrentTab('signup');
      return;
    }
    if (!user || user.isGuest || !user.emailConfirmed) {
      setPostLoginDestination('profile-management');
      setCurrentTab('login');
      return;
    }
    if (user.setupCompleted === false) {
      setCurrentTab('profile-setup');
      return;
    }
    setProfileSection(mode === 'settings' ? 'settings' : 'profile');
    setCurrentTab('profile-management');
  };

  return (
    <div className="min-h-screen bg-[#0A1019] text-[#EEF3FA] flex flex-col font-outfit relative overflow-x-clip selection:bg-[#38E1F2] selection:text-[#04222A]">
      {/* Top Verification Notification Banner for Unverified Users */}
      {pendingVerificationEmail && (
        <VerificationBanner
          email={pendingVerificationEmail}
          supabaseConfig={supabaseConfig}
          currentTab={currentTab}
          onNavigateToVerify={() => setCurrentTab('login')}
        />
      )}

      {/* WebGL Light Rays Atmospheric Background Effect - Intense Holographic Atmosphere */}
      <LightRays
        raysOrigin={rayOrigin}
        raysColor={rayColor}
        raysSpeed={1.2}
        lightSpread={1.3}
        rayLength={2.6}
        pulsating={rayPulsating}
        followMouse={true}
        mouseInfluence={0.18}
        noiseAmount={0.10}
        distortion={0.16}
        brightness={rayBrightness}
        scrollBlur={currentTab === 'landing' ? homeScrollBlur : 28}
      />

      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-24 md:bottom-6 right-4 md:right-6 left-4 md:left-auto z-50 bg-[#101826] text-[#EEF3FA] px-5 py-3 rounded-[10px] text-[14px] font-medium shadow-2xl border border-white/[0.12] flex items-center justify-center md:justify-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-[#38E1F2] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      {/* Top Floating Glass Navigation - Appears on landing page, Products, Information Center, and Privacy Policy */}
      {(currentTab === 'landing' ||
        currentTab === 'about' ||
        currentTab === 'products' ||
        currentTab === 'privacy') && (
        <Navbar
          currentTab={currentTab}
          setCurrentTab={tab => {
            if (tab === 'program' || tab === 'university') {
              handleOpenMyProgram();
            } else if (tab === 'explore') {
              handleOpenExplore();
            } else {
              handleNavigateTab(tab);
            }
          }}
          supabaseConfig={supabaseConfig}
          onOpenSupabaseModal={() => setIsSupabaseModalOpen(true)}
          user={user}
          onOpenAuthModal={handleOpenAuthOrProfileRoute}
          onOpenCodeDrawer={() => setIsCodeExportOpen(true)}
          onSignOut={handleSignOut}
        />
      )}

      {/* Floating Vertical Taskbar on Left Side (Detached from edge; hidden on overview/landing, about, products, privacy, and auth/setup pages) */}
      {currentTab !== 'landing' &&
        currentTab !== 'about' &&
        currentTab !== 'products' &&
        currentTab !== 'privacy' &&
        currentTab !== 'login' &&
        currentTab !== 'signup' &&
        currentTab !== 'forgot-password' &&
        currentTab !== 'reset-password' &&
        currentTab !== 'profile-setup' && (
          <VerticalTaskbar
            currentTab={
              currentTab === 'profile-management' || currentTab === 'resource' ? 'browse' : currentTab
            }
            setCurrentTab={handleNavigateTab}
            filters={filters}
            setFilters={setFilters}
            user={user}
            onOpenMyProgram={handleOpenMyProgram}
            onOpenMyUniversity={handleOpenMyProgram}
            onOpenExplore={handleOpenExplore}
            onOpenAuthModal={handleOpenAuthOrProfileRoute}
            onOpenCodeDrawer={() => setIsCodeExportOpen(true)}
            supabaseConfig={supabaseConfig}
            onOpenSupabaseModal={() => setIsSupabaseModalOpen(true)}
          />
        )}

      {/* Dedicated Custom Xeusar Login, Signup, and Password Recovery Pages */}
      {(currentTab === 'login' ||
        currentTab === 'signup' ||
        currentTab === 'forgot-password' ||
        currentTab === 'reset-password') && (
        <AuthPages
          mode={currentTab as AuthPageMode}
          onChangeMode={(nextMode) => {
            if (nextMode !== 'reset-password') {
              isPasswordRecoveryFlowRef.current = false;
            }
            setCurrentTab(nextMode);
          }}
          supabaseConfig={supabaseConfig}
          initialVerificationPendingEmail={pendingVerificationEmail}
          onVerificationPendingChange={setPendingVerificationEmail}
          externalBannerMessage={authCallbackBanner}
          onClearExternalBanner={() => setAuthCallbackBanner(null)}
          onAuthenticated={(authenticatedUser, isNewSignup) => {
            isPasswordRecoveryFlowRef.current = false;
            if (!authenticatedUser.emailConfirmed) {
              setPendingVerificationEmail(authenticatedUser.email);
              setCurrentTab('login');
              return;
            }
            setPendingVerificationEmail(null);
            setAuthCallbackBanner(null);
            setUser(authenticatedUser);
            try {
              localStorage.setItem(
                'studyvault_active_user',
                JSON.stringify(authenticatedUser)
              );
            } catch {}

            if (isNewSignup || !authenticatedUser.setupCompleted) {
              setCurrentTab('profile-setup');
              triggerToast('Account authenticated! Please complete your profile setup.');
            } else {
              const isAllowedTarget =
                postLoginDestination &&
                postLoginDestination !== 'login' &&
                postLoginDestination !== 'signup' &&
                (!isAdminOnlyTab(postLoginDestination) || isAdminAccount(authenticatedUser));
              const target = isAllowedTarget ? postLoginDestination : 'landing';
              setPostLoginDestination('landing');
              setCurrentTab(target);
              triggerToast(`Welcome back, ${authenticatedUser.name}!`);
            }
          }}
          onBackToHome={() => {
            isPasswordRecoveryFlowRef.current = false;
            setCurrentTab('landing');
          }}
          onOpenBackendConfig={() => setIsSupabaseModalOpen(true)}
        />
      )}

      {/* Dedicated Profile Setup Page (Post-Signup Onboarding Page — Verified Users Only) */}
      {currentTab === 'profile-setup' && user && user.emailConfirmed && (
        <ProfilePages
          pageMode="setup"
          user={user}
          supabaseConfig={supabaseConfig}
          onUserUpdated={(updated) => setUser(updated)}
          onSetupCompleted={(completedUser) => {
            setUser(completedUser);
            if (isAdminAccount(completedUser) && completedUser.programId) {
              setSelectedProgramId(completedUser.programId);
              setProgramSubTab('overview');
              setCurrentTab('program');
            } else {
              setCurrentTab('landing');
            }
            triggerToast('Profile setup completed! Welcome to Xeusar.');
          }}
          onSignOut={handleSignOut}
          onBackToDashboard={() => setCurrentTab('landing')}
          isFlareLocked={isFlareLocked}
          onToggleFlareLock={handleToggleFlareLock}
          rayColor={rayColor}
          onChangeRayColor={handleChangeRayColor}
          rayOrigin={rayOrigin}
          onChangeRayOrigin={handleChangeRayOrigin}
          rayBrightness={rayBrightness}
          onChangeRayBrightness={handleChangeRayBrightness}
          onResetFlare={handleResetFlare}
        />
      )}

      {/* Dedicated Profile Management Page (Verified Users Only) */}
      {currentTab === 'profile-management' && user && user.emailConfirmed && (
        <ProfilePages
          pageMode="management"
          user={user}
          supabaseConfig={supabaseConfig}
          initialSection={profileSection}
          onUserUpdated={(updated) => {
            setUser(updated);
            triggerToast('Profile updated');
          }}
          onSetupCompleted={(updated) => {
            setUser(updated);
            setCurrentTab('landing');
          }}
          onSignOut={handleSignOut}
          onBackToDashboard={() => setCurrentTab('landing')}
          isFlareLocked={isFlareLocked}
          onToggleFlareLock={handleToggleFlareLock}
          rayColor={rayColor}
          onChangeRayColor={handleChangeRayColor}
          rayOrigin={rayOrigin}
          onChangeRayOrigin={handleChangeRayOrigin}
          rayBrightness={rayBrightness}
          onChangeRayBrightness={handleChangeRayBrightness}
          onResetFlare={handleResetFlare}
        />
      )}

      {/* Primary View Routing */}
      {currentTab === 'landing' && (
        <div className="relative z-10 flex-1 flex flex-col justify-center pb-[calc(5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
          <LandingHero
            notes={publicVisibleNotes}
            user={user}
            globalMetrics={globalMetrics}
            onBrowseMaterials={() => navigateToPath('/library')}
            onUploadNotes={handleOpenQuickUploadInLibrary}
            onWatchDemo={() => setIsDemoModalOpen(true)}
            onPreviewNote={handlePreviewNote}
            onOpenResource={handleOpenResourcePage}
            onNavigatePath={navigateToPath}
            onDownloadNote={handleDownloadNote}
            onUpvoteNote={handleUpvoteNote}
            onOpenProgram={isAdmin ? handleSelectProgram : undefined}
            onOpenExplorePrograms={isAdmin ? handleOpenExplore : undefined}
            onOpenInfoCenter={handleOpenInfoCenter}
            rayColor={rayColor}
            onChangeRayColor={handleChangeRayColor}
            rayOrigin={rayOrigin}
            onChangeRayOrigin={handleChangeRayOrigin}
            rayPulsating={rayPulsating}
            onTogglePulsating={() => setRayPulsating(prev => !prev)}
          />
        </div>
      )}

      {currentTab === 'about' && (
        <main className="relative z-10 flex-1">
          <InfoCenterView
            initialSection={infoCenterSection}
            onBackToHome={() => handleNavigateTab('landing')}
            onOpenLibrary={() => handleNavigateTab('browse')}
            onOpenExplorePrograms={isAdmin ? handleOpenExplore : undefined}
            onOpenForum={isAdmin ? () => handleNavigateTab('forum') : undefined}
            onOpenPrivacyPolicy={() => handleNavigateTab('privacy')}
          />
        </main>
      )}

      {currentTab === 'products' && (
        <main className="relative z-10 flex-1">
          <ProductsView
            onBackToHome={() => handleNavigateTab('landing')}
          />
        </main>
      )}

      {currentTab === 'privacy' && (
        <main className="relative z-10 flex-1">
          <PrivacyPolicyView
            onBackToHome={() => handleNavigateTab('landing')}
            onOpenLibrary={() => handleNavigateTab('browse')}
            onOpenInfoCenter={handleOpenInfoCenter}
          />
        </main>
      )}

      {currentTab === 'explore' && isAdmin && (
        <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 md:pl-24 md:pr-8 pt-5 sm:pt-7 pb-24 md:pb-10">
          <ExploreProgramsView
            user={user}
            notes={notes}
            onSelectProgram={handleSelectProgram}
            onOpenMyProgram={handleOpenMyProgram}
            onOpenSetupModal={() => setIsProgramSetupOpen(true)}
          />
        </main>
      )}

      {currentTab === 'forum' && isAdmin && (
        <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 md:pl-24 md:pr-8 pt-5 sm:pt-7 pb-24 md:pb-10">
          <PublicForumView
            user={user}
            supabaseConfig={supabaseConfig}
            notes={notes}
            initialPostId={initialForumPostId}
            onPreviewNote={handlePreviewNote}
            onOpenProgram={(progId: string, subTab?: ProgramTabKey) => handleSelectProgram(progId, subTab || 'overview')}
            onOpenAuthModal={(mode) => handleOpenAuthOrProfileRoute(mode)}
            onTriggerToast={triggerToast}
          />
        </main>
      )}

      {(currentTab === 'program' || currentTab === 'university') && isAdmin && (
        <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 md:pl-24 md:pr-8 pt-5 sm:pt-7 pb-24 md:pb-10">
          <ProgramDirectoryView
            programId={selectedProgramId}
            user={user}
            notes={notes}
            activeTab={programSubTab}
            onTabChange={setProgramSubTab}
            onBackToExplore={() => setCurrentTab('explore')}
            onPreviewNote={handlePreviewNote}
            onDownloadNote={handleDownloadNote}
            onToggleUpvoteNote={handleUpvoteNote}
            onUpvoteNote={(n) => handleUpvoteNote(typeof n === 'string' ? n : n.id)}
            onEditNote={(note) => setEditingNote({ ...note })}
            onDeleteNote={handleDeleteSharedNote}
            onOpenUpload={() => {
              handleOpenQuickUploadInLibrary();
            }}
            onOpenSetupModal={() => setIsProgramSetupOpen(true)}
          />
        </main>
      )}

      {currentTab === 'resource' && (
        <PublicResourceView
          note={activeResourceResolution.note}
          allNotes={publicVisibleNotes}
          status={activeResourceResolution.status}
          canUpvote={isRegisteredUser}
          onPreview={handlePreviewNote}
          onDownload={handleDownloadNote}
          onUpvote={handleUpvoteNote}
          onNavigatePath={navigateToPath}
          onSignIn={() => handleOpenAuthOrProfileRoute('signin')}
        />
      )}

      {currentTab === 'apps' && (
        <main
          className={`relative z-10 flex-1 max-w-7xl w-full mx-auto md:pl-24 md:pr-8 pb-24 md:pb-10 ${
            activeAppId === 'pdf-editor'
              ? 'px-2.5 sm:px-4 pt-3 sm:pt-7'
              : 'px-4 pt-5 sm:pt-7'
          }`}
        >
          <AppsHubView
            activeAppId={activeAppId}
            onSelectApp={appId => {
              setActiveAppId(appId);
              const nextPath = appId === 'pdf-editor' ? '/apps/pdf-editor' : '/apps';
              if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
                window.history.pushState({}, document.title, nextPath);
              }
            }}
            user={user}
            supabaseClient={getSupabaseInstance(supabaseConfig)}
            libraryNotes={publicVisibleNotes}
            onTriggerToast={triggerToast}
          />
        </main>
      )}

      {currentTab === 'browse' && (
        <main className="relative z-10 flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-6 md:pl-24 pt-6 sm:pt-8 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-12">
          <SearchHeader
            filters={filters}
            setFilters={setFilters}
            totalCount={filteredNotes.length}
            availableCourses={availableCourses}
            availableYears={availableYears}
            availableSubjects={availableSubjects}
            user={user}
            canUpload={isRegisteredUser}
            onUploadMaterial={handleOpenQuickUploadInLibrary}
            onOpenApps={() => handleNavigateTab('apps')}
            pageTitle={
              filters.materialType === 'past_exam' && filters.subject === 'all'
                ? 'Past Papers & Exam Archive'
                : filters.subject !== 'all'
                ? `${filters.subject} Study Library`
                : 'Study Library'
            }
            pageSubtitle={
              filters.materialType === 'past_exam' && filters.subject === 'all'
                ? 'Browse, preview, and download public past papers, NET-1 exam prep, and solved guides.'
                : filters.subject !== 'all'
                ? `Explore public ${filters.subject} lecture notes, past papers, and shared exam resources.`
                : undefined
            }
          />

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div
                  key={i}
                  className="h-64 rounded-[14px] bg-[#101826] border border-white/[0.08] p-6"
                />
              ))}
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="text-center py-16 px-6 rounded-[14px] bg-[#101826] border border-white/[0.08] max-w-xl mx-auto">
              <div className="p-3.5 bg-[#162033] border border-white/[0.08] rounded-[10px] w-12 h-12 flex items-center justify-center mx-auto mb-4 text-[#8C9BB3]">
                <Search className="w-5 h-5" />
              </div>
              <h3 className="text-[20px] font-semibold text-[#EEF3FA] mb-2">
                No matching materials
              </h3>
              <p className="text-[15px] text-[#8C9BB3] mb-6 leading-relaxed">
                No materials match your search. Try a different course or clear the filter.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() =>
                    setFilters({
                      searchQuery: '',
                      materialType: 'all',
                      subject: 'all',
                      courseCode: 'all',
                      academicYear: 'all',
                      programId: 'all',
                      semesterNumber: 'all',
                      sortBy: 'latest'
                    })
                  }
                  className="min-h-[44px] px-5 text-[14px] font-medium text-[#EEF3FA] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] transition-colors cursor-pointer"
                >
                  Clear filters
                </button>
                <button
                  onClick={handleOpenQuickUploadInLibrary}
                  className="min-h-[44px] px-5 text-[14px] font-semibold text-[#04222A] bg-[#38E1F2] hover:opacity-90 rounded-[10px] transition-opacity cursor-pointer"
                >
                  {isRegisteredUser ? 'Upload notes' : 'Sign in to upload'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredNotes.map(note => {
                const isNoteOwner = canUserDeleteNote(note, user);
                return (
                  <NoteCard
                    key={note.id}
                    note={note}
                    onPreview={handlePreviewNote}
                    onDownload={handleDownloadNote}
                    onUpvote={handleUpvoteNote}
                    onOpenResource={handleOpenResourcePage}
                    onNavigatePath={navigateToPath}
                    canManage={isNoteOwner}
                    canUpvote={isRegisteredUser}
                    onEdit={isNoteOwner ? (n) => setEditingNote({ ...n }) : undefined}
                    onDelete={isNoteOwner ? handleDeleteSharedNote : undefined}
                  />
                );
              })}
            </div>
          )}
        </main>
      )}

      {/* Synchronized Edit Shared Resource Modal */}
      {editingNote && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0A1019]/85 backdrop-blur-md"
        >
          <div className="bg-[#101826] border border-white/[0.08] rounded-t-[14px] sm:rounded-[14px] w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl text-[#EEF3FA] font-outfit">
            <h3 className="text-[20px] font-semibold text-[#EEF3FA] mb-1">
              Edit shared resource metadata
            </h3>
            <p className="text-[14px] text-[#8C9BB3] mb-5">
              Changes synchronize automatically across Study Library and My Program.
            </p>
            <form onSubmit={handleSaveEditedNote} className="space-y-4">
              <div>
                <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={editingNote.title}
                  onChange={e => setEditingNote({ ...editingNote, title: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2 text-[14px] bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                    Course category
                  </label>
                  <select
                    value={editingNote.subject || getNoteCourseCategory(editingNote)}
                    onChange={e => setEditingNote({ ...editingNote, subject: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2 text-[14px] bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA]"
                  >
                    {SUBJECT_OPTIONS.filter(s => s !== 'All Subjects').map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                    Course name
                  </label>
                  <input
                    type="text"
                    required
                    value={editingNote.courseName}
                    onChange={e => setEditingNote({ ...editingNote, courseName: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2 text-[14px] bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                    Degree program
                  </label>
                  <select
                    value={editingNote.programId || 'bs-ee'}
                    onChange={e => {
                      const prog = getAvailableProgramsForFilter().find(p => p.id === e.target.value);
                      const autoSubject = deriveCourseCategoryFromUploaderProgram(prog?.name || e.target.value, editingNote.courseName);
                      setEditingNote({
                        ...editingNote,
                        programId: e.target.value,
                        programName: prog?.name || editingNote.programName,
                        subject: autoSubject
                      });
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 text-[14px] bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA]"
                  >
                    {getAvailableProgramsForFilter().map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                    Semester
                  </label>
                  <select
                    value={editingNote.semesterNumber || 1}
                    onChange={e => setEditingNote({ ...editingNote, semesterNumber: Number(e.target.value) })}
                    className="w-full min-h-[44px] px-3.5 py-2 text-[14px] bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA]"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                  Resource type
                </label>
                <select
                  value={editingNote.materialType}
                  onChange={e => setEditingNote({ ...editingNote, materialType: e.target.value as MaterialType })}
                  className="w-full min-h-[44px] px-3.5 py-2 text-[14px] bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA]"
                >
                  {Object.entries(MATERIAL_TYPE_LABELS)
                    .filter(([k]) => k !== 'all')
                    .map(([k, info]) => (
                      <option key={k} value={k}>{info.label}</option>
                    ))}
                </select>
              </div>
              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingNote(null)}
                  className="min-h-[44px] px-4 text-[14px] font-medium text-[#8C9BB3] hover:text-[#EEF3FA] bg-[#162033] border border-white/[0.08] rounded-[10px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 text-[14px] font-semibold text-[#04222A] bg-[#38E1F2] hover:opacity-90 rounded-[10px] cursor-pointer"
                >
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* StudyHub Universal Footer */}
      <Footer
        onOpenLibrary={() => navigateToPath('/library')}
        onOpenApps={() => handleNavigateTab('apps')}
        onOpenUpload={handleOpenQuickUploadInLibrary}
        onOpenCodeDrawer={() => setIsCodeExportOpen(true)}
        onOpenSupabaseModal={() => setIsSupabaseModalOpen(true)}
        onOpenInfoCenter={handleOpenInfoCenter}
        onOpenPrivacyPolicy={() => handleNavigateTab('privacy')}
      />

      {/* Interactive Modals */}
      <PDFPreviewModal
        note={previewNote}
        onClose={() => setPreviewNote(null)}
        onDownload={handleDownloadNote}
        onUpvote={handleUpvoteNote}
        canUpvote={isRegisteredUser}
      />

      <DemoModal
        isOpen={isDemoModalOpen}
        onClose={() => setIsDemoModalOpen(false)}
        onLaunchLibrary={() => {
          setIsDemoModalOpen(false);
          setCurrentTab('browse');
        }}
        onLaunchUpload={() => {
          setIsDemoModalOpen(false);
          handleOpenQuickUploadInLibrary();
        }}
      />

      <QuickUploadModal
        isOpen={isQuickUploadOpen && isRegisteredUser}
        onClose={() => setIsQuickUploadOpen(false)}
        onSuccess={(newNote) => handleUploadSuccess(newNote, { openPreview: false })}
        supabaseConfig={supabaseConfig}
        user={user}
      />

      <SupabaseModal
        isOpen={isSupabaseModalOpen}
        onClose={() => setIsSupabaseModalOpen(false)}
        config={supabaseConfig}
        onConfigChange={cfg => setSupabaseConfig(cfg)}
        onOpenCodeDrawer={() => setIsCodeExportOpen(true)}
      />

      <CodeExportModal
        isOpen={isCodeExportOpen}
        onClose={() => setIsCodeExportOpen(false)}
      />

      {/* Blank Black Login & Sign Up Window (Ready to be updated later) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authModalMode}
      />

      {/* Dedicated User Settings Window */}
      <UserSettingsModal
        isOpen={isUserSettingsOpen}
        onClose={() => setIsUserSettingsOpen(false)}
        user={user}
        onUserChange={u => setUser(u)}
        supabaseConfig={supabaseConfig}
        initialTab={userSettingsTab}
        isFlareLocked={isFlareLocked}
        onToggleFlareLock={handleToggleFlareLock}
        rayColor={rayColor}
        onChangeRayColor={handleChangeRayColor}
        rayOrigin={rayOrigin}
        onChangeRayOrigin={handleChangeRayOrigin}
        rayBrightness={rayBrightness}
        onChangeRayBrightness={handleChangeRayBrightness}
        onResetFlare={handleResetFlare}
        onSignOut={handleSignOut}
      />

      {/* University Setup Modal (Prompt & Search for unassigned / changing primary campus) */}
      <UniversitySetupModal
        isOpen={isUniversitySetupOpen}
        onClose={() => setIsUniversitySetupOpen(false)}
        user={user}
        onSaveUniversity={handleSaveUserUniversity}
      />

      {/* Program Setup Modal (Prompt & Search for student degree program and semester) */}
      <ProgramSetupModal
        isOpen={isProgramSetupOpen}
        onClose={() => setIsProgramSetupOpen(false)}
        user={user}
        onSaveProgram={handleSaveUserProgram}
      />

      <BackToTopButton />
    </div>
  );
}
