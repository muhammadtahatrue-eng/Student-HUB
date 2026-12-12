import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  GraduationCap,
  Mail,
  Lock,
  User as UserIcon,
  AtSign,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Camera,
  Upload,
  Check,
  BookOpen,
  Award,
  School,
  Building2,
  Compass,
  Search,
  ChevronDown,
  LogOut,
  FileText,
  Sparkles,
  Plus
} from 'lucide-react';
import {
  StudentUser,
  SupabaseConfig,
  EducationLevel,
  UndergraduateStage,
  UserSettingsData,
  UserPreferencesData
} from '../types/index.ts';
import { getSupabaseInstance } from '../lib/supabaseClient.ts';
import { HecUniversitySelect } from './university/HecUniversitySelect.tsx';
import { registerStudentToUniversity } from '../lib/universityStore.ts';
import { getAllPrograms } from '../lib/programStore.ts';
import {
  DEFAULT_USER_SETTINGS,
  DEFAULT_USER_PREFERENCES,
  OnboardingTierKey,
  validateDisplayName,
  validateEmailFormat,
  validatePasswordStrength,
  normalizeOnboardingHandle,
  validateOnboardingHandle,
  checkUsernameAvailability,
  fetchAuthenticatedUserProfile,
  saveUserProfileToSupabase,
  uploadProfileAvatar,
  saveSetupDraft,
  loadSetupDraft,
  clearSetupDraft,
  savePendingSignupDraft,
  loadPendingSignupDraft,
  clearPendingSignupDraft,
  resolveTierKeyFromAcademicFields,
  determineIncompleteOnboardingStep
} from '../lib/profileService.ts';

export const ONBOARDING_EMAIL_REDIRECT_URL =
  typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/`
    : '/';

export interface AuthCallbackBanner {
  type: 'success' | 'error' | 'info';
  text: string;
}

interface OnboardingWalkthroughProps {
  stageMode: 'step1' | 'authenticated';
  user?: StudentUser | null;
  supabaseConfig: SupabaseConfig;
  initialVerificationPendingEmail?: string | null;
  onVerificationPendingChange?: (email: string | null) => void;
  externalBannerMessage?: AuthCallbackBanner | null;
  onClearExternalBanner?: () => void;
  onStep1Authenticated?: (user: StudentUser, isNewSignup?: boolean) => void;
  onSwitchToLogin?: () => void;
  onBackToHome?: () => void;
  onOpenBackendConfig?: () => void;
  onUserUpdated?: (user: StudentUser) => void;
  onSetupCompleted?: (user: StudentUser) => void;
  onSignOut?: () => void;
  flareSettings?: {
    flareLocked: boolean;
    rayColor: string;
    rayOrigin: string;
    rayBrightness: number;
  };
}

const AVATAR_PRESETS = [
  {
    name: 'Cyber Mecha',
    url: 'https://api.dicebear.com/7.x/bottts/svg?seed=MechaZero&backgroundColor=0d1117'
  },
  {
    name: 'Pixel Mage',
    url: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=PixelMage&backgroundColor=18181b'
  },
  {
    name: 'Astro Bot',
    url: 'https://api.dicebear.com/7.x/bottts/svg?seed=AstroBot&backgroundColor=0f172a'
  },
  {
    name: 'Pixel Ninja',
    url: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=ShadowNinja&backgroundColor=111827'
  },
  {
    name: 'Spark Droid',
    url: 'https://api.dicebear.com/7.x/bottts/svg?seed=SparkDroid&backgroundColor=1e1b4b'
  },
  {
    name: 'Quantum Bot',
    url: 'https://api.dicebear.com/7.x/bottts/svg?seed=QuantumBot&backgroundColor=131127'
  }
];

interface DegreeTierOption {
  key: OnboardingTierKey;
  title: string;
  subtitle: string;
  educationLevel: EducationLevel;
  undergraduateStage?: UndergraduateStage;
  icon: React.FC<{ className?: string }>;
}

const DEGREE_TIER_OPTIONS: DegreeTierOption[] = [
  {
    key: 'high_school',
    title: 'High School / Matriculation',
    subtitle: 'Matric, O-Levels, IGCSE, or Secondary School (Grades 9–10)',
    educationLevel: 'undergraduate',
    undergraduateStage: 'high_school',
    icon: School
  },
  {
    key: 'college',
    title: 'College / Intermediate (FSc / A-Levels)',
    subtitle: 'FSc, ICS, I.Com, FA, A-Levels, or Associate College',
    educationLevel: 'undergraduate',
    undergraduateStage: 'college',
    icon: BookOpen
  },
  {
    key: 'bachelors',
    title: "Bachelor's / Undergraduate Program",
    subtitle: 'BS, BA, BE, BBA, or 4-Year University Degree',
    educationLevel: 'bachelors',
    icon: GraduationCap
  },
  {
    key: 'masters',
    title: "Master's / Graduate Program",
    subtitle: 'MS, MA, MBA, MPhil, or Postgraduate Coursework',
    educationLevel: 'masters',
    icon: Compass
  },
  {
    key: 'phd',
    title: 'PhD / Doctorate',
    subtitle: 'Doctoral Research, Dissertation, and Terminal Fellowship',
    educationLevel: 'phd',
    icon: Award
  }
];

const SCHOOL_COLLEGE_TRACKS = [
  'Pre-Engineering',
  'Pre-Medical',
  'ICS (Computer Science)',
  'General Science',
  'Commerce / I.Com',
  'Arts / Humanities',
  'O-Levels / IGCSE (Science)',
  'O-Levels / IGCSE (Business & Humanities)',
  'A-Levels (Science)',
  'A-Levels (Business & Humanities)'
];

const HIGH_SCHOOL_GRADES = [
  '9th Grade',
  '10th Grade',
  'O-Level Year 1',
  'O-Level Year 2',
  'O-Level Year 3'
];

const COLLEGE_GRADES = [
  '11th Grade (1st Year)',
  '12th Grade (2nd Year)',
  'A-Level AS (Year 1)',
  'A-Level A2 (Year 2)',
  'Associate Year 1',
  'Associate Year 2'
];

const SUPPLEMENTAL_PROGRAMS_BY_TIER: Record<'bachelors' | 'masters' | 'phd', string[]> = {
  bachelors: [
    'BS Artificial Intelligence',
    'BS Computer Science',
    'BS Software Engineering',
    'BS Data Science & Artificial Intelligence',
    'BS Cyber Security',
    'BS Information Technology',
    'BS Electrical Engineering',
    'BS Mechanical Engineering',
    'BS Civil Engineering',
    'Bachelor of Business Administration (BBA)',
    'BS Accounting & Finance',
    'BS Economics',
    'BS Psychology',
    'BS Biotechnology',
    'MBBS / Medicine'
  ],
  masters: [
    'MS Data Science',
    'MS Artificial Intelligence',
    'MS Computer Science',
    'MS Software Engineering',
    'MS Cyber Security',
    'MS Electrical Engineering',
    'Master of Business Administration (MBA)',
    'MS Economics & Finance',
    'MPhil Biotechnology'
  ],
  phd: [
    'PhD Computer Science & AI',
    'PhD Data Science',
    'PhD Electrical Engineering',
    'PhD Mechanical Engineering',
    'PhD Management Sciences',
    'PhD Mathematics',
    'PhD Biological Sciences'
  ]
};

const BACHELORS_SEMESTERS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8'
];

const MASTERS_SEMESTERS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4'
];

const PHD_TERMS = [
  'Year 1',
  'Year 2',
  'Year 3',
  'Year 4+',
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6'
];

function inferAcademicYearFromSemester(term: string, tier: OnboardingTierKey): string {
  const lower = term.toLowerCase();
  if (lower.startsWith('year')) return term;
  const match = lower.match(/(\d+)/);
  if (match) {
    const sem = parseInt(match[1], 10);
    if (!Number.isNaN(sem) && sem >= 1) {
      const yr = Math.ceil(sem / 2);
      if (tier === 'phd' && yr >= 4) return 'Year 4+';
      return `Year ${yr}`;
    }
  }
  return 'Year 1';
}

function evaluatePasswordStrength(pwd: string): {
  score: number;
  label: string;
  barClass: string;
  textClass: string;
} {
  if (!pwd) {
    return { score: 0, label: 'Enter password', barClass: 'bg-white/10', textClass: 'text-[#8C9BB3]' };
  }
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (pwd.length >= 12) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd) || /[^a-zA-Z0-9]/.test(pwd)) score += 1;

  if (score <= 1) {
    return { score: 1, label: 'Weak (8+ chars required)', barClass: 'bg-red-400', textClass: 'text-red-300' };
  }
  if (score === 2) {
    return { score: 2, label: 'Fair', barClass: 'bg-white/40', textClass: 'text-[#8C9BB3]' };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', barClass: 'bg-[#8C9BB3]', textClass: 'text-[#EEF3FA]' };
  }
  return { score: 4, label: 'Strong', barClass: 'bg-[#38E1F2]', textClass: 'text-[#38E1F2]' };
}

export const OnboardingWalkthrough: React.FC<OnboardingWalkthroughProps> = ({
  stageMode,
  user,
  supabaseConfig,
  initialVerificationPendingEmail,
  onVerificationPendingChange,
  externalBannerMessage,
  onClearExternalBanner,
  onStep1Authenticated,
  onSwitchToLogin,
  onBackToHome,
  onOpenBackendConfig,
  onUserUpdated,
  onSetupCompleted,
  onSignOut,
  flareSettings
}) => {
  // --------------------------------------------------------------------------
  // STEP 1 STATE (Account Creation & Email Verification)
  // --------------------------------------------------------------------------
  const [email, setEmail] = useState(() => {
    if (initialVerificationPendingEmail) return initialVerificationPendingEmail;
    const pending = loadPendingSignupDraft();
    return pending?.email || '';
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(() => {
    if (initialVerificationPendingEmail) return initialVerificationPendingEmail;
    const pending = loadPendingSignupDraft();
    return pending?.email || null;
  });
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendSuccessMsg, setResendSuccessMsg] = useState<string | null>(null);
  const [resendErrorMsg, setResendErrorMsg] = useState<string | null>(null);
  const [isSubmittingStep1, setIsSubmittingStep1] = useState(false);

  // --------------------------------------------------------------------------
  // AUTHENTICATED WALKTHROUGH STATE (Steps 2 -> 3 -> 4)
  // --------------------------------------------------------------------------
  const initialDraft = useMemo(
    () => (stageMode === 'authenticated' && user?.id ? loadSetupDraft(user.id) : null),
    [stageMode, user?.id]
  );

  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(() => {
    if (stageMode === 'step1') return 1;
    if (user) return determineIncompleteOnboardingStep(user, initialDraft);
    return 2;
  });

  // Step 2: Basic Profile Setup
  const [avatarUrl, setAvatarUrl] = useState<string>(
    () => initialDraft?.avatarUrl ?? user?.avatarUrl ?? ''
  );
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState<string>(() => {
    const rawUser = user?.name && user.name !== 'Student' ? user.name : '';
    return initialDraft?.displayName ?? rawUser;
  });

  const [handle, setHandle] = useState<string>(() => {
    const rawHandle = user?.username || '';
    return normalizeOnboardingHandle(initialDraft?.username ?? rawHandle);
  });
  const [bio, setBio] = useState<string>(() => initialDraft?.bio ?? user?.bio ?? '');

  // Handle availability
  const [checkingHandle, setCheckingHandle] = useState(false);
  const [handleAvailable, setHandleAvailable] = useState<boolean | null>(null);
  const [handleHint, setHandleHint] = useState<string | null>(null);

  // Step 3: Degree Level Selection
  const [selectedTierKey, setSelectedTierKey] = useState<OnboardingTierKey | ''>(() => {
    if (initialDraft?.selectedTierKey) return initialDraft.selectedTierKey;
    return resolveTierKeyFromAcademicFields(
      (initialDraft?.educationLevel as EducationLevel | '') || user?.educationLevel || '',
      initialDraft?.undergraduateStage || user?.undergraduateStage || ''
    );
  });

  // Step 4: Program-Specific Academic Details
  const [institution, setInstitution] = useState<string>(
    () => initialDraft?.institution ?? user?.academicProfile?.institution ?? user?.university ?? ''
  );
  const [majorOrProgram, setMajorOrProgram] = useState<string>(
    () => initialDraft?.majorOrField ?? user?.academicProfile?.majorOrField ?? user?.majorOrField ?? ''
  );
  const [academicTerm, setAcademicTerm] = useState<string>(() => {
    const draftTerm = initialDraft?.semester || initialDraft?.academicYear;
    if (draftTerm) return draftTerm;
    return (
      user?.academicProfile?.semester ||
      user?.semester ||
      user?.academicProfile?.academicYear ||
      user?.academicYear ||
      ''
    );
  });

  // Searchable Program Dropdown UI state (for Bachelor's / Master's / PhD)
  const [isProgramDropdownOpen, setIsProgramDropdownOpen] = useState(false);
  const [programSearchQuery, setProgramSearchQuery] = useState('');
  const [isCustomProgramMode, setIsCustomProgramMode] = useState(false);
  const programDropdownRef = useRef<HTMLDivElement>(null);

  // Custom Track mode (for High School / College)
  const [isCustomTrackMode, setIsCustomTrackMode] = useState(() => {
    const initialVal =
      initialDraft?.majorOrField ?? user?.academicProfile?.majorOrField ?? user?.majorOrField ?? '';
    return Boolean(initialVal && !SCHOOL_COLLEGE_TRACKS.includes(initialVal));
  });

  // General submission & feedback state
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [isSavingFinal, setIsSavingFinal] = useState(false);

  // Sync external verification pending email
  useEffect(() => {
    if (initialVerificationPendingEmail) {
      setVerificationPendingEmail(initialVerificationPendingEmail);
    }
  }, [initialVerificationPendingEmail]);

  // Countdown timer for resend cooldown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  // Close searchable program dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        programDropdownRef.current &&
        !programDropdownRef.current.contains(e.target as Node)
      ) {
        setIsProgramDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Hydrate authenticated state if user prop switches
  useEffect(() => {
    if (stageMode !== 'authenticated' || !user?.id) return;
    const draft = loadSetupDraft(user.id);
    const nextStep = determineIncompleteOnboardingStep(user, draft);
    setActiveStep(nextStep);

    if (draft?.displayName !== undefined) {
      setDisplayName(draft.displayName);
    } else if (user.name && user.name !== 'Student') {
      setDisplayName((prev) => prev || user.name);
    }

    if (draft?.username !== undefined) {
      setHandle(normalizeOnboardingHandle(draft.username));
    } else if (user.username) {
      setHandle((prev) => prev || normalizeOnboardingHandle(user.username || ''));
    }

    if (draft?.bio !== undefined) setBio(draft.bio);
    else if (user.bio) setBio((prev) => prev || user.bio || '');

    if (draft?.avatarUrl !== undefined) setAvatarUrl(draft.avatarUrl);
    else if (user.avatarUrl) setAvatarUrl((prev) => prev || user.avatarUrl || '');

    const tier =
      draft?.selectedTierKey ||
      resolveTierKeyFromAcademicFields(
        (draft?.educationLevel as EducationLevel | '') || user.educationLevel || '',
        draft?.undergraduateStage || user.undergraduateStage || ''
      );
    if (tier) setSelectedTierKey(tier);

    if (draft?.institution !== undefined) setInstitution(draft.institution);
    if (draft?.majorOrField !== undefined) setMajorOrProgram(draft.majorOrField);
    if (draft?.semester || draft?.academicYear) {
      setAcademicTerm(draft.semester || draft.academicYear || '');
    }
  }, [stageMode, user?.id]);

  // Persist draft in sessionStorage + localStorage whenever authenticated user updates fields or step
  useEffect(() => {
    if (stageMode !== 'authenticated' || !user?.id || activeStep === 1) return;
    const selectedTierObj = DEGREE_TIER_OPTIONS.find((t) => t.key === selectedTierKey);
    const isSchoolOrCollege = selectedTierKey === 'high_school' || selectedTierKey === 'college';

    saveSetupDraft(user.id, {
      onboardingStep: activeStep as 2 | 3 | 4,
      selectedTierKey,
      displayName,
      username: normalizeOnboardingHandle(handle),
      bio,
      avatarUrl,
      educationLevel: selectedTierObj?.educationLevel || '',
      undergraduateStage: selectedTierObj?.undergraduateStage,
      institution,
      majorOrField: majorOrProgram,
      academicYear: isSchoolOrCollege
        ? academicTerm
        : academicTerm
        ? inferAcademicYearFromSemester(academicTerm, (selectedTierKey || 'bachelors') as OnboardingTierKey)
        : '',
      semester: isSchoolOrCollege ? '' : academicTerm
    });
  }, [
    stageMode,
    user?.id,
    activeStep,
    selectedTierKey,
    displayName,
    handle,
    bio,
    avatarUrl,
    institution,
    majorOrProgram,
    academicTerm
  ]);

  // Debounced live @handle availability check (Step 2)
  useEffect(() => {
    if (stageMode !== 'authenticated' || activeStep !== 2) return;
    const cleaned = normalizeOnboardingHandle(handle);
    if (!cleaned) {
      setHandleAvailable(null);
      setHandleHint(null);
      return;
    }

    const check = validateOnboardingHandle(cleaned);
    if (!check.valid) {
      setHandleAvailable(false);
      setHandleHint(check.error || 'Invalid handle format.');
      return;
    }

    if (user?.username && cleaned === user.username.trim().toLowerCase()) {
      setHandleAvailable(true);
      setHandleHint(`@${cleaned} is reserved for your account`);
      return;
    }

    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setHandleAvailable(true);
      setHandleHint(`@${cleaned} format is valid`);
      return;
    }

    let cancelled = false;
    setCheckingHandle(true);
    const timer = window.setTimeout(async () => {
      const res = await checkUsernameAvailability(supabase, cleaned, user?.id);
      if (cancelled) return;
      setCheckingHandle(false);
      setHandleAvailable(res.available);
      setHandleHint(
        res.available
          ? `@${cleaned} is available`
          : res.error || `@${cleaned} is already taken`
      );
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [handle, stageMode, activeStep, user?.id, user?.username, supabaseConfig]);

  // Automatic verification polling & focus detection while waiting on Step 1 verification screen
  const checkVerificationNow = async (silent = false) => {
    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) return;

    if (!silent) setIsCheckingVerification(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session?.user) {
        const { data: freshData } = await supabase.auth.getUser();
        const confirmedUser = freshData?.user || sessionData.session.user;
        if (confirmedUser?.email_confirmed_at) {
          const hydrated = await fetchAuthenticatedUserProfile(supabase, confirmedUser);
          setVerificationPendingEmail(null);
          onVerificationPendingChange?.(null);
          clearPendingSignupDraft();
          onStep1Authenticated?.(hydrated, true);
          return;
        }
      }
      if (!silent) {
        setResendErrorMsg(
          'Your email is not verified yet. Please click the confirmation link in your inbox, then try again.'
        );
      }
    } catch {
      if (!silent) {
        setResendErrorMsg('Could not check verification status. Please try again.');
      }
    } finally {
      if (!silent) setIsCheckingVerification(false);
    }
  };

  useEffect(() => {
    if (stageMode !== 'step1' || !verificationPendingEmail) return;
    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) return;

    const intervalId = window.setInterval(() => {
      checkVerificationNow(true);
    }, 3000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkVerificationNow(true);
      }
    };

    const handleStorageChange = () => {
      checkVerificationNow(true);
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [stageMode, verificationPendingEmail, supabaseConfig]);

  // --------------------------------------------------------------------------
  // STEP 1 HANDLERS
  // --------------------------------------------------------------------------
  const passwordStrength = evaluatePasswordStrength(password);

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingStep1) return;

    setErrorMsg(null);
    setInfoMsg(null);
    setResendErrorMsg(null);
    setResendSuccessMsg(null);
    onClearExternalBanner?.();

    const cleanEmail = email.trim().toLowerCase();
    const emailCheck = validateEmailFormat(cleanEmail);
    if (!emailCheck.valid) {
      setErrorMsg(emailCheck.error || 'Please enter a valid email address.');
      return;
    }

    const passCheck = validatePasswordStrength(password);
    if (!passCheck.valid) {
      setErrorMsg(passCheck.error || 'Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please confirm your password.');
      return;
    }

    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setErrorMsg(
        'Authentication service is not configured yet. Please configure your project URL and Anon Key.'
      );
      return;
    }

    setIsSubmittingStep1(true);

    try {
      savePendingSignupDraft(cleanEmail, {});

      let { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: ONBOARDING_EMAIL_REDIRECT_URL,
          data: {
            setup_completed: false
          }
        }
      });

      // Safe retry if a legacy trigger encounters metadata issues
      if (error && error.message.toLowerCase().includes('database error')) {
        const retryRes = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: ONBOARDING_EMAIL_REDIRECT_URL
          }
        });
        data = retryRes.data;
        error = retryRes.error;
      }

      if (error) {
        const lowerMsg = error.message.toLowerCase();
        if (lowerMsg.includes('already registered') || lowerMsg.includes('already exists')) {
          setErrorMsg('An account with this email address already exists. Please log in instead.');
        } else {
          setErrorMsg(error.message);
        }
        setIsSubmittingStep1(false);
        return;
      }

      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setErrorMsg('An account with this email address is already registered. Please log in.');
        setIsSubmittingStep1(false);
        return;
      }

      if (!data.user) {
        setErrorMsg('Account creation could not be completed. Please try again.');
        setIsSubmittingStep1(false);
        return;
      }

      const isEmailConfirmed = Boolean(data.user.email_confirmed_at);

      if (data.session && isEmailConfirmed) {
        const hydratedUser = await fetchAuthenticatedUserProfile(supabase, data.user);
        hydratedUser.emailConfirmed = true;
        hydratedUser.emailConfirmedAt = data.user.email_confirmed_at || null;
        hydratedUser.setupCompleted = false;
        setIsSubmittingStep1(false);
        clearPendingSignupDraft();
        onStep1Authenticated?.(hydratedUser, true);
        return;
      }

      if (data.session && !isEmailConfirmed) {
        await supabase.auth.signOut().catch(() => {});
        try {
          localStorage.removeItem('studyvault_active_user');
        } catch {}
      }

      setVerificationPendingEmail(cleanEmail);
      onVerificationPendingChange?.(cleanEmail);
      setPassword('');
      setConfirmPassword('');
      setIsSubmittingStep1(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'A network error occurred while creating your account.');
      setIsSubmittingStep1(false);
    }
  };

  const handleResendVerification = async () => {
    const targetEmail = (verificationPendingEmail || email).trim().toLowerCase();
    if (!targetEmail || isResending || resendCooldown > 0) return;

    setResendErrorMsg(null);
    setResendSuccessMsg(null);

    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setResendErrorMsg('Authentication service is not configured yet.');
      return;
    }

    setIsResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: targetEmail,
        options: {
          emailRedirectTo: ONBOARDING_EMAIL_REDIRECT_URL
        }
      });

      if (error) {
        const lower = error.message.toLowerCase();
        if (
          error.status === 429 ||
          lower.includes('rate limit') ||
          lower.includes('security purposes') ||
          lower.includes('only request this once') ||
          lower.includes('too many requests')
        ) {
          setResendErrorMsg(
            'Please wait a moment before requesting another verification email.'
          );
          setResendCooldown(60);
        } else {
          setResendErrorMsg(error.message);
        }
      } else {
        setResendSuccessMsg(
          `Verification email sent to ${targetEmail}. Check your inbox and spam folder.`
        );
        setResendCooldown(60);
      }
    } catch (err: any) {
      setResendErrorMsg(err?.message || 'Failed to resend verification email.');
    } finally {
      setIsResending(false);
    }
  };

  // --------------------------------------------------------------------------
  // STEP 2 HANDLERS & VALIDATION
  // --------------------------------------------------------------------------
  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;

    setErrorMsg(null);
    setInfoMsg(null);

    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setErrorMsg('Supabase connection is required to upload an avatar.');
      return;
    }

    setIsUploadingAvatar(true);
    const res = await uploadProfileAvatar(supabase, user.id, file);
    setIsUploadingAvatar(false);

    if (res.error) {
      setErrorMsg(res.error);
    } else if (res.url) {
      setAvatarUrl(res.url);
      setInfoMsg('Profile picture uploaded.');
    }
  };

  const isStep2Valid = useMemo(() => {
    const nameCheck = validateDisplayName(displayName);
    const handleCheck = validateOnboardingHandle(handle);
    return (
      nameCheck.valid &&
      handleCheck.valid &&
      !checkingHandle &&
      handleAvailable !== false
    );
  }, [displayName, handle, checkingHandle, handleAvailable]);

  const handleStep2Next = () => {
    setErrorMsg(null);
    setInfoMsg(null);

    const nameCheck = validateDisplayName(displayName);
    if (!nameCheck.valid) {
      setErrorMsg(nameCheck.error || 'Display Name is required.');
      return;
    }

    const cleanedHandle = normalizeOnboardingHandle(handle);
    const handleCheck = validateOnboardingHandle(cleanedHandle);
    if (!handleCheck.valid) {
      setErrorMsg(handleCheck.error || 'Please choose a valid @handle.');
      return;
    }

    if (checkingHandle) {
      setErrorMsg('Please wait while we verify handle availability.');
      return;
    }

    if (handleAvailable === false) {
      setErrorMsg(`@${cleanedHandle} is already taken. Please choose another handle.`);
      return;
    }

    setHandle(cleanedHandle);
    setActiveStep(3);
  };

  // --------------------------------------------------------------------------
  // STEP 3 HANDLERS & VALIDATION
  // --------------------------------------------------------------------------
  const handleSelectTier = (tierKey: OnboardingTierKey) => {
    if (selectedTierKey === tierKey) return;
    const prevIsSchool = selectedTierKey === 'high_school' || selectedTierKey === 'college';
    const nextIsSchool = tierKey === 'high_school' || tierKey === 'college';

    setSelectedTierKey(tierKey);
    setErrorMsg(null);

    // Clear incompatible academic details when switching between School/College and University tiers
    if (selectedTierKey && prevIsSchool !== nextIsSchool) {
      setInstitution('');
      setMajorOrProgram('');
      setAcademicTerm('');
      setIsCustomTrackMode(false);
      setIsCustomProgramMode(false);
    } else if (selectedTierKey && selectedTierKey !== tierKey) {
      setAcademicTerm('');
      if (!nextIsSchool) {
        setMajorOrProgram('');
        setIsCustomProgramMode(false);
      }
    }
  };

  const handleStep3Next = () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!selectedTierKey) {
      setErrorMsg('Please select your current degree level to continue.');
      return;
    }
    setActiveStep(4);
  };

  // --------------------------------------------------------------------------
  // STEP 4 CATALOG OPTIONS & VALIDATION
  // --------------------------------------------------------------------------
  const isSchoolOrCollegeTier =
    selectedTierKey === 'high_school' || selectedTierKey === 'college';

  const tierProgramOptions = useMemo(() => {
    if (!selectedTierKey || isSchoolOrCollegeTier) return [];
    const targetDegreeTier =
      selectedTierKey === 'masters'
        ? "Master's"
        : selectedTierKey === 'phd'
        ? 'PhD'
        : 'Undergraduate';

    const catalogNames = getAllPrograms()
      .filter((p) => p.degreeTier === targetDegreeTier)
      .map((p) => p.name);

    const supplemental =
      SUPPLEMENTAL_PROGRAMS_BY_TIER[selectedTierKey as 'bachelors' | 'masters' | 'phd'] || [];

    const seen = new Set<string>();
    const combined: string[] = [];
    [...supplemental, ...catalogNames].forEach((name) => {
      const key = name.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(name.trim());
      }
    });
    return combined;
  }, [selectedTierKey, isSchoolOrCollegeTier]);

  const filteredProgramOptions = useMemo(() => {
    const q = programSearchQuery.trim().toLowerCase();
    if (!q) return tierProgramOptions;
    return tierProgramOptions.filter((p) => p.toLowerCase().includes(q));
  }, [tierProgramOptions, programSearchQuery]);

  const termOptions = useMemo(() => {
    if (selectedTierKey === 'high_school') return HIGH_SCHOOL_GRADES;
    if (selectedTierKey === 'college') return COLLEGE_GRADES;
    if (selectedTierKey === 'masters') return MASTERS_SEMESTERS;
    if (selectedTierKey === 'phd') return PHD_TERMS;
    return BACHELORS_SEMESTERS;
  }, [selectedTierKey]);

  const isStep4Valid = useMemo(() => {
    if (!selectedTierKey) return false;
    return (
      institution.trim().length > 0 &&
      majorOrProgram.trim().length > 0 &&
      academicTerm.trim().length > 0
    );
  }, [selectedTierKey, institution, majorOrProgram, academicTerm]);

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingFinal || !user) return;

    setErrorMsg(null);
    setInfoMsg(null);

    // 1. Re-verify Step 2 fields
    const nameCheck = validateDisplayName(displayName);
    if (!nameCheck.valid) {
      setErrorMsg(nameCheck.error || 'Display Name is required.');
      setActiveStep(2);
      return;
    }

    const cleanHandle = normalizeOnboardingHandle(handle);
    const handleCheck = validateOnboardingHandle(cleanHandle);
    if (!handleCheck.valid) {
      setErrorMsg(handleCheck.error || 'Valid @handle is required.');
      setActiveStep(2);
      return;
    }

    // 2. Re-verify Step 3 degree tier
    const tierObj = DEGREE_TIER_OPTIONS.find((t) => t.key === selectedTierKey);
    if (!tierObj) {
      setErrorMsg('Please select your degree level.');
      setActiveStep(3);
      return;
    }

    // 3. Strictly validate Step 4 fields (no blank or whitespace-only values)
    const cleanInstitution = institution.trim();
    const cleanMajor = majorOrProgram.trim();
    const cleanTerm = academicTerm.trim();

    if (!cleanInstitution) {
      setErrorMsg(
        isSchoolOrCollegeTier
          ? 'Please enter your school or college name.'
          : 'Please select or enter your university or institution.'
      );
      return;
    }
    if (!cleanMajor) {
      setErrorMsg(
        isSchoolOrCollegeTier
          ? 'Please select or enter your academic track / stream.'
          : 'Please select or enter your degree program / major.'
      );
      return;
    }
    if (!cleanTerm) {
      setErrorMsg(
        isSchoolOrCollegeTier
          ? 'Please select your current grade or year.'
          : 'Please select your current semester or academic year.'
      );
      return;
    }

    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setErrorMsg('Supabase connection is required to complete setup.');
      return;
    }

    setIsSavingFinal(true);

    try {
      const {
        data: { user: authUser }
      } = await supabase.auth.getUser();

      if (!authUser) {
        setErrorMsg('Your session has expired. Please log in again.');
        setIsSavingFinal(false);
        return;
      }

      const finalSettings: UserSettingsData = {
        ...DEFAULT_USER_SETTINGS,
        ...(user.settings || {}),
        ...(flareSettings || {})
      };

      const finalPreferences: UserPreferencesData = {
        ...DEFAULT_USER_PREFERENCES,
        ...(user.preferences || {})
      };

      const computedAcademicYear = isSchoolOrCollegeTier
        ? cleanTerm
        : inferAcademicYearFromSemester(cleanTerm, tierObj.key);

      const computedSemester = isSchoolOrCollegeTier ? cleanTerm : cleanTerm;

      const result = await saveUserProfileToSupabase(supabase, authUser, {
        displayName: displayName.trim(),
        username: cleanHandle,
        bio: bio.trim(),
        avatarUrl,
        setupCompleted: true,
        educationLevel: tierObj.educationLevel,
        undergraduateStage: tierObj.undergraduateStage,
        majorOrField: cleanMajor,
        institution: cleanInstitution,
        academicYear: computedAcademicYear,
        semester: computedSemester,
        settings: finalSettings,
        preferences: finalPreferences
      });

      if (!result.success || !result.user) {
        setErrorMsg(result.error || 'Could not save your academic profile.');
        setIsSavingFinal(false);
        return;
      }

      registerStudentToUniversity(user.id, cleanInstitution);
      clearSetupDraft(user.id);
      clearPendingSignupDraft();

      setIsSavingFinal(false);
      onUserUpdated?.(result.user);
      onSetupCompleted?.(result.user);
    } catch (err: any) {
      setErrorMsg(err?.message || 'An unexpected error occurred while completing setup.');
      setIsSavingFinal(false);
    }
  };

  // --------------------------------------------------------------------------
  // PROGRESS BAR METADATA
  // --------------------------------------------------------------------------
  const stepsMeta = [
    { num: 1, shortLabel: 'Account', title: 'Account Creation & Email Verification' },
    { num: 2, shortLabel: 'Profile', title: 'Basic Profile Setup' },
    { num: 3, shortLabel: 'Degree', title: 'Degree Level Selection' },
    { num: 4, shortLabel: 'Academic', title: 'Program & Academic Details' }
  ] as const;

  const currentStepInfo = stepsMeta.find((s) => s.num === activeStep) || stepsMeta[0];

  // --------------------------------------------------------------------------
  // RENDER
  // --------------------------------------------------------------------------
  return (
    <div className="relative z-10 flex-1 flex flex-col justify-center items-center px-6 py-8 sm:py-12 pb-24 md:pb-14 font-outfit">
      <div className="w-full max-w-xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between mb-6">
          {stageMode === 'step1' ? (
            <button
              type="button"
              onClick={onBackToHome}
              className="min-h-[44px] inline-flex items-center gap-2 text-[14px] font-medium text-[#8C9BB3] hover:text-[#EEF3FA] transition-colors cursor-pointer rounded-[10px] px-1"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Xeusar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] bg-[#162033] hover:border-red-500/40 border border-white/[0.08] text-[14px] font-medium text-[#8C9BB3] hover:text-red-200 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-[#EEF3FA] rounded-[8px] flex items-center justify-center">
              <GraduationCap className="w-4 h-4 text-[#0A1019]" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-[#EEF3FA]">
              Xeusar
            </span>
          </div>
        </div>

        {/* Main Centered Walkthrough Card */}
        <div className="bg-[#101826] border border-white/[0.08] rounded-[14px] p-6 sm:p-8 shadow-2xl">
          {/* Progress Indicator Header */}
          <div className="mb-6 pb-5 border-b border-white/[0.08]">
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="text-[14px] font-medium text-[#38E1F2] shrink-0">
                Step <span className="num">{activeStep}</span> of <span className="num">4</span>
              </span>
              <span className="text-[14px] text-[#8C9BB3] truncate">
                {currentStepInfo.title}
              </span>
            </div>

            {/* 4-Segment Progress Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-2">
              {stepsMeta.map((step) => {
                const isCompleted = step.num < activeStep;
                const isCurrent = step.num === activeStep;
                return (
                  <div key={step.num} className="space-y-1.5 min-w-0">
                    <div
                      className={`h-1.5 rounded-full transition-colors ${
                        isCompleted
                          ? 'bg-[#38E1F2]/75'
                          : isCurrent
                          ? 'bg-[#38E1F2]'
                          : 'bg-white/[0.08]'
                      }`}
                    />
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className={`text-[13px] truncate ${
                          isCurrent
                            ? 'text-[#EEF3FA] font-semibold'
                            : isCompleted
                            ? 'text-[#8C9BB3]'
                            : 'text-[#8C9BB3]/60'
                        }`}
                      >
                        <span className="num">{step.num}.</span> {step.shortLabel}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* External Callback Feedback Banner */}
          {externalBannerMessage && (
            <div
              role={externalBannerMessage.type === 'error' ? 'alert' : 'status'}
              className={`mb-6 p-4 rounded-[10px] text-[14px] flex items-start gap-2.5 border ${
                externalBannerMessage.type === 'error'
                  ? 'bg-red-500/10 border-red-500/30 text-red-200'
                  : externalBannerMessage.type === 'success'
                  ? 'bg-[#162033] border-[#38E1F2]/30 text-[#EEF3FA]'
                  : 'bg-[#162033] border-white/[0.12] text-[#EEF3FA]'
              }`}
            >
              {externalBannerMessage.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#38E1F2] shrink-0 mt-0.5" />
              )}
              <div className="flex-1 leading-relaxed">{externalBannerMessage.text}</div>
            </div>
          )}

          {/* General Alert Messages */}
          {errorMsg && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-[10px] bg-red-500/10 border border-red-500/30 text-red-200 text-[14px] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <p className="leading-relaxed">{errorMsg}</p>
                {!supabaseConfig.isConnected && onOpenBackendConfig && (
                  <button
                    type="button"
                    onClick={onOpenBackendConfig}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-[10px] bg-[#162033] hover:border-white/[0.16] border border-white/[0.08] text-[#EEF3FA] font-medium text-[14px] transition-colors cursor-pointer"
                  >
                    <span>Configure Connection</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="mb-6 p-4 rounded-[10px] bg-[#162033] border border-[#38E1F2]/30 text-[#EEF3FA] text-[14px] flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-[#38E1F2] shrink-0 mt-0.5" />
              <span className="leading-relaxed">{infoMsg}</span>
            </div>
          )}

          {/* ================================================================
              STEP 1: ACCOUNT CREATION & EMAIL VERIFICATION
              ================================================================ */}
          {activeStep === 1 && (
            <>
              {verificationPendingEmail ? (
                <div className="space-y-6">
                  <div className="text-center space-y-2">
                    <div className="w-14 h-14 rounded-[14px] bg-[#162033] border border-white/[0.08] flex items-center justify-center mx-auto text-[#38E1F2]">
                      <Mail className="w-7 h-7" />
                    </div>
                    <h1 className="text-[28px] font-semibold text-[#EEF3FA] tracking-[-0.03em]">
                      Verify your email address
                    </h1>
                    <p className="text-[15px] text-[#8C9BB3] leading-relaxed max-w-md mx-auto">
                      We sent a confirmation link to{' '}
                      <span className="text-[#EEF3FA] font-semibold break-all">
                        {verificationPendingEmail}
                      </span>
                      . Click the confirmation link in your email to verify your account and unlock Step <span className="num">2</span>.
                    </p>
                  </div>

                  {resendErrorMsg && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-[10px] bg-red-500/10 border border-red-500/30 text-red-200 text-[14px] flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{resendErrorMsg}</span>
                    </div>
                  )}

                  {resendSuccessMsg && (
                    <div
                      role="status"
                      className="p-3.5 rounded-[10px] bg-[#162033] border border-[#38E1F2]/30 text-[#EEF3FA] text-[14px] flex items-start gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#38E1F2] shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{resendSuccessMsg}</span>
                    </div>
                  )}

                  {/* Resend & Manual Status Check Actions */}
                  <div className="space-y-3 pt-1">
                    <button
                      type="button"
                      onClick={() => checkVerificationNow(false)}
                      disabled={isCheckingVerification}
                      className="w-full min-h-[44px] py-2.5 px-5 rounded-[10px] bg-[#38E1F2] hover:bg-[#5ce8f7] disabled:opacity-50 text-[#04222A] font-semibold text-[14px] transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {isCheckingVerification ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Checking verification...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>I&apos;ve verified my email — continue</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleResendVerification}
                      disabled={isResending || resendCooldown > 0}
                      className="w-full min-h-[44px] py-2.5 px-5 rounded-[10px] bg-[#162033] hover:border-white/[0.16] disabled:opacity-50 border border-white/[0.08] text-[#EEF3FA] font-medium text-[14px] transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {isResending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending confirmation link...</span>
                        </>
                      ) : resendCooldown > 0 ? (
                        <>
                          <RefreshCw className="w-4 h-4" />
                          <span>Resend available in <span className="num">{resendCooldown}</span>s</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-4 h-4" />
                          <span>Resend confirmation link</span>
                        </>
                      )}
                    </button>

                    <div className="pt-2 flex items-center justify-between text-[14px] text-[#8C9BB3]">
                      <button
                        type="button"
                        onClick={() => {
                          clearPendingSignupDraft();
                          setVerificationPendingEmail(null);
                          onVerificationPendingChange?.(null);
                          setResendErrorMsg(null);
                          setResendSuccessMsg(null);
                        }}
                        className="hover:text-[#EEF3FA] transition-colors cursor-pointer"
                      >
                        Use a different email
                      </button>
                      {onSwitchToLogin && (
                        <button
                          type="button"
                          onClick={() => {
                            clearPendingSignupDraft();
                            setVerificationPendingEmail(null);
                            onVerificationPendingChange?.(null);
                            onSwitchToLogin();
                          }}
                          className="text-[#EEF3FA] hover:text-[#38E1F2] font-medium cursor-pointer"
                        >
                          Back to log in
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleStep1Submit} className="space-y-4" noValidate>
                  <div className="mb-2">
                    <h1 className="text-[28px] font-semibold text-[#EEF3FA] tracking-[-0.03em]">
                      Create your Xeusar account
                    </h1>
                    <p className="text-[15px] text-[#8C9BB3] mt-1.5 leading-relaxed">
                      Start with your email and a secure password. You&apos;ll verify your email before setting up your academic profile.
                    </p>
                  </div>

                  {/* Email Address */}
                  <div>
                    <label
                      htmlFor="onboarding-email"
                      className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5"
                    >
                      Email Address <span className="text-[#38E1F2]">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#8C9BB3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="onboarding-email"
                        name="email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="you@gmail.com"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 text-[14px] focus:outline-none focus:border-[#38E1F2]"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="onboarding-password"
                        className="block text-[14px] font-medium text-[#EEF3FA]"
                      >
                        Password <span className="text-[#38E1F2]">*</span>
                      </label>
                      {password && (
                        <span className={`text-[13px] ${passwordStrength.textClass}`}>
                          {passwordStrength.label}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#8C9BB3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="onboarding-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="Minimum 8 characters"
                        className="w-full min-h-[44px] pl-10 pr-11 py-2.5 bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 text-[14px] focus:outline-none focus:border-[#38E1F2]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#8C9BB3] hover:text-[#EEF3FA] cursor-pointer rounded-[8px]"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {/* Password Strength Bar */}
                    {password && (
                      <div className="grid grid-cols-4 gap-1.5 mt-2">
                        {[1, 2, 3, 4].map((level) => (
                          <div
                            key={level}
                            className={`h-1 rounded-full transition-colors ${
                              passwordStrength.score >= level
                                ? passwordStrength.barClass
                                : 'bg-white/[0.08]'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="onboarding-confirm-password"
                        className="block text-[14px] font-medium text-[#EEF3FA]"
                      >
                        Confirm Password <span className="text-[#38E1F2]">*</span>
                      </label>
                      {confirmPassword && (
                        <span
                          className={`text-[13px] ${
                            password === confirmPassword ? 'text-[#38E1F2]' : 'text-red-400'
                          }`}
                        >
                          {password === confirmPassword ? 'Passwords match' : 'Does not match'}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#8C9BB3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="onboarding-confirm-password"
                        name="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="Re-enter your password"
                        className="w-full min-h-[44px] pl-10 pr-11 py-2.5 bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 text-[14px] focus:outline-none focus:border-[#38E1F2]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                        }
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#8C9BB3] hover:text-[#EEF3FA] cursor-pointer rounded-[8px]"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmittingStep1}
                    className="w-full min-h-[44px] mt-2 py-2.5 px-5 rounded-[10px] bg-[#38E1F2] hover:bg-[#5ce8f7] disabled:opacity-50 text-[#04222A] font-semibold text-[14px] transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isSubmittingStep1 ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating account...</span>
                      </>
                    ) : (
                      <>
                        <span>Create account &amp; verify email</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  {onSwitchToLogin && (
                    <div className="pt-4 border-t border-white/[0.08] text-center">
                      <p className="text-[14px] text-[#8C9BB3]">
                        Already have an account?{' '}
                        <button
                          type="button"
                          onClick={onSwitchToLogin}
                          className="text-[#EEF3FA] hover:text-[#38E1F2] font-semibold cursor-pointer underline underline-offset-4"
                        >
                          Log in
                        </button>
                      </p>
                    </div>
                  )}
                </form>
              )}
            </>
          )}

          {/* ================================================================
              STEP 2: BASIC PROFILE SETUP
              ================================================================ */}
          {stageMode === 'authenticated' && activeStep === 2 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-[28px] font-semibold text-[#EEF3FA] tracking-[-0.03em]">
                  Set up your profile
                </h1>
                <p className="text-[15px] text-[#8C9BB3] mt-1.5 leading-relaxed">
                  Add a profile photo, choose your display name, and claim a unique <span className="text-[#EEF3FA] font-medium">@handle</span> for peers to recognize your contributions.
                </p>
              </div>

              {/* Circular Avatar Upload + Presets */}
              <div className="p-4 rounded-[14px] bg-[#162033] border border-white/[0.08] flex flex-col sm:flex-row items-center gap-4">
                <div className="relative shrink-0">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName || 'Profile Avatar'}
                      referrerPolicy="no-referrer"
                      className="w-24 h-24 rounded-full object-cover border-2 border-[#38E1F2] bg-[#0A1019]"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-full bg-[#101826] border-2 border-white/[0.16] flex items-center justify-center text-[#38E1F2] font-semibold text-2xl">
                      {(displayName || user?.email || 'S').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                    title="Upload Profile Picture"
                    className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#38E1F2] text-[#04222A] flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer border-2 border-[#162033]"
                  >
                    {isUploadingAvatar ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Camera className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />
                </div>

                <div className="flex-1 w-full space-y-2.5 text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingAvatar}
                      className="min-h-[36px] px-3 py-1.5 rounded-[10px] bg-[#101826] hover:border-white/[0.16] border border-white/[0.08] text-[14px] font-medium text-[#EEF3FA] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Upload className="w-4 h-4 text-[#38E1F2]" />
                      <span>{isUploadingAvatar ? 'Uploading...' : 'Upload photo'}</span>
                    </button>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl('')}
                        className="min-h-[36px] px-3 py-1.5 rounded-[10px] bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-[14px] text-red-200 transition-colors cursor-pointer"
                      >
                        Use default
                      </button>
                    )}
                  </div>
                  <p className="text-[13px] text-[#8C9BB3]">
                    PNG, JPG, WEBP, or GIF up to <span className="num">2 MB</span> · Or pick a preset:
                  </p>
                  <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                    {AVATAR_PRESETS.map((preset) => {
                      const isSelected = avatarUrl === preset.url;
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => setAvatarUrl(preset.url)}
                          title={preset.name}
                          className={`w-9 h-9 rounded-full overflow-hidden border transition-all cursor-pointer ${
                            isSelected
                              ? 'border-[#38E1F2] ring-2 ring-[#38E1F2]/40 scale-105'
                              : 'border-white/[0.12] opacity-75 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={preset.url}
                            alt={preset.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Display Name */}
              <div>
                <label
                  htmlFor="onboarding-display-name"
                  className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5"
                >
                  Display Name <span className="text-[#38E1F2]">*</span>
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#8C9BB3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="onboarding-display-name"
                    type="text"
                    required
                    maxLength={100}
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="e.g. Amina Tariq"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 text-[14px] focus:outline-none focus:border-[#38E1F2]"
                  />
                </div>
              </div>

              {/* User Handle (@handle) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="onboarding-handle"
                    className="block text-[14px] font-medium text-[#EEF3FA] shrink-0"
                  >
                    User Handle <span className="text-[#38E1F2]">*</span>
                  </label>
                  {checkingHandle && (
                    <span className="text-[13px] text-[#8C9BB3] flex items-center gap-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Checking availability...</span>
                    </span>
                  )}
                  {!checkingHandle && handleHint && (
                    <span
                      className={`text-[13px] truncate ${
                        handleAvailable ? 'text-[#38E1F2]' : 'text-red-400'
                      }`}
                    >
                      {handleHint}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <AtSign className="w-4 h-4 text-[#8C9BB3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="onboarding-handle"
                    type="text"
                    required
                    autoComplete="off"
                    value={handle}
                    onChange={(e) => {
                      setHandle(normalizeOnboardingHandle(e.target.value));
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="amina_tariq"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 text-[14px] focus:outline-none focus:border-[#38E1F2]"
                  />
                </div>
                <p className="text-[13px] text-[#8C9BB3] mt-1.5">
                  <span className="num">3–30</span> characters · lowercase letters, numbers, and underscores (_) only.
                </p>
              </div>

              {/* Bio / Description */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="onboarding-bio"
                    className="text-[14px] font-medium text-[#EEF3FA] flex items-center gap-1.5"
                  >
                    <FileText className="w-4 h-4 text-[#8C9BB3]" />
                    <span>Bio / Academic Intro</span>
                    <span className="text-[13px] text-[#8C9BB3] font-normal">(Optional)</span>
                  </label>
                  <span className="num text-[13px] text-[#8C9BB3]">
                    {bio.length}/240
                  </span>
                </div>
                <textarea
                  id="onboarding-bio"
                  rows={3}
                  maxLength={240}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share your academic interests, subjects you love, or study goals..."
                  className="w-full px-3.5 py-2.5 bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 text-[14px] focus:outline-none focus:border-[#38E1F2] resize-none"
                />
              </div>

              {/* Step 2 Navigation Controls */}
              <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled
                  title="Email verification is already complete"
                  className="min-h-[44px] px-4 py-2.5 rounded-[10px] bg-[#162033]/60 border border-white/[0.08] text-[#8C9BB3]/50 text-[14px] font-medium inline-flex items-center gap-1.5 cursor-not-allowed"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  disabled={!isStep2Valid}
                  onClick={handleStep2Next}
                  className="min-h-[44px] px-6 py-2.5 rounded-[10px] bg-[#38E1F2] hover:bg-[#5ce8f7] disabled:opacity-40 disabled:cursor-not-allowed text-[#04222A] font-semibold text-[14px] transition-colors cursor-pointer inline-flex items-center gap-2"
                >
                  <span>Next</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ================================================================
              STEP 3: DEGREE LEVEL SELECTION
              ================================================================ */}
          {stageMode === 'authenticated' && activeStep === 3 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-[28px] font-semibold text-[#EEF3FA] tracking-[-0.03em]">
                  Select your degree level
                </h1>
                <p className="text-[15px] text-[#8C9BB3] mt-1.5 leading-relaxed">
                  Choose the academic tier that matches your current enrollment so we can tailor your workspace.
                </p>
              </div>

              <div className="space-y-3">
                {DEGREE_TIER_OPTIONS.map((tier) => {
                  const Icon = tier.icon;
                  const isSelected = selectedTierKey === tier.key;
                  return (
                    <button
                      key={tier.key}
                      type="button"
                      onClick={() => handleSelectTier(tier.key)}
                      className={`w-full p-4 rounded-[14px] border text-left transition-colors cursor-pointer flex items-center gap-3.5 ${
                        isSelected
                          ? 'bg-[#162033] border-[#38E1F2]'
                          : 'bg-[#162033] border-white/[0.08] hover:border-white/[0.16]'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-[10px] flex items-center justify-center shrink-0 border transition-colors ${
                          isSelected
                            ? 'bg-[#38E1F2] text-[#04222A] border-[#38E1F2]'
                            : 'bg-[#101826] text-[#EEF3FA] border-white/[0.08]'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[16px] font-semibold text-[#EEF3FA]">
                            {tier.title}
                          </span>
                          <div
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-[#38E1F2] border-[#38E1F2] text-[#04222A]'
                                : 'border-white/25'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3" />}
                          </div>
                        </div>
                        <p className="text-[14px] text-[#8C9BB3] mt-0.5 leading-snug">
                          {tier.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Step 3 Navigation Controls */}
              <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setActiveStep(2);
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-[10px] bg-[#162033] hover:border-white/[0.16] border border-white/[0.08] text-[#EEF3FA] text-[14px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  disabled={!selectedTierKey}
                  onClick={handleStep3Next}
                  className="min-h-[44px] px-6 py-2.5 rounded-[10px] bg-[#38E1F2] hover:bg-[#5ce8f7] disabled:opacity-40 disabled:cursor-not-allowed text-[#04222A] font-semibold text-[14px] transition-colors cursor-pointer inline-flex items-center gap-2"
                >
                  <span>Next</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ================================================================
              STEP 4: PROGRAM-SPECIFIC ACADEMIC DETAILS (DYNAMIC & MANDATORY)
              ================================================================ */}
          {stageMode === 'authenticated' && activeStep === 4 && (
            <form onSubmit={handleCompleteOnboarding} className="space-y-5" noValidate>
              <div>
                <h1 className="text-[28px] font-semibold text-[#EEF3FA] tracking-[-0.03em]">
                  {isSchoolOrCollegeTier
                    ? 'School & track details'
                    : 'University & program details'}
                </h1>
                <p className="text-[15px] text-[#8C9BB3] mt-1.5 leading-relaxed">
                  {isSchoolOrCollegeTier
                    ? `Complete your ${
                        selectedTierKey === 'high_school' ? 'High School' : 'College'
                      } details below. All fields are required.`
                    : `Complete your ${
                        DEGREE_TIER_OPTIONS.find((t) => t.key === selectedTierKey)?.title ||
                        'University'
                      } details below. All fields are required.`}
                </p>
              </div>

              {isSchoolOrCollegeTier ? (
                <div className="space-y-4">
                  {/* Institution / School / College Name */}
                  <div>
                    <label
                      htmlFor="onboarding-school-name"
                      className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5"
                    >
                      {selectedTierKey === 'high_school'
                        ? 'School / High School Name'
                        : 'College / Institution Name'}{' '}
                      <span className="text-[#38E1F2]">*</span>
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-[#8C9BB3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="onboarding-school-name"
                        type="text"
                        required
                        value={institution}
                        onChange={(e) => {
                          setInstitution(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder={
                          selectedTierKey === 'high_school'
                            ? 'e.g. Beaconhouse School System, Roots International'
                            : 'e.g. Punjab Group of Colleges, Government College Lahore'
                        }
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 text-[14px] focus:outline-none focus:border-[#38E1F2]"
                      />
                    </div>
                  </div>

                  {/* Track / Stream */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="onboarding-track-select"
                        className="block text-[14px] font-medium text-[#EEF3FA]"
                      >
                        Track / Stream <span className="text-[#38E1F2]">*</span>
                      </label>
                      {isCustomTrackMode && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsCustomTrackMode(false);
                            setMajorOrProgram('');
                          }}
                          className="text-[14px] text-[#8C9BB3] hover:text-[#EEF3FA] cursor-pointer"
                        >
                          Choose from list
                        </button>
                      )}
                    </div>

                    {!isCustomTrackMode ? (
                      <select
                        id="onboarding-track-select"
                        value={
                          SCHOOL_COLLEGE_TRACKS.includes(majorOrProgram)
                            ? majorOrProgram
                            : ''
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__custom__') {
                            setIsCustomTrackMode(true);
                            setMajorOrProgram('');
                          } else {
                            setMajorOrProgram(val);
                          }
                          if (errorMsg) setErrorMsg(null);
                        }}
                        className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] text-[14px] focus:outline-none focus:border-[#38E1F2] cursor-pointer"
                      >
                        <option value="" className="bg-[#101826] text-[#EEF3FA]">Select your academic track or stream...</option>
                        {SCHOOL_COLLEGE_TRACKS.map((track) => (
                          <option key={track} value={track} className="bg-[#101826] text-[#EEF3FA]">
                            {track}
                          </option>
                        ))}
                        <option value="__custom__" className="bg-[#101826] text-[#EEF3FA]">Custom / Other Stream...</option>
                      </select>
                    ) : (
                      <input
                        type="text"
                        required
                        value={majorOrProgram}
                        onChange={(e) => {
                          setMajorOrProgram(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="Enter your custom track or stream (e.g. IB Diploma, General Arts)"
                        className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#162033] border border-[#38E1F2]/60 rounded-[10px] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 text-[14px] focus:outline-none focus:border-[#38E1F2]"
                      />
                    )}
                  </div>

                  {/* Current Grade / Year */}
                  <div>
                    <label
                      htmlFor="onboarding-grade-select"
                      className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5"
                    >
                      Current Grade / Year <span className="text-[#38E1F2]">*</span>
                    </label>
                    <select
                      id="onboarding-grade-select"
                      value={academicTerm}
                      onChange={(e) => {
                        setAcademicTerm(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] text-[14px] focus:outline-none focus:border-[#38E1F2] cursor-pointer"
                    >
                      <option value="" className="bg-[#101826] text-[#EEF3FA]">Select current grade or year...</option>
                      {termOptions.map((grade) => (
                        <option key={grade} value={grade} className="bg-[#101826] text-[#EEF3FA]">
                          {grade}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* University / Institution (Searchable HEC Dropdown + Custom Fallback) */}
                  <div>
                    <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                      University / Institution <span className="text-[#38E1F2]">*</span>
                    </label>
                    <HecUniversitySelect
                      value={institution}
                      onChange={(uniName) => {
                        setInstitution(uniName);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Search HEC university or add custom institution..."
                      studentId={user?.id}
                      required={true}
                    />
                  </div>

                  {/* Specific Degree Program / Major (Searchable Dropdown + Custom Option) */}
                  <div className="space-y-2" ref={programDropdownRef}>
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-[14px] font-medium text-[#EEF3FA]">
                        Degree Program / Major <span className="text-[#38E1F2]">*</span>
                      </label>
                      {isCustomProgramMode && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsCustomProgramMode(false);
                            setMajorOrProgram('');
                          }}
                          className="text-[14px] text-[#8C9BB3] hover:text-[#EEF3FA] cursor-pointer"
                        >
                          Choose from catalog
                        </button>
                      )}
                    </div>

                    {!isCustomProgramMode ? (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setIsProgramDropdownOpen((prev) => !prev)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#162033] hover:border-white/[0.16] border border-white/[0.08] focus:border-[#38E1F2] rounded-[10px] text-left text-[14px] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <GraduationCap className="w-4 h-4 text-[#38E1F2] shrink-0" />
                            <span
                              className={`truncate ${
                                majorOrProgram ? 'text-[#EEF3FA] font-medium' : 'text-[#8C9BB3]/70'
                              }`}
                            >
                              {majorOrProgram || 'Select degree program or major...'}
                            </span>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-[#8C9BB3] shrink-0 transition-transform ${
                              isProgramDropdownOpen ? 'rotate-180 text-[#38E1F2]' : ''
                            }`}
                          />
                        </button>

                        {isProgramDropdownOpen && (
                          <div className="absolute z-40 mt-2 w-full bg-[#101826] border border-white/[0.12] rounded-[14px] shadow-2xl overflow-hidden">
                            <div className="p-2.5 border-b border-white/[0.08]">
                              <div className="relative">
                                <Search className="w-4 h-4 text-[#8C9BB3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="text"
                                  autoFocus
                                  value={programSearchQuery}
                                  onChange={(e) => setProgramSearchQuery(e.target.value)}
                                  placeholder="Search degree programs (e.g. BS Artificial Intelligence)..."
                                  className="w-full min-h-[40px] pl-9 pr-3 py-2 bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 text-[14px] focus:outline-none focus:border-[#38E1F2]"
                                />
                              </div>
                            </div>

                            <div className="max-h-52 overflow-y-auto p-1.5 space-y-0.5">
                              {filteredProgramOptions.map((progName) => {
                                const selected = majorOrProgram === progName;
                                return (
                                  <button
                                    key={progName}
                                    type="button"
                                    onClick={() => {
                                      setMajorOrProgram(progName);
                                      setIsProgramDropdownOpen(false);
                                      setProgramSearchQuery('');
                                      if (errorMsg) setErrorMsg(null);
                                    }}
                                    className={`w-full min-h-[36px] px-3 py-2 rounded-[8px] text-left text-[14px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                      selected
                                        ? 'bg-[#162033] text-[#EEF3FA] font-semibold border border-[#38E1F2]/40'
                                        : 'text-[#8C9BB3] hover:bg-[#162033] hover:text-[#EEF3FA]'
                                    }`}
                                  >
                                    <span className="truncate">{progName}</span>
                                    {selected && (
                                      <Check className="w-4 h-4 text-[#38E1F2] shrink-0" />
                                    )}
                                  </button>
                                );
                              })}

                              {filteredProgramOptions.length === 0 && (
                                <p className="px-3 py-3 text-[14px] text-[#8C9BB3] text-center">
                                  No matching degree program found.
                                </p>
                              )}
                            </div>

                            <div className="p-2 border-t border-white/[0.08] bg-[#0A1019]/50">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsCustomProgramMode(true);
                                  setIsProgramDropdownOpen(false);
                                  setMajorOrProgram(programSearchQuery.trim());
                                  setProgramSearchQuery('');
                                }}
                                className="w-full min-h-[36px] px-3 py-2 rounded-[10px] bg-[#162033] hover:border-white/[0.16] border border-white/[0.08] text-[14px] font-medium text-[#EEF3FA] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Plus className="w-4 h-4 text-[#38E1F2]" />
                                <span>
                                  Custom / Other Degree Program
                                  {programSearchQuery.trim()
                                    ? `: "${programSearchQuery.trim()}"`
                                    : ''}
                                </span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <input
                        type="text"
                        required
                        value={majorOrProgram}
                        onChange={(e) => {
                          setMajorOrProgram(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="Enter your degree program or major (e.g. BS Robotics & AI)"
                        className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#162033] border border-[#38E1F2]/60 rounded-[10px] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 text-[14px] focus:outline-none focus:border-[#38E1F2]"
                      />
                    )}
                  </div>

                  {/* Current Semester or Academic Year */}
                  <div>
                    <label
                      htmlFor="onboarding-semester-select"
                      className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5"
                    >
                      {selectedTierKey === 'phd'
                        ? 'Current Academic Year / Semester'
                        : 'Current Semester'}{' '}
                      <span className="text-[#38E1F2]">*</span>
                    </label>
                    <select
                      id="onboarding-semester-select"
                      value={academicTerm}
                      onChange={(e) => {
                        setAcademicTerm(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] text-[14px] focus:outline-none focus:border-[#38E1F2] cursor-pointer"
                    >
                      <option value="" className="bg-[#101826] text-[#EEF3FA]">
                        {selectedTierKey === 'phd'
                          ? 'Select current year or semester...'
                          : 'Select your current semester...'}
                      </option>
                      {termOptions.map((term) => (
                        <option key={term} value={term} className="bg-[#101826] text-[#EEF3FA]">
                          {term}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Step 4 Navigation & Final Completion Controls */}
              <div className="pt-4 border-t border-white/[0.08] flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={isSavingFinal}
                  onClick={() => {
                    setErrorMsg(null);
                    setActiveStep(3);
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-[10px] bg-[#162033] hover:border-white/[0.16] disabled:opacity-40 border border-white/[0.08] text-[#EEF3FA] text-[14px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>

                <button
                  type="submit"
                  disabled={!isStep4Valid || isSavingFinal}
                  className="flex-1 sm:flex-initial min-h-[44px] justify-center px-6 py-2.5 rounded-[10px] bg-[#38E1F2] hover:bg-[#5ce8f7] disabled:opacity-40 disabled:cursor-not-allowed text-[#04222A] font-semibold text-[14px] transition-colors cursor-pointer inline-flex items-center gap-2"
                >
                  {isSavingFinal ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Completing setup...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Complete setup &amp; confirm</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
