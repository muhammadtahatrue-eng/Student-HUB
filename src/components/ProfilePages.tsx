import React, { useState, useEffect, useRef } from 'react';
import {
  User as UserIcon,
  GraduationCap,
  Settings,
  Sliders,
  LogOut,
  Camera,
  Upload,
  Check,
  CheckCircle2,
  AlertCircle,
  Loader2,
  AtSign,
  Mail,
  FileText,
  BookOpen,
  Layers,
  Compass,
  Award,
  Plus,
  ShieldCheck,
  KeyRound,
  Lock,
  Unlock,
  RotateCcw,
  Palette,
  Sparkles,
  Bell,
  Globe,
  Eye,
  EyeOff,
  ArrowLeft,
  X,
  Search,
  SlidersHorizontal,
  ChevronDown
} from 'lucide-react';
import {
  StudentUser,
  SupabaseConfig,
  EducationLevel,
  UndergraduateStage,
  AcademicSemester,
  UserSettingsData,
  UserPreferencesData
} from '../types/index.ts';
import { getSupabaseInstance } from '../lib/supabaseClient.ts';
import { RaysOrigin } from './LightRays.tsx';
import { HecUniversitySelect } from './university/HecUniversitySelect.tsx';
import { registerStudentToUniversity } from '../lib/universityStore.ts';
import {
  DEFAULT_USER_SETTINGS,
  DEFAULT_USER_PREFERENCES,
  validateDisplayName,
  validateUsernameFormat,
  validatePasswordStrength,
  checkUsernameAvailability,
  saveUserProfileToSupabase,
  uploadProfileAvatar,
  saveSetupDraft,
  loadSetupDraft,
  loadPendingSignupDraft
} from '../lib/profileService.ts';
import { OnboardingWalkthrough } from './OnboardingWalkthrough.tsx';
import { useScreenLayout } from '../lib/useScreenLayout.ts';

export type ProfileManagementSection =
  | 'profile'
  | 'academic'
  | 'settings'
  | 'preferences';

interface ProfilePagesProps {
  pageMode: 'setup' | 'management';
  user: StudentUser;
  supabaseConfig: SupabaseConfig;
  initialSection?: ProfileManagementSection;
  onUserUpdated: (updatedUser: StudentUser) => void;
  onSetupCompleted: (updatedUser: StudentUser) => void;
  onSignOut: () => void;
  onBackToDashboard: () => void;
  // Atmospheric Background Flare appearance controls
  isFlareLocked: boolean;
  onToggleFlareLock: (locked: boolean) => void;
  rayColor: string;
  onChangeRayColor: (color: string) => void;
  rayOrigin: RaysOrigin;
  onChangeRayOrigin: (origin: RaysOrigin) => void;
  rayBrightness: number;
  onChangeRayBrightness: (brightness: number) => void;
  onResetFlare: () => void;
}

const FLARE_PRESET_COLORS: { name: string; hex: string; isRgb?: boolean }[] = [
  { name: 'Default', hex: '#9ca3af' },
  { name: 'Pure Platinum', hex: '#ffffff' },
  { name: 'Solar Amber', hex: '#f59e0b' },
  { name: 'Aurora Emerald', hex: '#10b981' },
  { name: 'RGB Spectrum', hex: 'rgb', isRgb: true }
];

const FLARE_COLOR_GRID_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Cyan', hex: '#38e1f2' },
  { name: 'Electric Aqua', hex: '#00ffff' },
  { name: 'Sky Blue', hex: '#38bdf8' },
  { name: 'Cobalt', hex: '#3b82f6' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Ultraviolet', hex: '#a78bfa' },
  { name: 'Violet', hex: '#8b5cf6' },
  { name: 'Fuchsia', hex: '#d946ef' },
  { name: 'Neon Magenta', hex: '#ff007f' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Crimson', hex: '#ef4444' },
  { name: 'Sunset Orange', hex: '#fb923c' },
  { name: 'Gold', hex: '#facc15' },
  { name: 'Lime', hex: '#84cc16' },
  { name: 'Mint', hex: '#34d399' },
  { name: 'Teal', hex: '#14b8a6' },
  { name: 'Cool Silver', hex: '#cbd5e1' },
  { name: 'Warm Ivory', hex: '#fef3c7' }
];

const FLARE_ORIGIN_OPTIONS: { label: string; value: RaysOrigin }[] = [
  { label: 'Top Center (Default)', value: 'top-center' },
  { label: 'Top Left', value: 'top-left' },
  { label: 'Top Right', value: 'top-right' },
  { label: 'Bottom Center', value: 'bottom-center' },
  { label: 'Bottom Left', value: 'bottom-left' },
  { label: 'Bottom Right', value: 'bottom-right' }
];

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
    name: 'Retro Hero',
    url: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=RetroHero&backgroundColor=1f2937'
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
    name: 'Neon Fox',
    url: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=NeonFox&backgroundColor=090d16'
  },
  {
    name: 'Quantum Bot',
    url: 'https://api.dicebear.com/7.x/bottts/svg?seed=QuantumBot&backgroundColor=131127'
  }
];

const ALL_MAJOR_FIELDS = [
  'Computer Science',
  'Software Engineering',
  'Artificial Intelligence & Data Science',
  'Cybersecurity & Network Systems',
  'Information Technology',
  'Electrical & Electronics Engineering',
  'Mechanical Engineering',
  'Civil & Environmental Engineering',
  'Biomedical Engineering',
  'Chemical Engineering',
  'Aerospace & Aeronautical Engineering',
  'Robotics & Automation',
  'Pure & Applied Mathematics',
  'Physics & Quantum Sciences',
  'Chemistry & Biochemistry',
  'Molecular Biology & Genetics',
  'Neuroscience & Cognitive Science',
  'Medicine & Health Sciences',
  'Nursing & Healthcare Practice',
  'Pharmacy & Pharmacology',
  'Business Administration (BBA/MBA)',
  'Economics & Econometrics',
  'Finance & Investment Banking',
  'Accounting & Auditing',
  'Marketing & Strategic Brand Management',
  'Psychology & Behavioral Sciences',
  'Political Science & International Relations',
  'Law & Legal Studies',
  'Sociology & Social Anthropology',
  'Philosophy & Ethics',
  'History & Cultural Studies',
  'Literature & Linguistics',
  'Architecture & Urban Planning',
  'Graphic Design & UI/UX Design',
  'Digital Media & Communications',
  'Environmental Science & Ecology'
];

const UNDERGRAD_BACHELORS_YEARS = [
  'Freshman (1st Year)',
  'Sophomore (2nd Year)',
  'Junior (3rd Year)',
  'Senior (4th Year)'
];

const MASTERS_YEARS = ['Year 1', 'Year 2'];
const PHD_YEARS = ['Year 1', 'Year 2', 'Year 3', 'Year 4+'];

interface FieldWrappingSelectorProps {
  label: string;
  fieldValue: string;
  onSelectField: (field: string) => void;
  placeholder?: string;
  levelBadge?: string;
}

const FieldWrappingSelector: React.FC<FieldWrappingSelectorProps> = ({
  label,
  fieldValue,
  onSelectField,
  placeholder = 'Enter or select field of study (Optional)',
  levelBadge
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isCustomMode, setIsCustomMode] = useState(
    Boolean(fieldValue && !ALL_MAJOR_FIELDS.includes(fieldValue))
  );
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [fieldQuery, setFieldQuery] = useState('');

  const isPredefined = ALL_MAJOR_FIELDS.includes(fieldValue);

  const filteredFields = ALL_MAJOR_FIELDS.filter((f) =>
    f.toLowerCase().includes(fieldQuery.trim().toLowerCase())
  );

  useEffect(() => {
    if (!isFilterOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsFilterOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFilterOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isFilterOpen]);

  const handleSelectPredefined = (field: string) => {
    setIsCustomMode(false);
    onSelectField(field);
    setIsFilterOpen(false);
    setFieldQuery('');
  };

  const handleSelectCustom = () => {
    setIsCustomMode(true);
    setIsFilterOpen(false);
    setFieldQuery('');
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  return (
    <div className="space-y-2.5 min-w-0 w-full" ref={containerRef}>
      <div className="flex items-center justify-between gap-2 flex-wrap min-w-0">
        <label className="text-[14px] font-medium text-[#EEF3FA] flex items-center gap-2 flex-wrap min-w-0">
          <span>{label}</span>
          <span className="text-[13px] text-[#8C9BB3] font-normal">(Optional)</span>
          {levelBadge && (
            <span className="text-[13px] px-2 py-0.5 rounded-[8px] bg-[#162033] border border-white/[0.08] text-[#8C9BB3]">
              {levelBadge}
            </span>
          )}
        </label>
        {fieldValue && (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[13px] text-[#8C9BB3] truncate max-w-[200px]">
              {isPredefined ? 'Selected' : 'Custom'}: {fieldValue}
            </span>
            <button
              type="button"
              onClick={() => onSelectField('')}
              className="text-[13px] text-[#EEF3FA] hover:text-[#38E1F2] underline cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Compact Row: Input + Filter Major Fields Button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <input
          ref={inputRef}
          type="text"
          value={fieldValue}
          onChange={(e) => {
            onSelectField(e.target.value);
            if (e.target.value && !ALL_MAJOR_FIELDS.includes(e.target.value)) {
              setIsCustomMode(true);
            }
          }}
          placeholder={isCustomMode ? 'Type custom field or major (Optional)...' : placeholder}
          className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-[10px] text-[15px] bg-[#162033] border border-white/[0.08] text-[#EEF3FA] placeholder-[#8C9BB3] focus:outline-none focus:border-[#38E1F2]"
        />

        <button
          type="button"
          onClick={() => setIsFilterOpen((prev) => !prev)}
          aria-expanded={isFilterOpen}
          className={`min-h-[44px] px-4 rounded-[10px] border text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 ${
            isFilterOpen || isPredefined
              ? 'bg-[#162033] border-white/[0.16] text-[#EEF3FA]'
              : 'bg-transparent hover:bg-[#162033] border-white/[0.16] text-[#EEF3FA]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4 text-[#8C9BB3] shrink-0" />
          <span>Browse fields</span>
          <span className="num text-[13px] text-[#8C9BB3]">({ALL_MAJOR_FIELDS.length})</span>
          <ChevronDown
            className={`w-4 h-4 text-[#8C9BB3] transition-transform duration-150 ${
              isFilterOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {/* Collapsible Filter Panel for All Major Fields */}
      {isFilterOpen && (
        <div className="p-3.5 rounded-[14px] bg-[#101826] border border-white/[0.08] space-y-3">
          <div className="flex items-center gap-2">
            <label className="flex-1 min-w-0 flex items-center gap-2 h-10 px-3 rounded-[10px] bg-[#162033] border border-white/[0.08] focus-within:border-[#38E1F2] text-[#8C9BB3]">
              <Search className="w-4 h-4 shrink-0" />
              <input
                type="search"
                value={fieldQuery}
                onChange={(e) => setFieldQuery(e.target.value)}
                placeholder="Filter major fields..."
                aria-label="Filter major fields"
                className="flex-1 min-w-0 bg-transparent border-0 text-[14px] text-[#EEF3FA] placeholder:text-[#8C9BB3] focus:outline-none"
              />
              {fieldQuery && (
                <button
                  type="button"
                  onClick={() => setFieldQuery('')}
                  aria-label="Clear field filter"
                  className="w-6 h-6 flex items-center justify-center text-[#8C9BB3] hover:text-[#EEF3FA] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </label>

            <button
              type="button"
              onClick={handleSelectCustom}
              className="h-10 px-3 rounded-[8px] border border-white/[0.12] bg-[#162033] hover:border-white/[0.2] text-[13px] font-medium text-[#EEF3FA] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Other field</span>
            </button>
          </div>

          <div
            className="flex flex-wrap gap-2 max-h-[210px] overflow-y-auto pr-1"
            role="group"
            aria-label={label}
          >
            {filteredFields.length > 0 ? (
              filteredFields.map((field) => {
                const isSelected = !isCustomMode && fieldValue === field;
                return (
                  <button
                    key={field}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectPredefined(field)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-[8px] border text-[14px] font-medium transition-colors cursor-pointer text-left ${
                      isSelected
                        ? 'bg-[#EEF3FA] text-[#0A1019] border-[#EEF3FA]'
                        : 'bg-[#162033] text-[#8C9BB3] border-white/[0.08] hover:text-[#EEF3FA] hover:border-white/[0.16]'
                    }`}
                  >
                    {field}
                  </button>
                );
              })
            ) : (
              <p className="text-[13px] text-[#8C9BB3] py-2">
                No major fields match "{fieldQuery}". Use Other field to enter a custom field.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const ProfilePages: React.FC<ProfilePagesProps> = ({
  pageMode,
  user,
  supabaseConfig,
  initialSection = 'profile',
  onUserUpdated,
  onSetupCompleted,
  onSignOut,
  onBackToDashboard,
  isFlareLocked,
  onToggleFlareLock,
  rayColor,
  onChangeRayColor,
  rayOrigin,
  onChangeRayOrigin,
  rayBrightness,
  onChangeRayBrightness,
  onResetFlare
}) => {
  const { isMobile, isDesktop } = useScreenLayout();
  const [activeSection, setActiveSection] = useState<ProfileManagementSection>(initialSection);
  const [isColorGridOpen, setIsColorGridOpen] = useState(false);

  // Basic Profile State
  const initialDraft = pageMode === 'setup' ? loadSetupDraft(user.id) : null;
  const initialPending = loadPendingSignupDraft(user.email);
  const [displayName, setDisplayName] = useState(
    () =>
      initialDraft?.displayName?.trim() ||
      initialPending?.displayName?.trim() ||
      user.name?.trim() ||
      ''
  );
  const [username, setUsername] = useState(
    () =>
      initialDraft?.username?.trim() ||
      initialPending?.username?.trim() ||
      user.username?.trim() ||
      ''
  );
  const [bio, setBio] = useState(user.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || '');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Academic Information State (ALL Optional)
  const [educationLevel, setEducationLevel] = useState<EducationLevel | ''>(
    user.academicProfile?.educationLevel || user.educationLevel || ''
  );
  const [undergraduateStage, setUndergraduateStage] = useState<UndergraduateStage>(
    user.academicProfile?.undergraduateStage || user.undergraduateStage || 'college'
  );
  const [majorOrField, setMajorOrField] = useState(
    user.academicProfile?.majorOrField || user.majorOrField || ''
  );
  const [institution, setInstitution] = useState(
    user.academicProfile?.institution || user.university || ''
  );
  const [academicYear, setAcademicYear] = useState(
    user.academicProfile?.academicYear || user.academicYear || ''
  );
  const [semester, setSemester] = useState<AcademicSemester | ''>(
    user.academicProfile?.semester || user.semester || ''
  );

  // Settings State
  const [settings, setSettings] = useState<UserSettingsData>(() => ({
    ...DEFAULT_USER_SETTINGS,
    ...(user.settings || {}),
    flareLocked: isFlareLocked,
    rayColor,
    rayOrigin,
    rayBrightness
  }));

  // Password Update State
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Preferences State
  const [preferences, setPreferences] = useState<UserPreferencesData>(() => ({
    ...DEFAULT_USER_PREFERENCES,
    ...(user.preferences || {})
  }));
  const [customSubjectInput, setCustomSubjectInput] = useState('');

  // Username availability feedback
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [usernameHint, setUsernameHint] = useState<string | null>(null);

  // Submission & Feedback State
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const draft = pageMode === 'setup' ? loadSetupDraft(user.id) : null;
    const pending = loadPendingSignupDraft(user.email);
    const nextDisplayName =
      draft?.displayName?.trim() ||
      pending?.displayName?.trim() ||
      user.name?.trim() ||
      '';
    const nextUsername =
      draft?.username?.trim() ||
      pending?.username?.trim() ||
      user.username?.trim() ||
      '';

    setDisplayName((prev) => prev.trim() || nextDisplayName);
    setUsername((prev) => prev.trim() || nextUsername);
    setBio((prev) => prev || draft?.bio || user.bio || '');
    setAvatarUrl((prev) => prev || draft?.avatarUrl || user.avatarUrl || '');
    setEducationLevel(
      (draft?.educationLevel as EducationLevel | '') ||
        user.academicProfile?.educationLevel ||
        user.educationLevel ||
        ''
    );
    setUndergraduateStage(
      draft?.undergraduateStage ||
        user.academicProfile?.undergraduateStage ||
        user.undergraduateStage ||
        'college'
    );
    setMajorOrField(
      draft?.majorOrField || user.academicProfile?.majorOrField || user.majorOrField || ''
    );
    setInstitution(
      draft?.institution || user.academicProfile?.institution || user.university || ''
    );
    setAcademicYear(
      draft?.academicYear || user.academicProfile?.academicYear || user.academicYear || ''
    );
    setSemester(
      (draft?.semester as AcademicSemester | '') ||
        user.academicProfile?.semester ||
        user.semester ||
        ''
    );
  }, [user.id, user.name, user.username, user.email, pageMode]);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (pageMode !== 'setup' || !user.id) return;
    saveSetupDraft(user.id, {
      displayName,
      username,
      bio,
      avatarUrl,
      educationLevel,
      undergraduateStage,
      majorOrField,
      institution,
      academicYear,
      semester,
      settings,
      preferences
    });
  }, [
    pageMode,
    user.id,
    displayName,
    username,
    bio,
    avatarUrl,
    educationLevel,
    undergraduateStage,
    majorOrField,
    institution,
    academicYear,
    semester,
    settings,
    preferences
  ]);

  useEffect(() => {
    const trimmed = username.trim().toLowerCase();
    if (!trimmed) {
      setUsernameAvailable(false);
      setUsernameHint('Username is required.');
      return;
    }

    const formatCheck = validateUsernameFormat(trimmed);
    if (!formatCheck.valid) {
      setUsernameAvailable(false);
      setUsernameHint(formatCheck.error || 'Invalid username format.');
      return;
    }

    if (user.username && trimmed === user.username.trim().toLowerCase()) {
      setUsernameAvailable(true);
      setUsernameHint('Your current username');
      return;
    }

    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setUsernameAvailable(true);
      setUsernameHint('Username format is valid.');
      return;
    }

    let cancelled = false;
    setCheckingUsername(true);
    const timer = setTimeout(async () => {
      const res = await checkUsernameAvailability(supabase, trimmed, user.id);
      if (cancelled) return;
      setCheckingUsername(false);
      setUsernameAvailable(res.available);
      setUsernameHint(
        res.available ? `@${trimmed} is available` : res.error || `@${trimmed} is already taken`
      );
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, user.id, user.username, supabaseConfig]);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setErrorMsg('Supabase client is not available for file upload.');
      return;
    }

    setIsUploadingAvatar(true);
    const res = await uploadProfileAvatar(supabase, user.id, file);
    setIsUploadingAvatar(false);

    if (res.error) {
      setErrorMsg(res.error);
    } else if (res.url) {
      setAvatarUrl(res.url);
      setSuccessMsg('Profile picture updated. Click Save changes to persist.');
    }
  };

  const handleSelectEducationLevel = (level: EducationLevel) => {
    if (educationLevel === level) return;
    setEducationLevel(level);
    if (level === 'undergraduate') {
      setUndergraduateStage('college');
      if (!academicYear) setAcademicYear('Freshman (1st Year)');
    } else if (level === 'bachelors') {
      if (!UNDERGRAD_BACHELORS_YEARS.includes(academicYear)) {
        setAcademicYear('Freshman (1st Year)');
      }
    } else if (level === 'masters') {
      if (!MASTERS_YEARS.includes(academicYear)) {
        setAcademicYear('Year 1');
      }
    } else if (level === 'phd') {
      if (!PHD_YEARS.includes(academicYear)) {
        setAcademicYear('Year 1');
      }
    }
  };

  const handleToggleSubject = (subj: string) => {
    setPreferences((prev) => {
      const exists = prev.preferredSubjects.includes(subj);
      return {
        ...prev,
        preferredSubjects: exists
          ? prev.preferredSubjects.filter((s) => s !== subj)
          : [...prev.preferredSubjects, subj]
      };
    });
  };

  const handleAddCustomSubject = () => {
    const trimmed = customSubjectInput.trim();
    if (!trimmed) return;
    if (!preferences.preferredSubjects.includes(trimmed)) {
      setPreferences((prev) => ({
        ...prev,
        preferredSubjects: [...prev.preferredSubjects, trimmed]
      }));
    }
    setCustomSubjectInput('');
  };

  const handleSaveProfile = async (markSetupCompleted: boolean) => {
    if (isSaving) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const pending = loadPendingSignupDraft(user.email);
    const effectiveDisplayName =
      displayName.trim() || pending?.displayName?.trim() || user.name?.trim() || '';
    const effectiveUsername =
      username.trim().toLowerCase() ||
      pending?.username?.trim().toLowerCase() ||
      user.username?.trim().toLowerCase() ||
      '';

    if (effectiveDisplayName && effectiveDisplayName !== displayName) {
      setDisplayName(effectiveDisplayName);
    }
    if (effectiveUsername && effectiveUsername !== username) {
      setUsername(effectiveUsername);
    }

    const nameCheck = validateDisplayName(effectiveDisplayName);
    if (!nameCheck.valid) {
      setErrorMsg(nameCheck.error || 'Display name is required.');
      return;
    }

    const cleanUsername = effectiveUsername;
    const userCheck = validateUsernameFormat(cleanUsername);
    if (!userCheck.valid) {
      setErrorMsg(userCheck.error || 'Valid username is required.');
      return;
    }

    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setErrorMsg('Supabase connection is required to save your profile.');
      return;
    }

    setIsSaving(true);

    try {
      const {
        data: { user: authUser }
      } = await supabase.auth.getUser();

      if (!authUser) {
        setErrorMsg('Your authenticated session has expired. Please log in again.');
        setIsSaving(false);
        return;
      }

      const finalSettings: UserSettingsData = {
        ...settings,
        flareLocked: isFlareLocked,
        rayColor,
        rayOrigin,
        rayBrightness
      };

      const result = await saveUserProfileToSupabase(supabase, authUser, {
        displayName: effectiveDisplayName,
        username: cleanUsername,
        bio,
        avatarUrl,
        setupCompleted: markSetupCompleted ? true : Boolean(user.setupCompleted),
        educationLevel,
        undergraduateStage,
        majorOrField,
        institution,
        academicYear,
        semester,
        settings: finalSettings,
        preferences
      });

      if (!result.success || !result.user) {
        setErrorMsg(result.error || 'Could not save profile changes.');
        setIsSaving(false);
        return;
      }

      if (institution.trim()) {
        registerStudentToUniversity(user.id, institution.trim());
      }

      try {
        localStorage.setItem(
          'xeusar_pref_public_badge',
          JSON.stringify(finalSettings.publicBadgeEnabled)
        );
        localStorage.setItem(
          'xeusar_pref_uni_badge',
          JSON.stringify(finalSettings.showUniOnNotes)
        );
      } catch {}

      setIsSaving(false);
      onUserUpdated(result.user);

      if (pageMode === 'setup' && markSetupCompleted) {
        onSetupCompleted(result.user);
      } else {
        setSuccessMsg('Profile, academic information and preferences saved to your account.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'An unexpected error occurred while saving your profile.');
      setIsSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUpdatingPassword) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const passCheck = validatePasswordStrength(newPassword);
    if (!passCheck.valid) {
      setErrorMsg(passCheck.error || 'New password must be at least 8 characters.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setErrorMsg('Supabase connection is not available.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setErrorMsg(error.message);
      } else {
        setNewPassword('');
        setConfirmNewPassword('');
        setSuccessMsg('Your account password has been updated.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update password.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // Shared classes for single-column form inputs
  const inputClass =
    'w-full min-h-[44px] px-3.5 py-2.5 bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA] placeholder-[#8C9BB3] text-[15px] focus:outline-none focus:border-[#38E1F2]';
  const selectClass =
    'w-full min-h-[44px] px-3.5 py-2.5 bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA] text-[15px] focus:outline-none focus:border-[#38E1F2] cursor-pointer';

  const renderBasicProfileSection = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <UserIcon className="w-4 h-4 text-[#8C9BB3]" />
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#EEF3FA]">
            My Profile
          </h2>
        </div>
        <span className="text-[13px] text-[#8C9BB3]">
          Display name and username required
        </span>
      </div>

      {/* Avatar Upload & Presets (Preserving avatar glow/ring styling) */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 pb-5 border-b border-white/[0.08]">
        <div className="relative group shrink-0">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName || 'Profile Avatar'}
              className="w-20 h-20 rounded-2xl object-cover border-2 border-cyan-400/60 shadow-[0_0_18px_rgba(0,240,255,0.28)] bg-black"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-cyan-500/20 to-blue-500/20 border-2 border-cyan-400/50 shadow-[0_0_18px_rgba(0,240,255,0.2)] flex items-center justify-center text-cyan-300 font-bold text-2xl">
              {(displayName || user.email || 'S').charAt(0).toUpperCase()}
            </div>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploadingAvatar}
            className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#38E1F2] text-[#04222A] flex items-center justify-center shadow-md hover:brightness-105 transition-all cursor-pointer"
            title="Upload profile picture"
            aria-label="Upload profile picture"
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
            accept="image/*"
            onChange={handleAvatarFileChange}
            className="hidden"
          />
        </div>

        <div className="flex-1 space-y-3 w-full">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingAvatar}
              className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#162033] hover:border-white/[0.16] border border-white/[0.08] text-[14px] font-medium text-[#EEF3FA] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#8C9BB3]" />
              <span>{isUploadingAvatar ? 'Uploading...' : 'Upload picture'}</span>
            </button>
            {avatarUrl && (
              <button
                type="button"
                onClick={() => setAvatarUrl('')}
                className="min-h-[44px] px-3.5 py-2 rounded-[10px] bg-transparent hover:bg-[#162033] border border-white/[0.08] text-[14px] text-[#8C9BB3] hover:text-[#EEF3FA] transition-colors cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>

          <div>
            <p className="text-[13px] text-[#8C9BB3] mb-2">
              Or choose a preset avatar:
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              {AVATAR_PRESETS.map((preset) => {
                const isSelected = avatarUrl === preset.url;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => setAvatarUrl(preset.url)}
                    title={preset.name}
                    aria-label={preset.name}
                    className={`w-9 h-9 rounded-[8px] overflow-hidden border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#38E1F2] ring-2 ring-[#38E1F2]/50'
                        : 'border-white/[0.08] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={preset.url} alt={preset.name} className="w-full h-full object-cover" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Single-column Form Fields */}
      <div className="space-y-4">
        <div>
          <label htmlFor="profile-display-name" className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
            Display name
          </label>
          <input
            id="profile-display-name"
            type="text"
            name="displayName"
            required
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            onInput={(e) => {
              setDisplayName((e.target as HTMLInputElement).value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="Your full or display name"
            className={inputClass}
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
            <label htmlFor="profile-username" className="block text-[14px] font-medium text-[#EEF3FA]">
              Username
            </label>
            {checkingUsername && (
              <span className="text-[13px] text-[#8C9BB3] inline-flex items-center gap-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Checking availability...
              </span>
            )}
            {!checkingUsername && usernameHint && (
              <span
                className={`text-[13px] ${
                  usernameAvailable ? 'text-[#8C9BB3]' : 'text-[#EEF3FA]'
                }`}
              >
                {usernameHint}
              </span>
            )}
          </div>
          <div className="relative">
            <AtSign className="w-4 h-4 text-[#8C9BB3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="profile-username"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
              placeholder="username"
              className={`${inputClass} pl-10`}
            />
          </div>
        </div>

        <div>
          <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
            Email address
          </label>
          <div className="min-h-[44px] flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#0A1019] border border-white/[0.08] rounded-[10px] text-[15px]">
            <div className="flex items-center gap-2 min-w-0">
              <Mail className="w-4 h-4 text-[#8C9BB3] shrink-0" />
              <span className="text-[#EEF3FA] truncate">{user.email}</span>
            </div>
            <span className="text-[13px] text-[#8C9BB3] shrink-0">
              Verified
            </span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="profile-bio" className="text-[14px] font-medium text-[#EEF3FA] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#8C9BB3]" />
              <span>Short bio</span>
              <span className="text-[13px] text-[#8C9BB3] font-normal">(Optional)</span>
            </label>
            <span className="num text-[13px] text-[#8C9BB3]">{bio.length}/240</span>
          </div>
          <textarea
            id="profile-bio"
            rows={3}
            maxLength={240}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell peers about your academic interests, research focus or study goals"
            className="w-full px-3.5 py-2.5 bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA] placeholder-[#8C9BB3] text-[15px] focus:outline-none focus:border-[#38E1F2] resize-none"
          />
        </div>
      </div>
    </div>
  );

  const renderAcademicInfoSection = () => (
    <div className="space-y-6 min-w-0 w-full">
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-[#8C9BB3]" />
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#EEF3FA]">
            Academic Info
          </h2>
        </div>
        <span className="text-[13px] text-[#8C9BB3]">Optional</span>
      </div>

      {/* Education Level Options (Single-column friendly stack or wrapping chips) */}
      <div>
        <label className="block text-[14px] font-medium text-[#EEF3FA] mb-2">
          Education level
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[
            { id: 'undergraduate', title: 'Undergraduate', subtitle: 'High school / College' },
            { id: 'bachelors', title: "Bachelor's program", subtitle: 'BS / BA / BE / BBA' },
            { id: 'masters', title: "Master's program", subtitle: 'MS / MA / MBA / MPhil' },
            { id: 'phd', title: 'PhD', subtitle: 'Doctoral research' }
          ].map((lvl) => {
            const isSelected = educationLevel === lvl.id;
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => handleSelectEducationLevel(lvl.id as EducationLevel)}
                className={`min-h-[44px] p-3.5 rounded-[10px] border text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                  isSelected
                    ? 'bg-[#EEF3FA] text-[#0A1019] border-[#EEF3FA]'
                    : 'bg-[#162033] text-[#EEF3FA] border-white/[0.08] hover:border-white/[0.16]'
                }`}
              >
                <div>
                  <span className="block text-[15px] font-semibold">{lvl.title}</span>
                  <span
                    className={`block text-[13px] ${
                      isSelected ? 'text-[#0A1019]/75' : 'text-[#8C9BB3]'
                    }`}
                  >
                    {lvl.subtitle}
                  </span>
                </div>
                {isSelected && <Check className="w-4 h-4 text-[#0A1019] shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Single-column Conditional Academic Details */}
      {educationLevel && (
        <div className="p-5 bg-[#0A1019] border border-white/[0.08] rounded-[14px] space-y-5 min-w-0 w-full">
          <div className="flex items-center gap-2 text-[15px] font-semibold text-[#EEF3FA]">
            {educationLevel === 'undergraduate' && <Layers className="w-4 h-4 text-[#8C9BB3]" />}
            {educationLevel === 'bachelors' && <BookOpen className="w-4 h-4 text-[#8C9BB3]" />}
            {educationLevel === 'masters' && <Compass className="w-4 h-4 text-[#8C9BB3]" />}
            {educationLevel === 'phd' && <Award className="w-4 h-4 text-[#8C9BB3]" />}
            <span>
              {educationLevel === 'undergraduate'
                ? 'Undergraduate track'
                : educationLevel === 'bachelors'
                ? "Bachelor's program"
                : educationLevel === 'masters'
                ? "Master's program"
                : 'PhD program'}
            </span>
          </div>

          {educationLevel === 'undergraduate' && (
            <div>
              <label className="block text-[14px] font-medium text-[#EEF3FA] mb-2">
                Academic stage
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { id: 'high_school', label: 'High school', subtitle: 'Matric / O-Levels / High School' },
                  { id: 'college', label: 'College', subtitle: 'FSc / A-Levels / Associate College' }
                ].map((st) => {
                  const isSelected = undergraduateStage === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setUndergraduateStage(st.id as UndergraduateStage)}
                      className={`min-h-[44px] p-3.5 rounded-[10px] border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#EEF3FA] text-[#0A1019] border-[#EEF3FA]'
                          : 'bg-[#162033] text-[#EEF3FA] border-white/[0.08] hover:border-white/[0.16]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[15px] font-semibold">{st.label}</span>
                        {isSelected && <Check className="w-4 h-4 text-[#0A1019]" />}
                      </div>
                      <span
                        className={`text-[13px] block mt-0.5 ${
                          isSelected ? 'text-[#0A1019]/75' : 'text-[#8C9BB3]'
                        }`}
                      >
                        {st.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <FieldWrappingSelector
            label={
              educationLevel === 'phd'
                ? 'Doctoral research field or major'
                : educationLevel === 'masters'
                ? 'Major or specialization'
                : 'Major or field of study'
            }
            fieldValue={majorOrField}
            onSelectField={setMajorOrField}
            placeholder="e.g. Computer Science, Mathematics, Economics (Optional)"
            levelBadge={
              educationLevel === 'undergraduate'
                ? undergraduateStage === 'high_school'
                  ? 'High school'
                  : 'College'
                : educationLevel === 'bachelors'
                ? "Bachelor's"
                : educationLevel === 'masters'
                ? "Master's"
                : 'PhD'
            }
          />

          <HecUniversitySelect
            label="University or institution name (Optional)"
            value={institution}
            onChange={(uniName) => setInstitution(uniName)}
            placeholder="Select or enter school, college or university"
            studentId={user.id}
            required={false}
          />

          {/* Single-column Academic Year & Semester */}
          <div className="space-y-4">
            <div>
              <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                Academic year
              </label>
              {educationLevel === 'undergraduate' || educationLevel === 'bachelors' ? (
                <select
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className={selectClass}
                >
                  <option value="">Select academic year (Optional)</option>
                  {UNDERGRAD_BACHELORS_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(educationLevel === 'masters' ? MASTERS_YEARS : PHD_YEARS).map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setAcademicYear(academicYear === yr ? '' : yr)}
                      className={`min-h-[44px] px-4 rounded-[10px] font-medium text-[14px] transition-colors cursor-pointer border ${
                        academicYear === yr
                          ? 'bg-[#EEF3FA] text-[#0A1019] border-[#EEF3FA]'
                          : 'bg-[#162033] text-[#8C9BB3] border-white/[0.08] hover:text-[#EEF3FA]'
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                Semester
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'semester_1', label: 'Semester 1' },
                  { id: 'semester_2', label: 'Semester 2' }
                ].map((sem) => (
                  <button
                    key={sem.id}
                    type="button"
                    onClick={() =>
                      setSemester(semester === sem.id ? '' : (sem.id as AcademicSemester))
                    }
                    className={`min-h-[44px] px-4 rounded-[10px] font-medium text-[14px] transition-colors cursor-pointer border ${
                      semester === sem.id
                        ? 'bg-[#EEF3FA] text-[#0A1019] border-[#EEF3FA]'
                        : 'bg-[#162033] text-[#8C9BB3] border-white/[0.08] hover:text-[#EEF3FA]'
                    }`}
                  >
                    {sem.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderSettingsSection = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-[#8C9BB3]" />
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#EEF3FA]">
            Settings
          </h2>
        </div>
        <span className="text-[13px] text-[#8C9BB3]">Account, security &amp; flare</span>
      </div>

      {/* Account details (single column) */}
      <div className="p-5 bg-[#0A1019] border border-white/[0.08] rounded-[14px] space-y-4">
        <h3 className="text-[16px] font-semibold text-[#EEF3FA] flex items-center gap-2">
          <Mail className="w-4 h-4 text-[#8C9BB3]" />
          <span>Account details</span>
        </h3>
        <div className="space-y-3">
          <div>
            <span className="text-[13px] text-[#8C9BB3] block mb-1">Account email</span>
            <span className="text-[15px] text-[#EEF3FA] block break-all">{user.email}</span>
          </div>
          <div>
            <span className="text-[13px] text-[#8C9BB3] block mb-1">Account handle</span>
            <span className="text-[15px] text-[#EEF3FA] block">
              @{username || user.username || 'student'}
            </span>
          </div>
        </div>
      </div>

      {/* Password & Security (single column) */}
      <div className="p-5 bg-[#0A1019] border border-white/[0.08] rounded-[14px] space-y-4">
        <h3 className="text-[16px] font-semibold text-[#EEF3FA] flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#8C9BB3]" />
          <span>Password &amp; security</span>
        </h3>
        <div className="space-y-4">
          <div>
            <label htmlFor="settings-new-password" className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
              New password
            </label>
            <div className="relative">
              <input
                id="settings-new-password"
                type={showNewPassword ? 'text' : 'password'}
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#8C9BB3] hover:text-[#EEF3FA] cursor-pointer"
              >
                {showNewPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="settings-confirm-password" className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
              Confirm new password
            </label>
            <input
              id="settings-confirm-password"
              type={showNewPassword ? 'text' : 'password'}
              minLength={8}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="Repeat new password"
              className={inputClass}
            />
          </div>

          <button
            type="button"
            disabled={isUpdatingPassword || !newPassword}
            onClick={handleUpdatePassword}
            className="min-h-[44px] px-4 rounded-[10px] border border-white/[0.16] hover:bg-[#162033] disabled:opacity-40 text-[#EEF3FA] font-medium text-[15px] transition-colors cursor-pointer"
          >
            {isUpdatingPassword ? 'Updating password...' : 'Update password'}
          </button>
        </div>
      </div>

      {/* Privacy toggles (single column) */}
      <div className="p-5 bg-[#0A1019] border border-white/[0.08] rounded-[14px] space-y-3">
        <h3 className="text-[16px] font-semibold text-[#EEF3FA] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#8C9BB3]" />
          <span>Privacy</span>
        </h3>

        <div className="flex items-center justify-between gap-4 p-3.5 rounded-[10px] bg-[#162033] border border-white/[0.08]">
          <div>
            <p className="text-[14px] font-medium text-[#EEF3FA]">
              Display verified student badge on uploads
            </p>
            <p className="text-[13px] text-[#8C9BB3]">
              Shows your @username on study notes you share
            </p>
          </div>
          <button
            type="button"
            aria-pressed={settings.publicBadgeEnabled}
            aria-label="Toggle verified student badge"
            onClick={() =>
              setSettings((prev) => ({
                ...prev,
                publicBadgeEnabled: !prev.publicBadgeEnabled
              }))
            }
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
              settings.publicBadgeEnabled ? 'bg-[#38E1F2]' : 'bg-white/20'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-[#0A1019] transition-transform ${
                settings.publicBadgeEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 p-3.5 rounded-[10px] bg-[#162033] border border-white/[0.08]">
          <div>
            <p className="text-[14px] font-medium text-[#EEF3FA]">
              Show university &amp; program affiliation
            </p>
            <p className="text-[13px] text-[#8C9BB3]">
              Displays your institution alongside your contributor profile
            </p>
          </div>
          <button
            type="button"
            aria-pressed={settings.showUniOnNotes}
            aria-label="Toggle university affiliation"
            onClick={() =>
              setSettings((prev) => ({
                ...prev,
                showUniOnNotes: !prev.showUniOnNotes
              }))
            }
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
              settings.showUniOnNotes ? 'bg-[#38E1F2]' : 'bg-white/20'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-[#0A1019] transition-transform ${
                settings.showUniOnNotes ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Notifications status */}
      <div className="p-5 bg-[#0A1019] border border-white/[0.08] rounded-[14px] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[16px] font-semibold text-[#EEF3FA] flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#8C9BB3]" />
            <span>Notifications</span>
          </h3>
          <span className="text-[13px] text-[#8C9BB3]">Planned</span>
        </div>
        <p className="text-[14px] text-[#8C9BB3] leading-relaxed">
          Email digests for course uploads and discussion replies are not currently active.
        </p>
      </div>

      {/* Background Flare Appearance Controls (Preserving WebGL Flare Options) */}
      <div className="p-5 bg-[#0A1019] border border-white/[0.08] rounded-[14px] space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap border-b border-white/[0.08] pb-3">
          <h3 className="text-[16px] font-semibold text-[#EEF3FA] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#8C9BB3]" />
            <span>Background flare</span>
          </h3>
          <button
            type="button"
            onClick={onResetFlare}
            className="min-h-[36px] text-[14px] text-[#EEF3FA] hover:text-[#38E1F2] inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] bg-[#162033] border border-white/[0.08] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset default</span>
          </button>
        </div>

        {/* Lock / Unlock Toggle */}
        <div className="p-3.5 bg-[#162033] border border-white/[0.08] rounded-[10px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[8px] bg-[#101826] border border-white/[0.08] flex items-center justify-center shrink-0 text-[#EEF3FA]">
              {isFlareLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </div>
            <div>
              <span className="font-medium text-[#EEF3FA] text-[14px] block">
                {isFlareLocked ? 'Flare corner & color: Locked' : 'Flare corner & color: Dynamic'}
              </span>
              <span className="text-[13px] text-[#8C9BB3]">
                {isFlareLocked
                  ? 'Frozen at current position and tint.'
                  : 'Clicking the background shifts flare corner and hue.'}
              </span>
            </div>
          </div>

          <button
            type="button"
            aria-pressed={isFlareLocked}
            aria-label="Toggle flare lock"
            onClick={() => onToggleFlareLock(!isFlareLocked)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
              isFlareLocked ? 'bg-[#38E1F2]' : 'bg-white/20'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-[#0A1019] transition-transform ${
                isFlareLocked ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Brightness Intensity */}
        <div className="p-3.5 bg-[#162033] border border-white/[0.08] rounded-[10px] space-y-3">
          <div className="flex items-center justify-between text-[14px]">
            <span className="font-medium text-[#EEF3FA] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#8C9BB3]" />
              <span>Brightness</span>
            </span>
            <span className="num text-[14px] text-[#EEF3FA]">
              {Math.round(rayBrightness * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1.0}
            step={0.05}
            value={rayBrightness}
            onChange={(e) => onChangeRayBrightness(parseFloat(e.target.value))}
            aria-label="Background flare brightness"
            className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-white/15 accent-[#38E1F2]"
          />
          <div className="flex flex-wrap gap-2">
            {[
              { label: '25%', value: 0.25 },
              { label: '50%', value: 0.5 },
              { label: '75%', value: 0.75 },
              { label: '100%', value: 1.0 }
            ].map((preset) => {
              const isSelected = Math.abs(rayBrightness - preset.value) < 0.03;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onChangeRayBrightness(preset.value)}
                  className={`num min-h-[36px] px-3 rounded-[8px] text-[13px] transition-colors cursor-pointer border ${
                    isSelected
                      ? 'bg-[#EEF3FA] border-[#EEF3FA] text-[#0A1019] font-medium'
                      : 'bg-[#101826] border-white/[0.08] text-[#8C9BB3] hover:text-[#EEF3FA]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Origin Selector */}
        <div className="space-y-2">
          <span className="text-[14px] font-medium text-[#EEF3FA] block">Origin</span>
          <div className="flex flex-wrap gap-2">
            {FLARE_ORIGIN_OPTIONS.map((opt) => {
              const isSelected = rayOrigin === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeRayOrigin(opt.value)}
                  className={`min-h-[36px] px-3 rounded-[8px] text-[14px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#EEF3FA] border-[#EEF3FA] text-[#0A1019]'
                      : 'bg-[#162033] border-white/[0.08] text-[#8C9BB3] hover:text-[#EEF3FA]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Flare Color Tint: 5 Primary Options + Color Selection Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14px] font-medium text-[#EEF3FA] flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#8C9BB3]" />
              <span>Flare color tint</span>
            </span>
            <div className="flex items-center gap-2">
              <span
                className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                style={
                  rayColor.toLowerCase() === 'rgb'
                    ? {
                        background:
                          'conic-gradient(from 0deg, #ff0055, #ffaa00, #00ff66, #00f0ff, #7c3aed, #ff0055)'
                      }
                    : { backgroundColor: rayColor }
                }
              />
              <span className="text-[13px] text-[#8C9BB3]">
                {FLARE_PRESET_COLORS.find((c) => c.hex.toLowerCase() === rayColor.toLowerCase())?.name ||
                  rayColor.toUpperCase()}
              </span>
            </div>
          </div>

          {(() => {
            const isCustomGridColor = !FLARE_PRESET_COLORS.some(
              (c) => c.hex.toLowerCase() === rayColor.toLowerCase()
            );
            return (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {FLARE_PRESET_COLORS.map((color) => {
                    const isSelected = rayColor.toLowerCase() === color.hex.toLowerCase();
                    return (
                      <button
                        key={color.hex}
                        type="button"
                        onClick={() => onChangeRayColor(color.hex)}
                        className={`min-h-[40px] px-3 py-2 rounded-[8px] text-[14px] font-medium border transition-colors cursor-pointer flex items-center gap-2 ${
                          isSelected
                            ? 'bg-[#162033] border-[#38E1F2] text-[#EEF3FA]'
                            : 'bg-transparent border-white/[0.08] text-[#8C9BB3] hover:text-[#EEF3FA] hover:border-white/[0.16]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/30"
                          style={
                            color.isRgb
                              ? {
                                  background:
                                    'conic-gradient(from 0deg, #ff0055, #ffaa00, #00ff66, #00f0ff, #7c3aed, #ff0055)'
                                }
                              : { backgroundColor: color.hex }
                          }
                        />
                        <span className="truncate">{color.name}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    aria-expanded={isColorGridOpen}
                    onClick={() => setIsColorGridOpen((prev) => !prev)}
                    className={`min-h-[40px] px-3 py-2 rounded-[8px] text-[14px] font-medium border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      isColorGridOpen || isCustomGridColor
                        ? 'bg-[#162033] border-[#38E1F2] text-[#EEF3FA]'
                        : 'bg-transparent border-white/[0.08] text-[#8C9BB3] hover:text-[#EEF3FA] hover:border-white/[0.16]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {isCustomGridColor ? (
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/30"
                          style={{ backgroundColor: rayColor }}
                        />
                      ) : (
                        <span className="grid grid-cols-2 gap-0.5 w-3.5 h-3.5 shrink-0">
                          <span className="rounded-[2px] bg-[#38E1F2]" />
                          <span className="rounded-[2px] bg-[#f43f5e]" />
                          <span className="rounded-[2px] bg-[#facc15]" />
                          <span className="rounded-[2px] bg-[#a78bfa]" />
                        </span>
                      )}
                      <span className="truncate">Color Grid</span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                        isColorGridOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {isColorGridOpen && (
                  <div className="p-3.5 rounded-[12px] bg-[#162033] border border-white/[0.08] space-y-3">
                    <div className="grid grid-cols-4 xs:grid-cols-6 sm:grid-cols-9 gap-2" role="group" aria-label="Color selection grid">
                      {FLARE_COLOR_GRID_SWATCHES.map((swatch) => {
                        const isSwatchActive = rayColor.toLowerCase() === swatch.hex.toLowerCase();
                        return (
                          <button
                            key={swatch.hex}
                            type="button"
                            title={`${swatch.name} (${swatch.hex.toUpperCase()})`}
                            aria-label={`Select ${swatch.name}`}
                            aria-pressed={isSwatchActive}
                            onClick={() => onChangeRayColor(swatch.hex)}
                            className={`h-9 w-full rounded-[8px] border transition-transform cursor-pointer flex items-center justify-center ${
                              isSwatchActive
                                ? 'border-[#EEF3FA] ring-2 ring-[#38E1F2] scale-105'
                                : 'border-white/20 hover:border-white/50'
                            }`}
                            style={{ backgroundColor: swatch.hex }}
                          >
                            {isSwatchActive && (
                              <Check className="w-3.5 h-3.5 text-[#0A1019] drop-shadow-[0_0_2px_rgba(255,255,255,0.9)]" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
                      <span className="text-[13px] text-[#8C9BB3]">Custom color picker</span>
                      <label className="min-h-[36px] inline-flex items-center gap-2 px-3 py-1 rounded-[8px] bg-[#101826] border border-white/[0.08] hover:border-white/[0.16] cursor-pointer">
                        <input
                          type="color"
                          value={
                            rayColor.startsWith('#') && rayColor.length === 7 ? rayColor : '#38E1F2'
                          }
                          onChange={(e) => onChangeRayColor(e.target.value)}
                          className="w-4 h-4 rounded cursor-pointer bg-transparent border-0 p-0"
                        />
                        <span className="num text-[13px] text-[#EEF3FA]">
                          {rayColor.startsWith('#') ? rayColor.toUpperCase() : '#38E1F2'}
                        </span>
                      </label>
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );

  const renderPreferencesSection = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#8C9BB3]" />
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#EEF3FA]">
            Preferences
          </h2>
        </div>
        <span className="text-[13px] text-[#8C9BB3]">Optional</span>
      </div>

      {/* Preferred Subjects */}
      <div className="p-5 bg-[#0A1019] border border-white/[0.08] rounded-[14px] space-y-4">
        <h3 className="text-[16px] font-semibold text-[#EEF3FA] flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#8C9BB3]" />
          <span>Preferred subjects</span>
        </h3>

        <div className="flex flex-wrap gap-2">
          {ALL_MAJOR_FIELDS.slice(0, 14).map((subj) => {
            const selected = preferences.preferredSubjects.includes(subj);
            return (
              <button
                key={subj}
                type="button"
                aria-pressed={selected}
                onClick={() => handleToggleSubject(subj)}
                className={`min-h-[36px] px-3 py-1.5 rounded-[8px] text-[14px] font-medium border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#EEF3FA] text-[#0A1019] border-[#EEF3FA]'
                    : 'bg-[#162033] text-[#8C9BB3] border-white/[0.08] hover:text-[#EEF3FA]'
                }`}
              >
                {subj}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <input
            type="text"
            value={customSubjectInput}
            onChange={(e) => setCustomSubjectInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustomSubject();
              }
            }}
            placeholder="Add another subject or research interest"
            className="flex-1 min-h-[44px] px-3.5 bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA] placeholder-[#8C9BB3] text-[15px] focus:outline-none focus:border-[#38E1F2]"
          />
          <button
            type="button"
            onClick={handleAddCustomSubject}
            className="min-h-[44px] px-4 rounded-[10px] border border-white/[0.16] hover:bg-[#162033] text-[#EEF3FA] text-[15px] font-medium cursor-pointer shrink-0"
          >
            Add subject
          </button>
        </div>

        {preferences.preferredSubjects.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {preferences.preferredSubjects.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] bg-[#162033] border border-white/[0.16] text-[#EEF3FA] text-[14px]"
              >
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() => handleToggleSubject(item)}
                  aria-label={`Remove ${item}`}
                  className="text-[#8C9BB3] hover:text-[#EEF3FA] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Study & Learning Preferences (Single Column) */}
      <div className="p-5 bg-[#0A1019] border border-white/[0.08] rounded-[14px] space-y-4">
        <h3 className="text-[16px] font-semibold text-[#EEF3FA] flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#8C9BB3]" />
          <span>Study preferences</span>
        </h3>

        <div className="space-y-4">
          <div>
            <label htmlFor="pref-study-style" className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
              Preferred study format
            </label>
            <select
              id="pref-study-style"
              value={preferences.studyStyle || ''}
              onChange={(e) =>
                setPreferences((prev) => ({ ...prev, studyStyle: e.target.value }))
              }
              className={selectClass}
            >
              <option value="">No preference</option>
              <option value="lecture_notes">Detailed lecture notes</option>
              <option value="cheat_sheet">Condensed cheat sheets &amp; summaries</option>
              <option value="past_exam">Practice exams &amp; past papers</option>
              <option value="lab_manual">Lab manuals &amp; practical guides</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-session-length" className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
              Study session cadence
            </label>
            <select
              id="pref-session-length"
              value={preferences.sessionLength || ''}
              onChange={(e) =>
                setPreferences((prev) => ({ ...prev, sessionLength: e.target.value }))
              }
              className={selectClass}
            >
              <option value="">No preference</option>
              <option value="pomodoro_25">25-min focused sprints</option>
              <option value="deep_50">50-min deep study blocks</option>
              <option value="extended_90">90-min intensive sessions</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-collab-mode" className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
              Collaboration mode
            </label>
            <select
              id="pref-collab-mode"
              value={preferences.collaborationMode || ''}
              onChange={(e) =>
                setPreferences((prev) => ({ ...prev, collaborationMode: e.target.value }))
              }
              className={selectClass}
            >
              <option value="">No preference</option>
              <option value="solo">Independent study</option>
              <option value="peer_groups">Peer study groups</option>
              <option value="qa_mentor">Q&amp;A &amp; doubt resolution</option>
            </select>
          </div>
        </div>
      </div>

      {/* Language & Discovery (Single Column) */}
      <div className="p-5 bg-[#0A1019] border border-white/[0.08] rounded-[14px] space-y-4">
        <h3 className="text-[16px] font-semibold text-[#EEF3FA] flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#8C9BB3]" />
          <span>Language &amp; discovery</span>
        </h3>

        <div className="space-y-4">
          <div>
            <label htmlFor="pref-language" className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
              Preferred content language
            </label>
            <select
              id="pref-language"
              value={preferences.preferredLanguage}
              onChange={(e) =>
                setPreferences((prev) => ({ ...prev, preferredLanguage: e.target.value }))
              }
              className={selectClass}
            >
              <option value="en">English (Default)</option>
              <option value="ur">English &amp; Urdu</option>
              <option value="ar">Arabic</option>
            </select>
          </div>

          {[
            {
              key: 'prioritizeVerifiedNotes' as const,
              title: 'Prioritize peer-upvoted & verified study notes',
              desc: 'Rank highest-rated lecture notes and summaries first'
            },
            {
              key: 'prioritizeMyInstitution' as const,
              title: 'Highlight resources from my institution & program',
              desc: 'Surface materials matching your selected university'
            },
            {
              key: 'includePastExams' as const,
              title: 'Include past papers & exam solutions in recommendations',
              desc: 'Show past exams alongside standard lecture notes'
            }
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-4 p-3.5 rounded-[10px] bg-[#162033] border border-white/[0.08]"
            >
              <div>
                <p className="text-[14px] font-medium text-[#EEF3FA]">{item.title}</p>
                <p className="text-[13px] text-[#8C9BB3]">{item.desc}</p>
              </div>
              <button
                type="button"
                aria-pressed={preferences[item.key]}
                aria-label={item.title}
                onClick={() =>
                  setPreferences((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors ${
                  preferences[item.key] ? 'bg-[#38E1F2]' : 'bg-white/20'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-[#0A1019] transition-transform ${
                    preferences[item.key] ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  if (pageMode === 'setup') {
    return (
      <OnboardingWalkthrough
        stageMode="authenticated"
        user={user}
        supabaseConfig={supabaseConfig}
        onUserUpdated={onUserUpdated}
        onSetupCompleted={onSetupCompleted}
        onSignOut={onSignOut}
        flareSettings={{
          flareLocked: isFlareLocked,
          rayColor,
          rayOrigin,
          rayBrightness
        }}
      />
    );
  }

  const sectionItems: { id: ProfileManagementSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'profile', label: 'My Profile', icon: UserIcon },
    { id: 'academic', label: 'Academic Info', icon: GraduationCap },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'preferences', label: 'Preferences', icon: Sliders }
  ];

  return (
    <div className="relative z-10 flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-6 md:pl-24 pt-6 sm:py-10 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-12 font-outfit text-[#EEF3FA]">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-[10px] bg-[#101826] hover:bg-[#162033] border border-white/[0.08] text-[14px] font-medium text-[#EEF3FA] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to overview</span>
          </button>
          <div>
            <h1 className="text-[clamp(28px,3.4vw,40px)] font-semibold tracking-[-0.03em] leading-[1.1] text-[#EEF3FA]">
              Account &amp; Profile
            </h1>
            <p className="mt-1 text-[15px] text-[#8C9BB3]">
              Manage your personal profile, academic info, settings and preferences.
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Horizontal Tab Bar (<768px via useScreenLayout) */}
      {isMobile && (
        <div className="mb-5 space-y-4">
          <div className="p-4 rounded-[14px] bg-[#101826] border border-white/[0.08] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-11 h-11 rounded-full object-cover border border-cyan-400/50 shadow-[0_0_12px_rgba(0,240,255,0.22)] shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300 font-bold text-sm shrink-0">
                  {(displayName || user.email || 'S').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-[#EEF3FA] truncate">{displayName || user.name}</p>
                <p className="text-[13px] text-[#8C9BB3] truncate">
                  @{username || user.username || 'student'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] px-3.5 rounded-[10px] border border-white/[0.16] text-[14px] font-medium text-[#EEF3FA] hover:bg-[#162033] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Log out</span>
            </button>
          </div>

          <nav
            aria-label="Profile Management Sections"
            role="tablist"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x pb-2 border-b border-white/[0.08]"
          >
            {sectionItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setActiveSection(item.id);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-[10px] border text-[14px] font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#EEF3FA] border-[#EEF3FA] text-[#0A1019]'
                      : 'bg-[#101826] border-white/[0.08] text-[#8C9BB3] hover:text-[#EEF3FA]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      <div
        className={`grid gap-6 items-start ${
          isMobile
            ? 'grid-cols-1'
            : isDesktop
            ? 'grid-cols-[260px_minmax(0,1fr)]'
            : 'grid-cols-[220px_minmax(0,1fr)]'
        }`}
      >
        {/* Desktop & Tablet Left Section List (>=768px) */}
        {!isMobile && (
          <aside className="sticky top-6 self-start bg-[#101826] border border-white/[0.08] rounded-[14px] p-4 space-y-4">
            {/* User Summary Card (preserving avatar ring/glow) */}
            <div className="p-3 rounded-[10px] bg-[#162033] border border-white/[0.08] flex items-center gap-3">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-11 h-11 rounded-full object-cover border border-cyan-400/50 shadow-[0_0_12px_rgba(0,240,255,0.22)] shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300 font-bold text-sm shrink-0">
                  {(displayName || user.email || 'S').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-[#EEF3FA] truncate">{displayName || user.name}</p>
                <p className="text-[13px] text-[#8C9BB3] truncate">
                  @{username || user.username || 'student'}
                </p>
              </div>
            </div>

            <nav className="space-y-1" aria-label="Profile Management Sections">
              {sectionItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      setActiveSection(item.id);
                    }}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 rounded-[10px] text-[15px] font-medium transition-colors cursor-pointer text-left ${
                      isActive
                        ? 'bg-[#162033] text-[#EEF3FA] border border-white/[0.16]'
                        : 'text-[#8C9BB3] hover:text-[#EEF3FA] hover:bg-[#162033]/60 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}

              <div className="pt-3 mt-3 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full min-h-[44px] flex items-center gap-3 px-3.5 rounded-[10px] text-[15px] font-medium text-[#8C9BB3] hover:text-[#EEF3FA] hover:bg-[#162033] transition-colors cursor-pointer text-left"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Log out</span>
                </button>
              </div>
            </nav>
          </aside>
        )}

        {/* Right Single-Column Form Pane */}
        <div className="bg-[#101826] border border-white/[0.08] rounded-[14px] p-5 sm:p-7 space-y-6 min-w-0 w-full">
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-[10px] bg-[#162033] border border-white/[0.24] text-[#EEF3FA] text-[14px] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-[#EEF3FA] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3.5 rounded-[10px] bg-[#162033] border border-[#38E1F2]/40 text-[#EEF3FA] text-[14px] flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-[#38E1F2] shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {activeSection === 'profile' && renderBasicProfileSection()}
          {activeSection === 'academic' && renderAcademicInfoSection()}
          {activeSection === 'settings' && renderSettingsSection()}
          {activeSection === 'preferences' && renderPreferencesSection()}

          {/* Single Cyan Save Changes CTA: full width mobile, right-aligned desktop */}
          <div className="pt-5 border-t border-white/[0.08] flex items-center justify-end">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSaveProfile(true)}
              className={`${
                isMobile ? 'w-full' : 'w-auto ml-auto'
              } min-h-[44px] justify-center px-6 rounded-[10px] bg-[#38E1F2] hover:brightness-105 disabled:opacity-50 text-[#04222A] font-semibold text-[15px] transition-all cursor-pointer flex items-center gap-2`}
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving changes...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Save changes</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
