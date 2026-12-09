import { StudyNote } from '../types/index.ts';
import { SUBJECT_OPTIONS } from '../data/seedData.ts';
import { getNoteCourseCategory } from './resourceService.ts';

export const DEFAULT_PRODUCTION_SITE_URL = 'https://xeusar.online';

export const RESERVED_PRIVATE_PREFIXES = [
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/profile',
  '/profile-setup',
  '/explore',
  '/program',
  '/university',
  '/forum',
  '/api',
  '/.well-known'
] as const;

export function getPublicOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin;
    if (
      origin.includes('localhost') ||
      origin.includes('127.0.0.1') ||
      origin.includes('xeusar.online')
    ) {
      return origin.replace(/\/+$/, '');
    }
  }
  return DEFAULT_PRODUCTION_SITE_URL;
}

export function slugifySegment(value: string, maxLength = 72): string {
  const cleaned = String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleaned) return 'resource';
  return cleaned.slice(0, maxLength).replace(/-+$/g, '') || 'resource';
}

export function getResourcePath(note: Pick<StudyNote, 'id' | 'title' | 'courseCode'>): string {
  const titleSlug = slugifySegment(note.title || note.courseCode || 'study-material');
  const encodedId = encodeURIComponent(String(note.id));
  return `/resources/${titleSlug}--${encodedId}`;
}

export function parseResourceIdFromPath(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, '');
  if (!clean.startsWith('/resources/')) return null;
  const segment = clean.slice('/resources/'.length);
  if (!segment) return null;
  const separatorIdx = segment.lastIndexOf('--');
  const rawId = separatorIdx !== -1 ? segment.slice(separatorIdx + 2) : segment;
  try {
    return decodeURIComponent(rawId).trim() || null;
  } catch {
    return rawId.trim() || null;
  }
}

export function getSubjectPath(subject: string): string {
  const trimmed = String(subject || '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'all' || trimmed.toLowerCase() === 'all subjects') {
    return '/library';
  }
  return `/subject/${slugifySegment(trimmed, 48)}`;
}

export function getKnownSubjectCandidates(extraSubjects: string[] = []): string[] {
  const seen = new Map<string, string>();
  const add = (label: string) => {
    const clean = String(label || '').trim();
    if (!clean || clean.toLowerCase() === 'all subjects' || clean.toLowerCase() === 'all') return;
    const slug = slugifySegment(clean, 48);
    if (!seen.has(slug)) {
      seen.set(slug, clean);
    }
  };

  SUBJECT_OPTIONS.forEach(add);
  add('English');
  add('Engineering');
  add('Computer Science');
  add('Mathematics');
  add('Physics');
  add('Chemistry');
  extraSubjects.forEach(add);
  return Array.from(seen.values());
}

export function parseSubjectFromPath(
  pathname: string,
  knownSubjects: string[] = []
): string | null {
  const clean = pathname.replace(/\/+$/, '');
  if (!clean.startsWith('/subject/')) return null;
  const slug = clean.slice('/subject/'.length).toLowerCase();
  if (!slug) return null;

  const candidates = getKnownSubjectCandidates(knownSubjects);
  const direct = candidates.find(item => slugifySegment(item, 48) === slug);
  if (direct) return direct;

  return slug
    .split('-')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function isNoteIndexable(note: StudyNote | null | undefined): boolean {
  if (!note || !note.id) return false;
  if (note.isRestricted) return false;
  if (String(note.visibility || '').toLowerCase() === 'private') return false;
  if (note.isUnsynced) return false;
  if (note.id.startsWith('seed-')) return false;
  return true;
}

export function getNoteSubjectLabel(note: StudyNote): string {
  return getNoteCourseCategory(note) || note.subject || 'General Study';
}
