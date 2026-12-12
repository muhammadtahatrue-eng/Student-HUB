import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  LogOut,
  GraduationCap,
  Lock,
  Unlock,
  RotateCcw,
  Palette,
  User as UserIcon,
  Sparkles,
  ShieldCheck,
  Camera,
  Upload,
  Edit3,
  BookOpen,
  FileText,
  UserCheck,
  Check,
  Layers,
  Compass,
  Award,
  Plus,
  Settings,
  Sliders,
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
  AcademicProfileInfo
} from '../types/index.ts';
import { getSupabaseInstance, signOutCurrentUser } from '../lib/supabaseClient.ts';
import { RaysOrigin } from './LightRays.tsx';
import { HecUniversitySelect } from './university/HecUniversitySelect.tsx';
import { registerStudentToUniversity, findUniversityByNameOrFuzzy } from '../lib/universityStore.ts';

export type UserSettingsTab = 'profile' | 'academic' | 'appearance' | 'account';

interface UserSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: StudentUser | null;
  onUserChange: (user: StudentUser | null) => void;
  supabaseConfig: SupabaseConfig;
  initialTab?: UserSettingsTab;
  isFlareLocked?: boolean;
  onToggleFlareLock?: (locked: boolean) => void;
  rayColor?: string;
  onChangeRayColor?: (color: string) => void;
  rayOrigin?: RaysOrigin;
  onChangeRayOrigin?: (origin: RaysOrigin) => void;
  rayBrightness?: number;
  onChangeRayBrightness?: (brightness: number) => void;
  onResetFlare?: () => void;
  onOpenAuthModal?: (mode: 'signin' | 'signup') => void;
  onSignOut?: () => void;
}

const FLARE_PRESET_COLORS: { name: string; hex: string; isRgb?: boolean }[] = [
  { name: 'Default', hex: '#9ca3af' },
  { name: 'Pure Platinum', hex: '#ffffff' },
  { name: 'Solar Amber', hex: '#f59e0b' },
  { name: 'Aurora Emerald', hex: '#10b981' },
  { name: 'RGB Spectrum', hex: 'rgb', isRgb: true },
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
  { name: 'Warm Ivory', hex: '#fef3c7' },
];

const FLARE_ORIGIN_OPTIONS: { label: string; value: RaysOrigin }[] = [
  { label: 'Top Center (Default)', value: 'top-center' },
  { label: 'Top Left', value: 'top-left' },
  { label: 'Top Right', value: 'top-right' },
  { label: 'Bottom Center', value: 'bottom-center' },
  { label: 'Bottom Left', value: 'bottom-left' },
  { label: 'Bottom Right', value: 'bottom-right' },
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

interface FieldSlidingSelectorProps {
  label: string;
  fieldValue: string;
  onSelectField: (field: string) => void;
  placeholder?: string;
  levelBadge?: string;
}

const FieldSlidingSelector: React.FC<FieldSlidingSelectorProps> = ({
  label,
  fieldValue,
  onSelectField,
  placeholder = 'Enter or select field of study',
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
      <div className="flex items-center justify-between gap-2 min-w-0 flex-wrap">
        <label className="text-[14px] font-medium text-[#EEF3FA] flex items-center gap-2 flex-wrap min-w-0">
          <span>{label}</span>
          {levelBadge && (
            <span className="text-[13px] px-2 py-0.5 rounded-[8px] bg-[#162033] text-[#8C9BB3] border border-white/[0.08]">
              {levelBadge}
            </span>
          )}
        </label>
        {fieldValue && (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[13px] text-[#38E1F2] truncate max-w-[220px]">
              {isPredefined ? 'Selected' : 'Other'}: {fieldValue}
            </span>
            <button
              type="button"
              onClick={() => onSelectField('')}
              className="text-[13px] text-[#8C9BB3] hover:text-[#EEF3FA] underline cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Compact Row: Input + Browse Major Fields Filter Button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <input
            ref={inputRef}
            type="text"
            required
            value={fieldValue}
            onChange={(e) => {
              onSelectField(e.target.value);
              if (!ALL_MAJOR_FIELDS.includes(e.target.value)) {
                setIsCustomMode(true);
              }
            }}
            placeholder={isCustomMode ? 'Type other field manually...' : placeholder}
            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] text-[14px] transition-colors border bg-[#162033] text-[#EEF3FA] placeholder:text-[#8C9BB3]/60 focus:outline-none focus:border-[#38E1F2] ${
              isCustomMode
                ? 'border-[#38E1F2]/50'
                : 'border-white/[0.08] hover:border-white/[0.16]'
            }`}
          />
          {isCustomMode && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-[#38E1F2] flex items-center gap-1 pointer-events-none">
              <Edit3 className="w-3.5 h-3.5" />
              <span>Custom</span>
            </div>
          )}
        </div>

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
        <div className="bg-[#101826] p-3.5 rounded-[14px] border border-white/[0.08] space-y-3 min-w-0 w-full">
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

          <div className="flex flex-wrap items-center gap-2 max-h-[210px] overflow-y-auto pr-1">
            {filteredFields.length > 0 ? (
              filteredFields.map((field) => {
                const isSelected = !isCustomMode && fieldValue === field;
                return (
                  <button
                    key={field}
                    type="button"
                    onClick={() => handleSelectPredefined(field)}
                    className={`text-[14px] min-h-[36px] px-3 py-1.5 rounded-[8px] border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#38E1F2] text-[#04222A] border-[#38E1F2] font-semibold'
                        : 'bg-[#162033] text-[#8C9BB3] border-white/[0.08] hover:text-[#EEF3FA] hover:border-white/[0.16]'
                    }`}
                  >
                    {field}
                  </button>
                );
              })
            ) : (
              <p className="text-[13px] text-[#8C9BB3] py-2">
                No major fields match "{fieldQuery}". Use Other field to enter manually.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const UserSettingsModal: React.FC<UserSettingsModalProps> = ({
  isOpen,
  onClose,
  user,
  onUserChange,
  supabaseConfig,
  initialTab = 'profile',
  isFlareLocked = true,
  onToggleFlareLock,
  rayColor = '#9ca3af',
  onChangeRayColor,
  rayOrigin = 'top-center',
  onChangeRayOrigin,
  rayBrightness = 0.5,
  onChangeRayBrightness,
  onResetFlare,
  onOpenAuthModal,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<UserSettingsTab>(initialTab);
  const [isColorGridOpen, setIsColorGridOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Academic Hierarchy State
  const [educationLevel, setEducationLevel] = useState<EducationLevel>('undergraduate');
  const [undergraduateStage, setUndergraduateStage] = useState<UndergraduateStage>('college');
  const [institution, setInstitution] = useState('');
  const [institutionId, setInstitutionId] = useState<string | undefined>();
  const [isCustomUni, setIsCustomUni] = useState(false);
  const [customUniDetails, setCustomUniDetails] = useState<{
    name: string;
    city?: string;
    province?: string;
    sector?: 'Public' | 'Private';
  } | undefined>();
  const [academicYear, setAcademicYear] = useState('Freshman (1st Year)');
  const [semester, setSemester] = useState<AcademicSemester>('semester_1');
  const [majorOrField, setMajorOrField] = useState('');

  // Account & Security State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [publicBadgeEnabled, setPublicBadgeEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('xeusar_pref_public_badge');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });
  const [showUniOnNotes, setShowUniOnNotes] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('xeusar_pref_uni_badge');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeUser: StudentUser = user || {
    id: 'student-local',
    email: '',
    name: 'Student',
    username: 'student',
    university: 'National University of Sciences & Technology (NUST)',
    universityId: 'nust',
    degreeTier: 'Undergraduate',
    program: 'BS Computer Science',
    programId: 'bs-cs',
    currentSemester: 1,
    educationLevel: 'undergraduate',
    undergraduateStage: 'college',
    academicYear: 'Freshman (1st Year)',
    semester: 'semester_1',
    majorOrField: 'Computer Science',
    isGuest: false
  };

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setErrorMsg(null);
      setSuccessMsg(null);

      setEditName(activeUser.name || 'Student');
      setEditUsername(activeUser.username || 'student');
      setEditBio(activeUser.bio || '');
      setEditAvatarUrl(activeUser.avatarUrl || '');

      const prof = activeUser.academicProfile;
      const currentEduLevel: EducationLevel =
        prof?.educationLevel ||
        activeUser.educationLevel ||
        (activeUser.academicLevel === 'graduate' ? 'masters' : 'undergraduate');
      setEducationLevel(currentEduLevel);

      setUndergraduateStage(
        prof?.undergraduateStage ||
          activeUser.undergraduateStage ||
          (activeUser.academicLevel === 'high_school' ? 'high_school' : 'college')
      );

      const currentInst =
        prof?.institution ||
        activeUser.university ||
        'National University of Sciences & Technology (NUST)';
      setInstitution(currentInst);
      const resolvedId = activeUser.universityId || findUniversityByNameOrFuzzy(currentInst)?.id;
      setInstitutionId(resolvedId);
      setIsCustomUni(Boolean(activeUser.isCustomUniversity));
      setCustomUniDetails(activeUser.customUniversityDetails);

      const storedYear =
        prof?.academicYear || activeUser.academicYear || activeUser.undergraduateYear || '';
      if (currentEduLevel === 'masters') {
        setAcademicYear(MASTERS_YEARS.includes(storedYear) ? storedYear : MASTERS_YEARS[0]);
      } else if (currentEduLevel === 'phd') {
        setAcademicYear(PHD_YEARS.includes(storedYear) ? storedYear : PHD_YEARS[0]);
      } else {
        setAcademicYear(
          UNDERGRAD_BACHELORS_YEARS.includes(storedYear)
            ? storedYear
            : UNDERGRAD_BACHELORS_YEARS[0]
        );
      }

      setSemester(prof?.semester || activeUser.semester || 'semester_1');
      setMajorOrField(prof?.majorOrField || activeUser.majorOrField || activeUser.fieldOfStudy || '');
    }
  }, [isOpen, user, initialTab]);

  if (!isOpen) return null;

  const handleEducationLevelChange = (newLevel: EducationLevel) => {
    setEducationLevel(newLevel);
    if (newLevel === 'masters') {
      if (!MASTERS_YEARS.includes(academicYear)) setAcademicYear(MASTERS_YEARS[0]);
    } else if (newLevel === 'phd') {
      if (!PHD_YEARS.includes(academicYear)) setAcademicYear(PHD_YEARS[0]);
    } else {
      if (!UNDERGRAD_BACHELORS_YEARS.includes(academicYear)) {
        setAcademicYear(UNDERGRAD_BACHELORS_YEARS[0]);
      }
    }
  };

  const handleAvatarFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('Image file size must be less than 4MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditAvatarUrl(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    setIsSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanUsername = editUsername.trim().replace(/^@/, '');
    const updatedUser: StudentUser = {
      ...activeUser,
      name: editName.trim() || activeUser.name || 'Student',
      username: cleanUsername || undefined,
      bio: editBio.trim() || undefined,
      avatarUrl: editAvatarUrl.trim() || undefined,
      isGuest: false
    };

    try {
      localStorage.setItem('studyvault_active_user', JSON.stringify(updatedUser));
      onUserChange(updatedUser);
      setSuccessMsg('Student profile updated successfully!');
      setTimeout(() => setSuccessMsg(null), 2500);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update student profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAcademicInfo = async (e: React.FormEvent) => {
    e.preventDefault();

    setIsSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanInstitution = institution.trim();
    const resolvedInstId =
      institutionId || findUniversityByNameOrFuzzy(cleanInstitution)?.id || activeUser.universityId;
    const isUndergraduate = educationLevel === 'undergraduate';
    const computedYear = isUndergraduate
      ? semester === 'semester_1'
        ? 'First Year (Term 1)'
        : 'Second Year (Term 2)'
      : academicYear;

    const structuredProfile: AcademicProfileInfo = {
      educationLevel,
      undergraduateStage: isUndergraduate ? undergraduateStage : undefined,
      institution: cleanInstitution,
      academicYear: computedYear,
      semester,
      majorOrField: !isUndergraduate
        ? majorOrField.trim()
        : undergraduateStage === 'college'
        ? majorOrField.trim()
        : undefined
    };

    const updatedUser: StudentUser = {
      ...activeUser,
      university: cleanInstitution || activeUser.university || '',
      universityId: resolvedInstId,
      isCustomUniversity: isCustomUni,
      customUniversityDetails: customUniDetails,
      academicProfile: structuredProfile,
      educationLevel,
      undergraduateStage: structuredProfile.undergraduateStage,
      academicYear: structuredProfile.academicYear,
      semester: structuredProfile.semester,
      majorOrField: structuredProfile.majorOrField,
      undergraduateCollege: isUndergraduate
        ? undergraduateStage === 'high_school'
          ? 'High School Division'
          : 'College Division'
        : undefined,
      undergraduateYear: computedYear,
      fieldOfStudy: structuredProfile.majorOrField,
      isGuest: false
    };

    if (resolvedInstId) {
      registerStudentToUniversity(activeUser.id, resolvedInstId);
    }

    try {
      localStorage.setItem('studyvault_active_user', JSON.stringify(updatedUser));
      onUserChange(updatedUser);
      setSuccessMsg('Academic settings saved successfully!');
      setTimeout(() => setSuccessMsg(null), 2500);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update academic settings.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    if (onSignOut) {
      onClose();
      await onSignOut();
      return;
    }
    const supabase = getSupabaseInstance(supabaseConfig);
    await signOutCurrentUser(supabase, user?.id);
    onUserChange(null);
    onClose();
  };

  const getLevelLabel = (lvl?: EducationLevel) => {
    switch (lvl) {
      case 'bachelors':
        return "Bachelor's Program";
      case 'masters':
        return "Master's Program";
      case 'phd':
        return 'PhD Program';
      case 'undergraduate':
      default:
        return 'Undergraduate';
    }
  };

  const navItems: {
    id: UserSettingsTab;
    label: string;
    subtitle: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    {
      id: 'profile',
      label: 'Student Profile',
      subtitle: 'Identity, photo & bio',
      icon: UserCheck
    },
    {
      id: 'academic',
      label: 'Academic Settings',
      subtitle: 'Degree, major & university',
      icon: GraduationCap
    },
    {
      id: 'appearance',
      label: 'Background Flare',
      subtitle: 'Brightness, origin & RGB tint',
      icon: Sparkles
    },
    {
      id: 'account',
      label: 'Preferences',
      subtitle: 'Privacy & contributor options',
      icon: ShieldCheck
    }
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="User Settings Window"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-[#0A1019]/80 backdrop-blur-md overflow-hidden font-outfit"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative bg-[#101826] border-t sm:border border-white/[0.08] rounded-t-[14px] sm:rounded-[14px] shadow-2xl w-full max-w-4xl flex flex-col overflow-hidden sm:my-auto max-h-[92dvh] sm:max-h-[92vh]">
        {/* Window Header */}
        <header className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between bg-[#101826] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[10px] bg-[#162033] border border-white/[0.08] flex items-center justify-center text-[#38E1F2] shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[18px] font-semibold text-[#EEF3FA] tracking-tight truncate">
                User settings
              </h2>
              <p className="text-[14px] text-[#8C9BB3] truncate">
                Configure your student profile, academic details, background flare, and preferences
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] p-2 text-[#8C9BB3] hover:text-[#EEF3FA] rounded-[10px] transition-colors cursor-pointer hover:bg-[#162033] shrink-0 flex items-center justify-center"
            aria-label="Close User Settings"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Two-Pane Dedicated User Settings Layout */}
        <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
          {/* Left Sidebar Navigation (Desktop) & Top Tab Strip (Mobile) */}
          <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-white/[0.08] bg-[#0A1019]/50 p-3 sm:p-4 flex md:flex-col justify-between shrink-0 gap-2 overflow-x-auto no-scrollbar">
            <div className="flex md:flex-col gap-1.5 w-full">
              {/* Compact User Summary Card (Desktop) */}
              <div className="hidden md:flex items-center gap-3 p-3 mb-2 rounded-[14px] bg-[#162033] border border-white/[0.08]">
                <div className="w-10 h-10 rounded-[10px] overflow-hidden border border-[#38E1F2]/50 shrink-0 flex items-center justify-center bg-[#101826]">
                  {activeUser.avatarUrl ? (
                    <img
                      src={activeUser.avatarUrl}
                      alt={activeUser.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[16px] font-semibold text-[#38E1F2]">
                      {activeUser.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-[#EEF3FA] truncate">{activeUser.name}</p>
                  <p className="text-[13px] text-[#8C9BB3] truncate">
                    @{activeUser.username || 'student'}
                  </p>
                </div>
              </div>

              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className={`min-h-[44px] flex items-center gap-2.5 sm:gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors cursor-pointer shrink-0 md:w-full ${
                      isActive
                        ? 'bg-[#38E1F2] text-[#04222A] font-semibold'
                        : 'text-[#8C9BB3] hover:text-[#EEF3FA] hover:bg-[#162033]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#04222A]' : 'text-[#8C9BB3]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-[14px] leading-tight whitespace-nowrap">
                        {item.label}
                      </div>
                      <div
                        className={`hidden md:block text-[13px] truncate mt-0.5 ${
                          isActive ? 'text-[#04222A]/80 font-medium' : 'text-[#8C9BB3]/80'
                        }`}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Bottom Logout / Reset Button (Desktop Sidebar) */}
            <div className="hidden md:block pt-3 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-[14px] font-medium text-red-200 hover:text-red-100 bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>

          {/* Right Content Pane */}
          <div className="flex-1 p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-5 text-[14px] text-[#EEF3FA] no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {errorMsg && (
              <div className="p-3.5 bg-red-500/10 border border-red-500/30 text-red-200 rounded-[10px] flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span className="text-[14px] leading-relaxed">{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 bg-[#162033] border border-[#38E1F2]/30 text-[#EEF3FA] rounded-[10px] flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#38E1F2]" />
                <span className="text-[14px] leading-relaxed">{successMsg}</span>
              </div>
            )}

            {/* ========================================================
                TAB 1: STUDENT PROFILE (Identity, Photo & Bio)
                ======================================================== */}
            {activeTab === 'profile' && (
              <div className="space-y-5">
                {/* Live Student Identity Card Preview */}
                <div className="p-5 bg-[#162033] rounded-[14px] border border-white/[0.08] space-y-4 relative overflow-hidden">
                  <div className="flex items-start gap-4">
                    <div className="relative">
                      {editAvatarUrl || activeUser.avatarUrl ? (
                        <img
                          src={editAvatarUrl || activeUser.avatarUrl}
                          alt={editName || activeUser.name}
                          className="w-16 h-16 rounded-[14px] object-cover border-2 border-[#38E1F2]"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-[14px] bg-[#101826] border border-white/[0.12] text-[#38E1F2] flex items-center justify-center font-semibold text-2xl">
                          {(editName || activeUser.name).charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span
                        className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#38E1F2] border-2 border-[#162033]"
                        title="Active student profile"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-[#EEF3FA] text-[18px] tracking-tight truncate">
                          {editName || activeUser.name}
                        </h3>
                        <span className="text-[#8C9BB3] text-[14px]">
                          @{(editUsername || activeUser.username || 'student').replace(/^@/, '')}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#EEF3FA] bg-[#101826] px-2.5 py-1 rounded-[8px] border border-white/[0.08]">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#38E1F2]" />
                          <span>Verified student</span>
                        </span>

                        <span className="text-[13px] text-[#8C9BB3] bg-[#101826] px-2.5 py-1 rounded-[8px] border border-white/[0.08]">
                          {getLevelLabel(
                            activeUser.educationLevel || activeUser.academicProfile?.educationLevel
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 gap-3 text-[#8C9BB3] text-[14px]">
                    <div className="bg-[#101826] p-3 rounded-[10px] border border-white/[0.08]">
                      <span className="text-[13px] text-[#8C9BB3] block mb-0.5">
                        Institution / University
                      </span>
                      <span className="font-medium text-[#EEF3FA] truncate block">
                        {activeUser.academicProfile?.institution || activeUser.university}
                      </span>
                    </div>
                    <div className="bg-[#101826] p-3 rounded-[10px] border border-white/[0.08]">
                      <span className="text-[13px] text-[#8C9BB3] block mb-0.5">
                        Academic Year &amp; Term
                      </span>
                      <span className="font-medium text-[#EEF3FA] truncate block">
                        {activeUser.academicProfile?.academicYear ||
                          activeUser.academicYear ||
                          'Freshman (1st Year)'}{' '}
                        ·{' '}
                        {(activeUser.academicProfile?.semester || activeUser.semester) === 'semester_2'
                          ? 'Semester 2'
                          : 'Semester 1'}
                      </span>
                    </div>
                  </div>
                </div>

                  {/* Profile Edit Form */}
                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="p-4 sm:p-5 bg-[#162033] border border-white/[0.08] rounded-[14px] space-y-4">
                      <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                        <label className="text-[15px] font-semibold text-[#EEF3FA] flex items-center gap-2">
                          <UserIcon className="w-4 h-4 text-[#38E1F2]" />
                          <span>Student identity</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                            Display name
                          </label>
                          <input
                            type="text"
                            required
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#101826] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] text-[14px] focus:outline-none focus:border-[#38E1F2] transition-colors"
                          />
                        </div>

                        <div>
                          <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5 flex items-center justify-between">
                            <span>Username handle</span>
                            <span className="text-[#8C9BB3] text-[13px]">
                              {editUsername ? `@${editUsername.replace(/^@/, '')}` : '@handle'}
                            </span>
                          </label>
                          <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C9BB3]">
                              @
                            </span>
                            <input
                              type="text"
                              value={editUsername.replace(/^@/, '')}
                              onChange={(e) =>
                                setEditUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))
                              }
                              className="w-full min-h-[44px] pl-8 pr-3.5 py-2.5 bg-[#101826] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] text-[14px] focus:outline-none focus:border-[#38E1F2] transition-colors"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Profile Picture Selection */}
                    <div className="p-4 sm:p-5 bg-[#162033] border border-white/[0.08] rounded-[14px] space-y-4">
                      <label className="block text-[15px] font-semibold text-[#EEF3FA] flex items-center gap-2">
                        <Camera className="w-4 h-4 text-[#38E1F2]" />
                        <span>Profile picture</span>
                      </label>

                      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
                        <div className="relative group shrink-0">
                          {editAvatarUrl ? (
                            <img
                              src={editAvatarUrl}
                              alt="Avatar Preview"
                              className="w-16 h-16 sm:w-20 sm:h-20 rounded-[14px] object-cover border-2 border-[#38E1F2]"
                            />
                          ) : (
                            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[14px] bg-[#101826] border border-dashed border-white/[0.16] text-[#8C9BB3] flex flex-col items-center justify-center text-[13px]">
                              <UserIcon className="w-6 h-6 mb-0.5" />
                              <span>No photo</span>
                            </div>
                          )}
                        </div>

                        <div className="flex-1 w-full space-y-3 text-center sm:text-left">
                          <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handleAvatarFileUpload}
                            />
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="min-h-[36px] py-1.5 px-3 bg-[#101826] hover:border-white/[0.16] border border-white/[0.08] text-[#EEF3FA] font-medium rounded-[10px] text-[14px] transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                              <Upload className="w-4 h-4 text-[#38E1F2]" />
                              <span>Upload custom image</span>
                            </button>

                            {editAvatarUrl && (
                              <button
                                type="button"
                                onClick={() => setEditAvatarUrl('')}
                                className="min-h-[36px] py-1.5 px-3 text-red-300 hover:text-red-200 text-[14px] transition-colors cursor-pointer"
                              >
                                Reset photo
                              </button>
                            )}
                          </div>

                          <div className="w-full">
                            <span className="text-[14px] text-[#8C9BB3] block mb-2 flex items-center justify-center sm:justify-start gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-[#38E1F2]" />
                              <span>Character avatar presets</span>
                            </span>
                            <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap p-2.5 rounded-[10px] bg-[#101826] border border-white/[0.08]">
                              {AVATAR_PRESETS.map((preset) => (
                                <button
                                  key={preset.name}
                                  type="button"
                                  onClick={() => setEditAvatarUrl(preset.url)}
                                  title={preset.name}
                                  className={`w-10 h-10 rounded-[10px] overflow-hidden border p-1 transition-all cursor-pointer bg-[#162033] ${
                                    editAvatarUrl === preset.url
                                      ? 'border-[#38E1F2] ring-2 ring-[#38E1F2]/50'
                                      : 'border-white/[0.08] opacity-80 hover:opacity-100 hover:border-white/[0.16]'
                                  }`}
                                >
                                  <img
                                    src={preset.url}
                                    alt={preset.name}
                                    className="w-full h-full rounded-[6px] object-contain"
                                    loading="lazy"
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Public Bio */}
                    <div className="p-4 sm:p-5 bg-[#162033] border border-white/[0.08] rounded-[14px] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[15px] font-semibold text-[#EEF3FA] flex items-center gap-2">
                          <FileText className="w-4 h-4 text-[#38E1F2]" />
                          <span>Public description (Bio)</span>
                        </label>
                        <span className="num text-[13px] text-[#8C9BB3]">
                          {editBio.length} / 300
                        </span>
                      </div>

                      <textarea
                        rows={3}
                        maxLength={300}
                        value={editBio}
                        onChange={(e) => setEditBio(e.target.value)}
                        className="w-full p-3 bg-[#101826] border border-white/[0.08] hover:border-white/[0.16] rounded-[10px] text-[#EEF3FA] text-[14px] focus:outline-none focus:border-[#38E1F2] transition-colors resize-none leading-relaxed"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={isSaving}
                        className="w-full sm:w-auto min-h-[44px] py-2.5 px-6 text-[14px] font-semibold text-[#04222A] bg-[#38E1F2] hover:bg-[#5ce8f7] disabled:opacity-50 rounded-[10px] transition-colors cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Check className="w-4 h-4" />
                        <span>{isSaving ? 'Saving profile...' : 'Save changes'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* ========================================================
                  TAB 2: ACADEMIC SETTINGS (Degree, Major & University)
                  ======================================================== */}
              {activeTab === 'academic' && (
                <form onSubmit={handleSaveAcademicInfo} className="space-y-4">
                  <div className="p-4 sm:p-5 bg-[#162033] border border-white/[0.08] rounded-[14px] space-y-5">
                    <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                      <label className="text-[15px] font-semibold text-[#EEF3FA] flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 text-[#8C9BB3]" />
                        <span>Academic Hierarchy & Institution</span>
                      </label>
                    </div>

                    <div>
                      <label className="block text-[14px] font-medium text-[#EEF3FA] mb-2">
                        Education Level
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                        {[
                          {
                            id: 'undergraduate',
                            label: 'Undergraduate',
                            desc: 'High School & College'
                          },
                          {
                            id: 'bachelors',
                            label: "Bachelor's Program",
                            desc: '4-Year Degree'
                          },
                          {
                            id: 'masters',
                            label: "Master's Program",
                            desc: 'Graduate Degree'
                          },
                          { id: 'phd', label: 'PhD', desc: 'Doctoral Research' }
                        ].map((lvl) => {
                          const isSelected = educationLevel === lvl.id;
                          return (
                            <button
                              key={lvl.id}
                              type="button"
                              onClick={() =>
                                handleEducationLevelChange(lvl.id as EducationLevel)
                              }
                              className={`min-h-[44px] p-3 text-left rounded-[10px] transition-colors cursor-pointer border flex flex-col justify-between focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                                isSelected
                                  ? 'bg-[#38E1F2] text-[#04222A] border-[#38E1F2] font-semibold'
                                  : 'bg-[#101826] text-[#EEF3FA] border-white/[0.08] hover:border-white/[0.16]'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-[14px] font-semibold leading-tight">
                                  {lvl.label}
                                </span>
                                {isSelected && (
                                  <Check className="w-4 h-4 text-[#04222A] shrink-0" />
                                )}
                              </div>
                              <span
                                className={`text-[13px] ${
                                  isSelected ? 'text-[#04222A]/85 font-medium' : 'text-[#8C9BB3]'
                                }`}
                              >
                                {lvl.desc}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {educationLevel === 'undergraduate' && (
                      <div className="p-4 bg-[#101826] border border-white/[0.08] rounded-[14px] space-y-4">
                        <div className="flex items-center gap-2 text-[#EEF3FA] text-[14px] font-semibold">
                          <Layers className="w-4 h-4 text-[#8C9BB3]" />
                          <span>Undergraduate Configuration</span>
                        </div>

                        <div>
                          <label className="block text-[14px] font-medium text-[#EEF3FA] mb-2">
                            Academic Stage
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {[
                              {
                                id: 'high_school',
                                label: 'High School',
                                subtitle: 'Secondary education'
                              },
                              {
                                id: 'college',
                                label: 'College',
                                subtitle: 'Higher education institution'
                              }
                            ].map((stage) => {
                              const isStageSelected = undergraduateStage === stage.id;
                              return (
                                <button
                                  key={stage.id}
                                  type="button"
                                  onClick={() =>
                                    setUndergraduateStage(stage.id as UndergraduateStage)
                                  }
                                  className={`min-h-[44px] py-2.5 px-3 text-left rounded-[10px] transition-colors cursor-pointer border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                                    isStageSelected
                                      ? 'bg-[#EEF3FA] text-[#04222A] border-[#EEF3FA] font-semibold'
                                      : 'bg-[#162033] text-[#EEF3FA] border-white/[0.08] hover:border-white/[0.16]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="text-[14px] font-semibold">{stage.label}</span>
                                    {isStageSelected && <Check className="w-4 h-4 text-[#04222A]" />}
                                  </div>
                                  <span
                                    className={`text-[13px] ${
                                      isStageSelected ? 'text-[#04222A]/80' : 'text-[#8C9BB3]'
                                    }`}
                                  >
                                    {stage.subtitle}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <HecUniversitySelect
                          label="Academic Institution"
                          value={institution}
                          onChange={(uniName, uniId, isCust, details) => {
                            setInstitution(uniName);
                            setInstitutionId(uniId);
                            setIsCustomUni(Boolean(isCust));
                            setCustomUniDetails(details);
                          }}
                          placeholder="Select HEC university or college..."
                          studentId={activeUser.id}
                          required
                        />

                        <div>
                          <label className="block text-[14px] font-medium text-[#EEF3FA] mb-2">
                            Academic Year / Term
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {[
                              {
                                id: 'semester_1',
                                label: 'First Year / Term 1',
                                subtitle: 'Initial Academic Cycle'
                              },
                              {
                                id: 'semester_2',
                                label: 'Second Year / Term 2',
                                subtitle: 'Advanced Academic Cycle'
                              }
                            ].map((sem) => {
                              const isSelected = semester === sem.id;
                              return (
                                <button
                                  key={sem.id}
                                  type="button"
                                  onClick={() => {
                                    setSemester(sem.id as AcademicSemester);
                                    setAcademicYear(
                                      sem.id === 'semester_1'
                                        ? 'First Year (Term 1)'
                                        : 'Second Year (Term 2)'
                                    );
                                  }}
                                  className={`min-h-[44px] py-2.5 px-3 text-left rounded-[10px] transition-colors cursor-pointer border flex flex-col justify-between focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                                    isSelected
                                      ? 'bg-[#38E1F2] text-[#04222A] border-[#38E1F2] font-semibold'
                                      : 'bg-[#162033] text-[#EEF3FA] border-white/[0.08] hover:border-white/[0.16]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between mb-0.5">
                                    <span className="text-[14px] font-semibold">{sem.label}</span>
                                    {isSelected && (
                                      <Check className="w-4 h-4 text-[#04222A] shrink-0" />
                                    )}
                                  </div>
                                  <span
                                    className={`text-[13px] ${
                                      isSelected
                                        ? 'text-[#04222A]/85 font-medium'
                                        : 'text-[#8C9BB3]'
                                    }`}
                                  >
                                    {sem.subtitle}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {educationLevel === 'bachelors' && (
                      <div className="p-4 bg-[#101826] border border-white/[0.08] rounded-[14px] space-y-4">
                        <div className="flex items-center gap-2 text-[#EEF3FA] text-[14px] font-semibold">
                          <BookOpen className="w-4 h-4 text-[#8C9BB3]" />
                          <span>Bachelor's Program</span>
                        </div>

                        <FieldSlidingSelector
                          label="Major / Field of Study"
                          fieldValue={majorOrField}
                          onSelectField={(f) => setMajorOrField(f)}
                          placeholder="e.g. Computer Science, Mechanical Engineering, Economics"
                          levelBadge="Bachelor's"
                        />

                        <HecUniversitySelect
                          label="Major University / Institution Name"
                          value={institution}
                          onChange={(uniName, uniId, isCust, details) => {
                            setInstitution(uniName);
                            setInstitutionId(uniId);
                            setIsCustomUni(Boolean(isCust));
                            setCustomUniDetails(details);
                          }}
                          placeholder="Select HEC university or institution..."
                          studentId={activeUser.id}
                          required
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                              Academic Year
                            </label>
                            <select
                              value={academicYear}
                              onChange={(e) => setAcademicYear(e.target.value)}
                              className="w-full h-[44px] px-3.5 bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA] text-[14px] focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] cursor-pointer"
                            >
                              {UNDERGRAD_BACHELORS_YEARS.map((yr) => (
                                <option key={yr} value={yr}>
                                  {yr}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                              Semester
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              {[
                                { id: 'semester_1', label: 'Semester 1' },
                                { id: 'semester_2', label: 'Semester 2' }
                              ].map((sem) => (
                                <button
                                  key={sem.id}
                                  type="button"
                                  onClick={() => setSemester(sem.id as AcademicSemester)}
                                  className={`h-[44px] px-2 text-center rounded-[10px] font-medium text-[14px] transition-colors cursor-pointer border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                                    semester === sem.id
                                      ? 'bg-[#38E1F2] text-[#04222A] border-[#38E1F2] font-semibold'
                                      : 'bg-[#162033] text-[#EEF3FA] border-white/[0.08] hover:border-white/[0.16]'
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

                    {educationLevel === 'masters' && (
                      <div className="p-4 bg-[#101826] border border-white/[0.08] rounded-[14px] space-y-4">
                        <div className="flex items-center gap-2 text-[#EEF3FA] text-[14px] font-semibold">
                          <Compass className="w-4 h-4 text-[#8C9BB3]" />
                          <span>Master's Program</span>
                        </div>

                        <FieldSlidingSelector
                          label="Major / Field of Study (Specialization)"
                          fieldValue={majorOrField}
                          onSelectField={(f) => setMajorOrField(f)}
                          placeholder="e.g. Artificial Intelligence, MBA, Data Science"
                          levelBadge="Master's"
                        />

                        <HecUniversitySelect
                          label="Major University / Institution Name"
                          value={institution}
                          onChange={(uniName, uniId, isCust, details) => {
                            setInstitution(uniName);
                            setInstitutionId(uniId);
                            setIsCustomUni(Boolean(isCust));
                            setCustomUniDetails(details);
                          }}
                          placeholder="Select HEC university or institution..."
                          studentId={activeUser.id}
                          required
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                              Academic Year
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              {MASTERS_YEARS.map((yr) => (
                                <button
                                  key={yr}
                                  type="button"
                                  onClick={() => setAcademicYear(yr)}
                                  className={`h-[44px] px-2 text-center rounded-[10px] font-medium text-[14px] transition-colors cursor-pointer border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                                    academicYear === yr
                                      ? 'bg-[#38E1F2] text-[#04222A] border-[#38E1F2] font-semibold'
                                      : 'bg-[#162033] text-[#EEF3FA] border-white/[0.08] hover:border-white/[0.16]'
                                  }`}
                                >
                                  {yr}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                              Semester
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              {[
                                { id: 'semester_1', label: 'Semester 1' },
                                { id: 'semester_2', label: 'Semester 2' }
                              ].map((sem) => (
                                <button
                                  key={sem.id}
                                  type="button"
                                  onClick={() => setSemester(sem.id as AcademicSemester)}
                                  className={`h-[44px] px-2 text-center rounded-[10px] font-medium text-[14px] transition-colors cursor-pointer border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                                    semester === sem.id
                                      ? 'bg-[#38E1F2] text-[#04222A] border-[#38E1F2] font-semibold'
                                      : 'bg-[#162033] text-[#EEF3FA] border-white/[0.08] hover:border-white/[0.16]'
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

                    {educationLevel === 'phd' && (
                      <div className="p-4 bg-[#101826] border border-white/[0.08] rounded-[14px] space-y-4">
                        <div className="flex items-center gap-2 text-[#EEF3FA] text-[14px] font-semibold">
                          <Award className="w-4 h-4 text-[#8C9BB3]" />
                          <span>PhD Program</span>
                        </div>

                        <FieldSlidingSelector
                          label="Major / Research Field"
                          fieldValue={majorOrField}
                          onSelectField={(f) => setMajorOrField(f)}
                          placeholder="e.g. Distributed Consensus, Quantum Photonics, Neurobiology"
                          levelBadge="Doctoral / PhD"
                        />

                        <HecUniversitySelect
                          label="Major University / Institution Name"
                          value={institution}
                          onChange={(uniName, uniId, isCust, details) => {
                            setInstitution(uniName);
                            setInstitutionId(uniId);
                            setIsCustomUni(Boolean(isCust));
                            setCustomUniDetails(details);
                          }}
                          placeholder="Select HEC doctoral university or institution..."
                          studentId={activeUser.id}
                          required
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                              Academic Year
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {PHD_YEARS.map((yr) => (
                                <button
                                  key={yr}
                                  type="button"
                                  onClick={() => setAcademicYear(yr)}
                                  className={`h-[44px] px-1 text-center rounded-[10px] font-medium text-[14px] transition-colors cursor-pointer border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                                    academicYear === yr
                                      ? 'bg-[#38E1F2] text-[#04222A] border-[#38E1F2] font-semibold'
                                      : 'bg-[#162033] text-[#EEF3FA] border-white/[0.08] hover:border-white/[0.16]'
                                  }`}
                                >
                                  {yr}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                              Semester
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              {[
                                { id: 'semester_1', label: 'Semester 1' },
                                { id: 'semester_2', label: 'Semester 2' }
                              ].map((sem) => (
                                <button
                                  key={sem.id}
                                  type="button"
                                  onClick={() => setSemester(sem.id as AcademicSemester)}
                                  className={`h-[44px] px-2 text-center rounded-[10px] font-medium text-[14px] transition-colors cursor-pointer border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                                    semester === sem.id
                                      ? 'bg-[#38E1F2] text-[#04222A] border-[#38E1F2] font-semibold'
                                      : 'bg-[#162033] text-[#EEF3FA] border-white/[0.08] hover:border-white/[0.16]'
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

                  <div className="flex items-center justify-end gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="w-full sm:w-auto h-[44px] px-6 text-[14px] font-semibold text-[#04222A] bg-[#38E1F2] hover:bg-[#38E1F2]/90 disabled:opacity-50 rounded-[10px] transition-colors cursor-pointer flex items-center justify-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isSaving ? 'Saving changes...' : 'Save changes'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* ========================================================
                  TAB 3: BACKGROUND FLARE & APPEARANCE
                  ======================================================== */}
              {activeTab === 'appearance' && (
                <div className="p-4 sm:p-5 bg-[#162033] border border-white/[0.08] rounded-[14px] space-y-4">
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                    <label className="text-[15px] font-semibold text-[#EEF3FA] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#8C9BB3]" />
                      <span>Atmospheric Background Flare</span>
                    </label>
                    <button
                      type="button"
                      onClick={onResetFlare}
                      className="h-[36px] text-[13px] text-[#8C9BB3] hover:text-[#EEF3FA] flex items-center gap-1.5 px-3 rounded-[8px] bg-[#101826] border border-white/[0.08] hover:border-white/[0.16] transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#8C9BB3]" />
                      <span>Reset Default</span>
                    </button>
                  </div>

                  {/* Lock / Unlock Toggle */}
                  <div className="p-4 bg-[#101826] border border-white/[0.08] rounded-[14px]">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 border border-white/[0.08] bg-[#162033] text-[#EEF3FA]">
                          {isFlareLocked ? (
                            <Lock className="w-4 h-4" />
                          ) : (
                            <Unlock className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-[#EEF3FA] text-[14px]">
                              {isFlareLocked
                                ? 'Flare Corner & Color: Locked'
                                : 'Flare Corner & Color: Dynamic'}
                            </span>
                            <span className="text-[13px] px-2.5 py-0.5 rounded-[8px] border border-white/[0.08] bg-[#162033] text-[#8C9BB3]">
                              {isFlareLocked ? 'Frozen at Latest' : 'Interactive'}
                            </span>
                          </div>
                          <p className="text-[13px] text-[#8C9BB3] mt-0.5">
                            {isFlareLocked
                              ? 'The flare is locked at its latest position and color.'
                              : 'Clicking anywhere dynamically glides the flare to that corner and cycles hues.'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleFlareLock?.(!isFlareLocked)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                          isFlareLocked ? 'bg-[#38E1F2]' : 'bg-white/20 hover:bg-white/30'
                        }`}
                        role="switch"
                        aria-checked={isFlareLocked}
                      >
                        <span
                          className={`pointer-events-none inline-flex items-center justify-center h-5 w-5 rounded-full bg-[#0A1019] shadow-md transition-transform duration-200 ${
                            isFlareLocked ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        >
                          {isFlareLocked ? (
                            <Lock className="w-3 h-3 text-[#38E1F2] stroke-[2.5]" />
                          ) : (
                            <Unlock className="w-3 h-3 text-[#EEF3FA] stroke-[2.5]" />
                          )}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Brightness Intensity Slider */}
                  <div className="p-4 bg-[#101826] border border-white/[0.08] rounded-[14px] space-y-3">
                    <div className="flex items-center justify-between text-[14px]">
                      <span className="font-medium text-[#EEF3FA] flex items-center gap-2">
                        <Sliders className="w-4 h-4 text-[#8C9BB3]" />
                        <span>Brightness Intensity</span>
                      </span>
                      <span className="num text-[13px] font-medium text-[#EEF3FA] bg-[#162033] px-2.5 py-0.5 rounded-[8px] border border-white/[0.08]">
                        {Math.round(rayBrightness * 100)}%
                      </span>
                    </div>

                    <div className="space-y-2">
                      <input
                        type="range"
                        min={0}
                        max={1.0}
                        step={0.05}
                        value={rayBrightness}
                        onChange={(e) => onChangeRayBrightness?.(parseFloat(e.target.value))}
                        className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-white/15 accent-[#38E1F2] focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2]"
                      />
                      <div className="grid grid-cols-2 sm:flex items-center justify-between gap-2 pt-0.5">
                        {[
                          { label: 'Subtle', pct: '25%', value: 0.25 },
                          { label: 'Default', pct: '50%', value: 0.5 },
                          { label: 'Balanced', pct: '75%', value: 0.75 },
                          { label: 'Bright', pct: '100%', value: 1.0 },
                        ].map((preset) => {
                          const isSelected = Math.abs(rayBrightness - preset.value) < 0.03;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => onChangeRayBrightness?.(preset.value)}
                              className={`flex-1 min-h-[36px] py-1.5 px-2.5 rounded-[8px] text-[13px] transition-colors cursor-pointer border text-center truncate focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                                isSelected
                                  ? 'bg-[#38E1F2] border-[#38E1F2] text-[#04222A] font-semibold'
                                  : 'bg-[#162033] border-white/[0.08] text-[#8C9BB3] hover:text-[#EEF3FA] hover:border-white/[0.16]'
                              }`}
                            >
                              {preset.label} (<span className="num">{preset.pct}</span>)
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Origin / Position Selector */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[14px]">
                      <span className="font-medium text-[#EEF3FA] flex items-center gap-2">
                        <Compass className="w-4 h-4 text-[#8C9BB3]" />
                        <span>Position / Origin</span>
                      </span>
                      <span className="text-[13px] text-[#8C9BB3] bg-[#101826] px-2.5 py-0.5 rounded-[8px] border border-white/[0.08]">
                        {rayOrigin}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {FLARE_ORIGIN_OPTIONS.map((opt) => {
                        const isSelected = rayOrigin === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => onChangeRayOrigin?.(opt.value)}
                            className={`min-h-[44px] py-2 px-3 rounded-[10px] text-[14px] font-medium border text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                              isSelected
                                ? 'bg-[#38E1F2] border-[#38E1F2] text-[#04222A] font-semibold'
                                : 'bg-[#101826] border-white/[0.08] text-[#8C9BB3] hover:text-[#EEF3FA] hover:border-white/[0.16]'
                            }`}
                          >
                            {isSelected && <Check className="w-4 h-4 text-[#04222A] shrink-0" />}
                            <span className="truncate">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Color Palette Swatches & Color Selection Grid */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[14px]">
                      <span className="font-medium text-[#EEF3FA] flex items-center gap-2">
                        <Palette className="w-4 h-4 text-[#8C9BB3]" />
                        <span>Color Tint</span>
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
                        <span className="text-[13px] text-[#8C9BB3] font-medium">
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
                                  onClick={() => onChangeRayColor?.(color.hex)}
                                  className={`min-h-[44px] p-2.5 rounded-[10px] text-[13px] font-medium border transition-colors cursor-pointer flex items-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                                    isSelected
                                      ? 'bg-[#162033] border-[#38E1F2] text-[#EEF3FA] font-semibold'
                                      : 'bg-[#101826] border-white/[0.08] text-[#8C9BB3] hover:text-[#EEF3FA] hover:border-white/[0.16]'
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
                              className={`min-h-[44px] p-2.5 rounded-[10px] text-[13px] font-medium border transition-colors cursor-pointer flex items-center justify-between gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                                isColorGridOpen || isCustomGridColor
                                  ? 'bg-[#162033] border-[#38E1F2] text-[#EEF3FA] font-semibold'
                                  : 'bg-[#101826] border-white/[0.08] text-[#8C9BB3] hover:text-[#EEF3FA] hover:border-white/[0.16]'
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
                            <div className="p-3.5 rounded-[10px] bg-[#101826] border border-white/[0.08] space-y-3">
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
                                      onClick={() => onChangeRayColor?.(swatch.hex)}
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

                              {/* Custom RGB Color Picker */}
                              <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
                                <span className="text-[13px] text-[#8C9BB3] font-medium truncate">
                                  Custom color picker
                                </span>
                                <label className="min-h-[36px] flex items-center gap-2 px-3 py-1 rounded-[8px] bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] cursor-pointer transition-colors shrink-0">
                                  <input
                                    type="color"
                                    value={
                                      rayColor.startsWith('#') && rayColor.length === 7
                                        ? rayColor
                                        : '#38E1F2'
                                    }
                                    onChange={(e) => onChangeRayColor?.(e.target.value)}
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
              )}

              {/* ========================================================
                  TAB 4: PRIVACY & PREFERENCES
                  ======================================================== */}
              {activeTab === 'account' && (
                <div className="space-y-4">
                  {/* Privacy & Study Preferences */}
                  <div className="p-4 sm:p-5 bg-[#162033] border border-white/[0.08] rounded-[14px] space-y-3">
                    <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                      <label className="text-[15px] font-semibold text-[#EEF3FA] flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#8C9BB3]" />
                        <span>Privacy & Contributor Preferences</span>
                      </label>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-3 p-3.5 rounded-[10px] bg-[#101826] border border-white/[0.08]">
                        <div>
                          <p className="text-[14px] font-semibold text-[#EEF3FA]">
                            Display Verified Student Badge on Uploads
                          </p>
                          <p className="text-[13px] text-[#8C9BB3]">
                            Shows your @handle and verified status on study materials you share
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !publicBadgeEnabled;
                            setPublicBadgeEnabled(next);
                            try {
                              localStorage.setItem(
                                'xeusar_pref_public_badge',
                                JSON.stringify(next)
                              );
                            } catch {}
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                            publicBadgeEnabled ? 'bg-[#38E1F2]' : 'bg-white/20'
                          }`}
                        >
                          <span
                            className={`inline-block h-5 w-5 rounded-full bg-[#0A1019] transition-transform ${
                              publicBadgeEnabled ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-3 p-3.5 rounded-[10px] bg-[#101826] border border-white/[0.08]">
                        <div>
                          <p className="text-[14px] font-semibold text-[#EEF3FA]">
                            Show University & Program Affiliation
                          </p>
                          <p className="text-[13px] text-[#8C9BB3]">
                            Displays your institution and degree tier alongside your profile
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !showUniOnNotes;
                            setShowUniOnNotes(next);
                            try {
                              localStorage.setItem('xeusar_pref_uni_badge', JSON.stringify(next));
                            } catch {}
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                            showUniOnNotes ? 'bg-[#38E1F2]' : 'bg-white/20'
                          }`}
                        >
                          <span
                            className={`inline-block h-5 w-5 rounded-full bg-[#0A1019] transition-transform ${
                              showUniOnNotes ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Mobile Sign Out Button */}
                  <div className="md:hidden pt-1 pb-2">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full h-[44px] px-4 rounded-[10px] text-[14px] font-semibold text-red-200 bg-red-500/10 hover:bg-red-500/15 border border-red-500/30 flex items-center justify-center gap-2 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out of Session</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
      </div>
    </div>
  );
};
