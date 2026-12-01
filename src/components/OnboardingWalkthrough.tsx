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
    return { score: 0, label: 'Enter password', barClass: 'bg-white/10', textClass: 'text-white/40' };
  }
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (pwd.length >= 12) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd) || /[^a-zA-Z0-9]/.test(pwd)) score += 1;

  if (score <= 1) {
    return { score: 1, label: 'Weak (8+ chars required)', barClass: 'bg-rose-400', textClass: 'text-rose-300' };
  }
  if (score === 2) {
    return { score: 2, label: 'Fair', barClass: 'bg-amber-400', textClass: 'text-amber-300' };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', barClass: 'bg-cyan-400', textClass: 'text-cyan-300' };
  }
  return { score: 4, label: 'Strong', barClass: 'bg-emerald-400', textClass: 'text-emerald-300' };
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
  const [otpCode, setOtpCode] = useState('');
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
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
          'Your email is not verified yet. Please click the verification link in your inbox or enter the 6-digit code below.'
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

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = (verificationPendingEmail || email).trim().toLowerCase();
    const cleanToken = otpCode.trim();
    if (!targetEmail || !cleanToken || isVerifyingOtp) return;

    setResendErrorMsg(null);
    setResendSuccessMsg(null);

    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setResendErrorMsg('Authentication service is not configured yet.');
      return;
    }

    setIsVerifyingOtp(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: targetEmail,
        token: cleanToken,
        type: 'signup'
      });

      if (error) {
        setResendErrorMsg(
          error.message || 'Invalid or expired verification code. Please check your email or resend.'
        );
        setIsVerifyingOtp(false);
        return;
      }

      const verifiedUser = data.user || data.session?.user;
      if (verifiedUser && verifiedUser.email_confirmed_at) {
        const hydrated = await fetchAuthenticatedUserProfile(supabase, verifiedUser);
        setVerificationPendingEmail(null);
        onVerificationPendingChange?.(null);
        clearPendingSignupDraft();
        setIsVerifyingOtp(false);
        onStep1Authenticated?.(hydrated, true);
        return;
      }

      await checkVerificationNow(false);
    } catch (err: any) {
      setResendErrorMsg(err?.message || 'Could not verify code. Please try again.');
    } finally {
      setIsVerifyingOtp(false);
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
    <div className="relative z-10 flex-1 flex flex-col justify-center items-center px-4 py-8 sm:py-12 font-outfit">
      <div className="w-full max-w-xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between mb-5">
          {stageMode === 'step1' ? (
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-2 text-xs font-medium text-white/60 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Xeusar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-xs font-medium text-white/70 hover:text-rose-200 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-white rounded-lg flex items-center justify-center">
              <GraduationCap className="w-4 h-4 text-black" />
            </div>
            <span className="text-sm font-bold tracking-tight uppercase text-white">
              Xeusar
            </span>
          </div>
        </div>

        {/* Main Centered Charcoal Walkthrough Card */}
        <div className="bg-[#0c0e14]/95 border border-white/15 rounded-3xl p-6 sm:p-8 shadow-[0_25px_80px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
          {/* Progress Indicator Header */}
          <div className="mb-6 pb-5 border-b border-white/10">
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="text-[11px] font-mono font-semibold text-[#00f0ff] uppercase tracking-wider tabular-nums">
                Step {activeStep} of 4
              </span>
              <span className="text-[11px] text-white/50 truncate">
                {currentStepInfo.title}
              </span>
            </div>

            {/* 4-Segment Cyan Progress Bar */}
            <div className="grid grid-cols-4 gap-2">
              {stepsMeta.map((step) => {
                const isCompleted = step.num < activeStep;
                const isCurrent = step.num === activeStep;
                return (
                  <div key={step.num} className="space-y-1.5">
                    <div
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        isCompleted
                          ? 'bg-[#00f0ff]/80'
                          : isCurrent
                          ? 'bg-[#00f0ff] shadow-[0_0_12px_rgba(0,240,255,0.45)]'
                          : 'bg-white/10'
                      }`}
                    />
                    <div className="flex items-center gap-1">
                      <span
                        className={`text-[10px] font-mono tabular-nums ${
                          isCurrent
                            ? 'text-white font-semibold'
                            : isCompleted
                            ? 'text-cyan-300/80'
                            : 'text-white/35'
                        }`}
                      >
                        {step.num}. {step.shortLabel}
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
              className={`mb-5 p-3.5 rounded-xl text-xs flex items-start gap-2.5 border ${
                externalBannerMessage.type === 'error'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  : externalBannerMessage.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-200'
              }`}
            >
              {externalBannerMessage.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 leading-relaxed">{externalBannerMessage.text}</div>
            </div>
          )}

          {/* General Alert Messages */}
          {errorMsg && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <p className="leading-relaxed">{errorMsg}</p>
                {!supabaseConfig.isConnected && onOpenBackendConfig && (
                  <button
                    type="button"
                    onClick={onOpenBackendConfig}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-[11px] transition-colors cursor-pointer"
                  >
                    <span>Configure Connection</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="mb-5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{infoMsg}</span>
            </div>
          )}

          {/* ================================================================
              STEP 1: ACCOUNT CREATION & EMAIL VERIFICATION
              ================================================================ */}
          {activeStep === 1 && (
            <>
              {verificationPendingEmail ? (
                <div className="space-y-5">
                  <div className="text-center space-y-2">
                    <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-center mx-auto text-[#00f0ff]">
                      <Mail className="w-7 h-7" />
                    </div>
                    <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                      Verify your email address
                    </h1>
                    <p className="text-xs text-white/65 leading-relaxed max-w-md mx-auto">
                      We sent a verification email to{' '}
                      <span className="text-[#00f0ff] font-mono font-semibold break-all">
                        {verificationPendingEmail}
                      </span>
                      . Open the confirmation link in your email or enter the verification code below to unlock Step 2.
                    </p>
                  </div>

                  {resendErrorMsg && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{resendErrorMsg}</span>
                    </div>
                  )}

                  {resendSuccessMsg && (
                    <div
                      role="status"
                      className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs flex items-start gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{resendSuccessMsg}</span>
                    </div>
                  )}

                  {/* Optional 6-digit OTP Verification Code Entry */}
                  <form onSubmit={handleVerifyOtp} className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                    <label
                      htmlFor="onboarding-otp-code"
                      className="block text-xs font-semibold text-white/85"
                    >
                      Have a verification code? Enter it here
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="onboarding-otp-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={otpCode}
                        onChange={(e) => {
                          setOtpCode(e.target.value.replace(/\s+/g, ''));
                          if (resendErrorMsg) setResendErrorMsg(null);
                        }}
                        placeholder="Enter 6-digit code"
                        className="flex-1 px-3.5 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-xs font-mono tracking-widest focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]"
                      />
                      <button
                        type="submit"
                        disabled={isVerifyingOtp || otpCode.trim().length < 6}
                        className="px-4 py-2.5 rounded-xl bg-[#00f0ff] hover:bg-[#00f0ff]/90 disabled:opacity-40 text-black font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        {isVerifyingOtp ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Verifying...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Verify Code</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>

                  {/* Resend & Manual Status Check Actions */}
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => checkVerificationNow(false)}
                      disabled={isCheckingVerification}
                      className="w-full py-2.5 px-5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-50 border border-white/15 text-white font-semibold text-xs transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      {isCheckingVerification ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Checking Verification...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#00f0ff]" />
                          <span>I&apos;ve Verified My Email — Continue</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleResendVerification}
                      disabled={isResending || resendCooldown > 0}
                      className="w-full py-2.5 px-5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-50 border border-white/10 text-cyan-300 font-semibold text-xs transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      {isResending ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Sending Verification Email...</span>
                        </>
                      ) : resendCooldown > 0 ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Resend Available in {resendCooldown}s</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Resend Verification Link / Code</span>
                        </>
                      )}
                    </button>

                    <div className="pt-2 flex items-center justify-between text-xs text-white/55">
                      <button
                        type="button"
                        onClick={() => {
                          clearPendingSignupDraft();
                          setVerificationPendingEmail(null);
                          onVerificationPendingChange?.(null);
                          setResendErrorMsg(null);
                          setResendSuccessMsg(null);
                        }}
                        className="hover:text-white transition-colors cursor-pointer"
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
                          className="text-cyan-300 hover:text-cyan-200 font-medium cursor-pointer"
                        >
                          Back to Log In
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleStep1Submit} className="space-y-4" noValidate>
                  <div className="mb-2">
                    <h1 className="text-2xl font-bold text-white tracking-tight">
                      Create your Xeusar account
                    </h1>
                    <p className="text-xs text-white/60 mt-1 leading-relaxed">
                      Start with your email and a secure password. You&apos;ll verify your email before setting up your academic profile.
                    </p>
                  </div>

                  {/* Email Address */}
                  <div>
                    <label
                      htmlFor="onboarding-email"
                      className="block text-xs font-semibold text-white/85 mb-1.5"
                    >
                      Email Address <span className="text-[#00f0ff]">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                        className="w-full pl-10 pr-3.5 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-xs focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="onboarding-password"
                        className="block text-xs font-semibold text-white/85"
                      >
                        Password <span className="text-[#00f0ff]">*</span>
                      </label>
                      {password && (
                        <span className={`text-[11px] font-mono ${passwordStrength.textClass}`}>
                          {passwordStrength.label}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                        className="w-full pl-10 pr-10 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-xs font-mono focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45 hover:text-white cursor-pointer"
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
                                : 'bg-white/10'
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
                        className="block text-xs font-semibold text-white/85"
                      >
                        Confirm Password <span className="text-[#00f0ff]">*</span>
                      </label>
                      {confirmPassword && (
                        <span
                          className={`text-[11px] font-mono ${
                            password === confirmPassword ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {password === confirmPassword ? 'Passwords match' : 'Does not match'}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                        className="w-full pl-10 pr-10 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-xs font-mono focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45 hover:text-white cursor-pointer"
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
                    className="w-full mt-2 py-3 px-5 rounded-xl bg-[#00f0ff] hover:bg-[#00f0ff]/90 disabled:opacity-50 text-black font-bold text-xs transition-all cursor-pointer shadow-[0_0_24px_rgba(0,240,255,0.28)] flex items-center justify-center gap-2"
                  >
                    {isSubmittingStep1 ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating Account...</span>
                      </>
                    ) : (
                      <>
                        <span>Create Account &amp; Verify Email</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  {onSwitchToLogin && (
                    <div className="pt-4 border-t border-white/10 text-center">
                      <p className="text-xs text-white/60">
                        Already have an account?{' '}
                        <button
                          type="button"
                          onClick={onSwitchToLogin}
                          className="text-cyan-300 hover:text-cyan-200 font-semibold cursor-pointer underline underline-offset-4"
                        >
                          Log In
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
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">
                  Set up your profile
                </h1>
                <p className="text-xs text-white/60 mt-1 leading-relaxed">
                  Add a profile photo, choose your display name, and claim a unique <span className="text-cyan-300 font-mono">@handle</span> for peers to recognize your contributions.
                </p>
              </div>

              {/* Circular Avatar Upload + Presets */}
              <div className="p-4 rounded-2xl bg-[#12151e] border border-white/10 flex flex-col sm:flex-row items-center gap-4">
                <div className="relative shrink-0">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName || 'Profile Avatar'}
                      referrerPolicy="no-referrer"
                      className="w-24 h-24 rounded-full object-cover border-2 border-[#00f0ff]/70 bg-black shadow-lg"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-cyan-500/20 to-blue-500/15 border-2 border-white/20 flex items-center justify-center text-[#00f0ff] font-bold text-2xl">
                      {(displayName || user?.email || 'S').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAvatar}
                    title="Upload Profile Picture"
                    className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#00f0ff] text-black flex items-center justify-center shadow-lg hover:scale-105 transition-transform cursor-pointer border-2 border-[#0c0e14]"
                  >
                    {isUploadingAvatar ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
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
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#00f0ff]" />
                      <span>{isUploadingAvatar ? 'Uploading...' : 'Upload Photo'}</span>
                    </button>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl('')}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-xs text-rose-300 transition-colors cursor-pointer"
                      >
                        Use Default
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-white/45">
                    PNG, JPG, WEBP, or GIF up to 2 MB · Or pick a preset:
                  </p>
                  <div className="flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
                    {AVATAR_PRESETS.map((preset) => {
                      const isSelected = avatarUrl === preset.url;
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => setAvatarUrl(preset.url)}
                          title={preset.name}
                          className={`w-8 h-8 rounded-full overflow-hidden border transition-all cursor-pointer ${
                            isSelected
                              ? 'border-[#00f0ff] ring-2 ring-[#00f0ff]/40 scale-105'
                              : 'border-white/15 opacity-70 hover:opacity-100'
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
                  className="block text-xs font-semibold text-white/85 mb-1.5"
                >
                  Display Name <span className="text-[#00f0ff]">*</span>
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                    className="w-full pl-10 pr-3.5 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-xs focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]"
                  />
                </div>
              </div>

              {/* User Handle (@handle) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="onboarding-handle"
                    className="block text-xs font-semibold text-white/85 shrink-0"
                  >
                    User Handle <span className="text-[#00f0ff]">*</span>
                  </label>
                  {checkingHandle && (
                    <span className="text-[11px] font-mono text-white/50 flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Checking availability...</span>
                    </span>
                  )}
                  {!checkingHandle && handleHint && (
                    <span
                      className={`text-[11px] font-mono truncate ${
                        handleAvailable ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {handleHint}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <AtSign className="w-4 h-4 text-[#00f0ff]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                    className="w-full pl-10 pr-3.5 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-xs font-mono focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]"
                  />
                </div>
                <p className="text-[11px] text-white/45 mt-1">
                  3–30 characters · lowercase letters, numbers, and underscores (_) only.
                </p>
              </div>

              {/* Bio / Description */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="onboarding-bio"
                    className="text-xs font-semibold text-white/85 flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#00f0ff]" />
                    <span>Bio / Academic Intro</span>
                    <span className="text-[11px] text-white/40 font-normal">(Optional)</span>
                  </label>
                  <span className="text-[11px] font-mono text-white/40 tabular-nums">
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
                  className="w-full px-3.5 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-xs focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff] resize-none"
                />
              </div>

              {/* Step 2 Navigation Controls */}
              <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled
                  title="Email verification is already complete"
                  className="px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/10 text-white/30 text-xs font-semibold inline-flex items-center gap-1.5 cursor-not-allowed"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  disabled={!isStep2Valid}
                  onClick={handleStep2Next}
                  className="px-6 py-2.5 rounded-xl bg-[#00f0ff] hover:bg-[#00f0ff]/90 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold text-xs transition-all cursor-pointer shadow-[0_0_20px_rgba(0,240,255,0.28)] inline-flex items-center gap-2"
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
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">
                  Select your degree level
                </h1>
                <p className="text-xs text-white/60 mt-1 leading-relaxed">
                  Choose the academic tier that matches your current enrollment so we can tailor your StudyVault workspace.
                </p>
              </div>

              <div className="space-y-2.5">
                {DEGREE_TIER_OPTIONS.map((tier) => {
                  const Icon = tier.icon;
                  const isSelected = selectedTierKey === tier.key;
                  return (
                    <button
                      key={tier.key}
                      type="button"
                      onClick={() => handleSelectTier(tier.key)}
                      className={`w-full p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3.5 ${
                        isSelected
                          ? 'bg-[#00f0ff]/10 border-[#00f0ff] shadow-[0_0_24px_rgba(0,240,255,0.16)]'
                          : 'bg-[#12151e] border-white/15 hover:border-white/30 hover:bg-[#161a26]'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                          isSelected
                            ? 'bg-[#00f0ff] text-black border-[#00f0ff]'
                            : 'bg-white/[0.04] text-cyan-300 border-white/10'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white">
                            {tier.title}
                          </span>
                          <div
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-[#00f0ff] border-[#00f0ff] text-black'
                                : 'border-white/25'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3" />}
                          </div>
                        </div>
                        <p className="text-xs text-white/55 mt-0.5 leading-snug">
                          {tier.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Step 3 Navigation Controls */}
              <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setActiveStep(2);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/15 text-white/85 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  disabled={!selectedTierKey}
                  onClick={handleStep3Next}
                  className="px-6 py-2.5 rounded-xl bg-[#00f0ff] hover:bg-[#00f0ff]/90 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold text-xs transition-all cursor-pointer shadow-[0_0_20px_rgba(0,240,255,0.28)] inline-flex items-center gap-2"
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
                <h1 className="text-2xl font-bold text-white tracking-tight">
                  {isSchoolOrCollegeTier
                    ? 'School & track details'
                    : 'University & program details'}
                </h1>
                <p className="text-xs text-white/60 mt-1 leading-relaxed">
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
                      className="block text-xs font-semibold text-white/85 mb-1.5"
                    >
                      {selectedTierKey === 'high_school'
                        ? 'School / High School Name'
                        : 'College / Institution Name'}{' '}
                      <span className="text-[#00f0ff]">*</span>
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                        className="w-full pl-10 pr-3.5 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-xs focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]"
                      />
                    </div>
                  </div>

                  {/* Track / Stream */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="onboarding-track-select"
                        className="block text-xs font-semibold text-white/85"
                      >
                        Track / Stream <span className="text-[#00f0ff]">*</span>
                      </label>
                      {isCustomTrackMode && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsCustomTrackMode(false);
                            setMajorOrProgram('');
                          }}
                          className="text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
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
                        className="w-full px-3.5 py-2.5 bg-[#12151e] border border-white/15 rounded-xl text-white text-xs focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff] cursor-pointer"
                      >
                        <option value="">Select your academic track or stream...</option>
                        {SCHOOL_COLLEGE_TRACKS.map((track) => (
                          <option key={track} value={track}>
                            {track}
                          </option>
                        ))}
                        <option value="__custom__">Custom / Other Stream...</option>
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
                        className="w-full px-3.5 py-2.5 bg-white/[0.04] border border-[#00f0ff]/60 rounded-xl text-white placeholder-white/30 text-xs focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]"
                      />
                    )}
                  </div>

                  {/* Current Grade / Year */}
                  <div>
                    <label
                      htmlFor="onboarding-grade-select"
                      className="block text-xs font-semibold text-white/85 mb-1.5"
                    >
                      Current Grade / Year <span className="text-[#00f0ff]">*</span>
                    </label>
                    <select
                      id="onboarding-grade-select"
                      value={academicTerm}
                      onChange={(e) => {
                        setAcademicTerm(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      className="w-full px-3.5 py-2.5 bg-[#12151e] border border-white/15 rounded-xl text-white text-xs focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff] cursor-pointer"
                    >
                      <option value="">Select current grade or year...</option>
                      {termOptions.map((grade) => (
                        <option key={grade} value={grade}>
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
                    <label className="block text-xs font-semibold text-white/85 mb-1.5">
                      University / Institution <span className="text-[#00f0ff]">*</span>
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
                      <label className="block text-xs font-semibold text-white/85">
                        Degree Program / Major <span className="text-[#00f0ff]">*</span>
                      </label>
                      {isCustomProgramMode && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsCustomProgramMode(false);
                            setMajorOrProgram('');
                          }}
                          className="text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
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
                          className="w-full px-3.5 py-2.5 bg-white/[0.04] hover:bg-white/[0.07] border border-white/15 focus:border-[#00f0ff] rounded-xl text-left text-xs transition-all flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <GraduationCap className="w-4 h-4 text-[#00f0ff] shrink-0" />
                            <span
                              className={`truncate ${
                                majorOrProgram ? 'text-white font-medium' : 'text-white/40'
                              }`}
                            >
                              {majorOrProgram || 'Select degree program or major...'}
                            </span>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-white/40 shrink-0 transition-transform ${
                              isProgramDropdownOpen ? 'rotate-180 text-[#00f0ff]' : ''
                            }`}
                          />
                        </button>

                        {isProgramDropdownOpen && (
                          <div className="absolute z-40 mt-2 w-full bg-[#12151e] border border-white/15 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.95)] overflow-hidden">
                            <div className="p-2.5 border-b border-white/10">
                              <div className="relative">
                                <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  type="text"
                                  autoFocus
                                  value={programSearchQuery}
                                  onChange={(e) => setProgramSearchQuery(e.target.value)}
                                  placeholder="Search degree programs (e.g. BS Artificial Intelligence)..."
                                  className="w-full pl-8 pr-3 py-2 bg-white/[0.05] border border-white/10 rounded-xl text-white placeholder-white/35 text-xs focus:outline-none focus:border-[#00f0ff]"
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
                                    className={`w-full px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                      selected
                                        ? 'bg-[#00f0ff]/15 text-cyan-200 font-semibold'
                                        : 'text-white/80 hover:bg-white/[0.06] hover:text-white'
                                    }`}
                                  >
                                    <span className="truncate">{progName}</span>
                                    {selected && (
                                      <Check className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" />
                                    )}
                                  </button>
                                );
                              })}

                              {filteredProgramOptions.length === 0 && (
                                <p className="px-3 py-3 text-xs text-white/45 text-center">
                                  No matching degree program found.
                                </p>
                              )}
                            </div>

                            <div className="p-2 border-t border-white/10 bg-black/30">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsCustomProgramMode(true);
                                  setIsProgramDropdownOpen(false);
                                  setMajorOrProgram(programSearchQuery.trim());
                                  setProgramSearchQuery('');
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-semibold text-cyan-300 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" />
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
                        className="w-full px-3.5 py-2.5 bg-white/[0.04] border border-[#00f0ff]/60 rounded-xl text-white placeholder-white/30 text-xs focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]"
                      />
                    )}
                  </div>

                  {/* Current Semester or Academic Year */}
                  <div>
                    <label
                      htmlFor="onboarding-semester-select"
                      className="block text-xs font-semibold text-white/85 mb-1.5"
                    >
                      {selectedTierKey === 'phd'
                        ? 'Current Academic Year / Semester'
                        : 'Current Semester'}{' '}
                      <span className="text-[#00f0ff]">*</span>
                    </label>
                    <select
                      id="onboarding-semester-select"
                      value={academicTerm}
                      onChange={(e) => {
                        setAcademicTerm(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      className="w-full px-3.5 py-2.5 bg-[#12151e] border border-white/15 rounded-xl text-white text-xs focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff] cursor-pointer"
                    >
                      <option value="">
                        {selectedTierKey === 'phd'
                          ? 'Select current year or semester...'
                          : 'Select your current semester...'}
                      </option>
                      {termOptions.map((term) => (
                        <option key={term} value={term}>
                          {term}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Step 4 Navigation & Final Completion Controls */}
              <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={isSavingFinal}
                  onClick={() => {
                    setErrorMsg(null);
                    setActiveStep(3);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 disabled:opacity-40 border border-white/15 text-white/85 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <button
                  type="submit"
                  disabled={!isStep4Valid || isSavingFinal}
                  className="px-6 py-2.5 rounded-xl bg-[#00f0ff] hover:bg-[#00f0ff]/90 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold text-xs transition-all cursor-pointer shadow-[0_0_24px_rgba(0,240,255,0.3)] inline-flex items-center gap-2"
                >
                  {isSavingFinal ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Completing Setup...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Complete Setup &amp; Confirm</span>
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
