import { StudyNote } from '../types/index.ts';
import { MATERIAL_TYPE_LABELS, SUBJECT_OPTIONS } from '../data/seedData.ts';

export const DEFAULT_PRODUCTION_SITE_URL = 'https://xeusar.online';

export const RESERVED_PRIVATE_PREFIXES = [
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/profile-setup',
  '/profile',
  '/explore',
  '/program',
  '/university',
  '/forum',
  '/api',
  '/.well-known'
];

export function slugifySegment(value: string | null | undefined, fallback = 'item'): string {
  if (!value || typeof value !== 'string') return fallback;
  const normalized = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  return normalized || fallback;
}

export function isNoteIndexable(note: Partial<StudyNote> | null | undefined): boolean {
  if (!note || !note.id) return false;
  if (note.isRestricted === true) return false;
  if (note.visibility === 'private') return false;
  if (note.isUnsynced === true) return false;
  return true;
}

export function getResourcePath(
  note: Pick<StudyNote, 'id' | 'title' | 'courseCode' | 'courseName' | 'subject'>
): string {
  const safeId = encodeURIComponent(String(note.id).trim());
  const parts = [note.title, note.courseCode || note.courseName, note.subject]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(' ');
  const slug = slugifySegment(parts, 'study-resource').slice(0, 80);
  return `/resources/${slug}--${safeId}`;
}

export function parseResourceIdFromPath(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, '');
  const match = clean.match(/^\/(?:resources|resource|notes)\/([^/]+)$/i);
  if (!match) return null;
  const rawSegment = decodeURIComponent(match[1]).trim();
  if (!rawSegment) return null;

  const doubleDashIdx = rawSegment.lastIndexOf('--');
  if (doubleDashIdx !== -1) {
    const extracted = rawSegment.slice(doubleDashIdx + 2).trim();
    return extracted || null;
  }
  return rawSegment;
}

export function getSubjectSlug(subject: string): string {
  return slugifySegment(subject, 'general');
}

export function getSubjectPath(subject: string): string {
  if (!subject || subject.toLowerCase() === 'all subjects' || subject === 'all') {
    return '/library';
  }
  return `/subject/${getSubjectSlug(subject)}`;
}

export function resolveSubjectFromSlug(
  slug: string,
  extraSubjects: string[] = []
): string | null {
  const cleanSlug = slugifySegment(slug, '');
  if (!cleanSlug) return null;

  const candidates = [
    ...SUBJECT_OPTIONS.filter((s) => s !== 'All Subjects'),
    'English',
    ...extraSubjects
  ];

  for (const candidate of candidates) {
    if (getSubjectSlug(candidate) === cleanSlug) {
      return candidate;
    }
  }

  // Fallback human-readable Title Case conversion for dynamic custom subjects
  return cleanSlug
    .split('-')
    .filter(Boolean)
    .map((word) => (word === 'ai' ? 'AI' : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

export function parseSubjectFromPath(
  pathname: string,
  extraSubjects: string[] = []
): string | null {
  const clean = pathname.replace(/\/+$/, '');
  const match = clean.match(/^\/subject\/([^/]+)$/i);
  if (!match) return null;
  return resolveSubjectFromSlug(decodeURIComponent(match[1]), extraSubjects);
}

export function getMaterialTypeLabel(materialType?: string): string {
  if (!materialType) return 'Study Resource';
  if (materialType === 'past_exam') return 'Past Papers';
  return MATERIAL_TYPE_LABELS[materialType]?.label || materialType;
}

export function getSiteBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return DEFAULT_PRODUCTION_SITE_URL;
}
