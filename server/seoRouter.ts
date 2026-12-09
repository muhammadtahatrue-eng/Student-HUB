import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { resolvePublicServerUrl } from './connectorAuth.ts';

const DEFAULT_PRODUCTION_SITE_URL = 'https://xeusar.online';
const DEFAULT_SUPABASE_URL = 'https://mfyngivzwyjgcnzhodud.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_Bpa3IEI_19hEqC5dwM6QiQ_VCMRlSfn';

const CURATED_SUBJECTS = [
  'Computer Science',
  'Mathematics',
  'English',
  'Physics',
  'Engineering',
  'Chemistry',
  'Data Science & AI',
  'Economics',
  'Social Sciences'
];

const PRIVATE_NOINDEX_PREFIXES = [
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/profile',
  '/profile-setup',
  '/explore',
  '/program',
  '/university',
  '/forum'
];

interface PublicNoteSeoRow {
  id: string;
  title: string;
  description?: string;
  subject?: string;
  course_code?: string;
  course_name?: string;
  program_name?: string;
  material_type?: string;
  note_type?: string;
  is_restricted?: boolean;
  is_public?: boolean;
  visibility?: string;
  status?: string;
  moderation_status?: string;
  created_at?: string;
  updated_at?: string;
}

let cachedPublicNotes: PublicNoteSeoRow[] = [];
let cacheTimestamp = 0;
const SITEMAP_CACHE_TTL_MS = 5 * 60 * 1000;

function slugifySegment(value: string | null | undefined, fallback = 'item'): string {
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

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeJsonForHtmlScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3).trimEnd()}...`;
}

function isPublicRow(row: PublicNoteSeoRow | null | undefined): boolean {
  if (!row || !row.id) return false;
  if (row.is_restricted === true) return false;
  if (row.is_public === false) return false;
  if (String(row.visibility || '').toLowerCase() === 'private') return false;
  if (String(row.status || '').toLowerCase() === 'removed') return false;
  if (String(row.moderation_status || '').toLowerCase() === 'removed') return false;
  return true;
}

function buildResourcePath(row: PublicNoteSeoRow): string {
  const safeId = encodeURIComponent(String(row.id).trim());
  const parts = [row.title, row.course_code || row.course_name, row.subject]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(' ');
  const slug = slugifySegment(parts, 'study-resource').slice(0, 80);
  return `/resources/${slug}--${safeId}`;
}

function getSupabasePublicCredentials(): { url: string; key: string } {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL
  )
    .trim()
    .replace(/\/+$/, '');
  const key = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    DEFAULT_SUPABASE_ANON_KEY
  ).trim();
  return { url, key };
}

async function fetchPublicNotesCached(): Promise<PublicNoteSeoRow[]> {
  const now = Date.now();
  if (now - cacheTimestamp < SITEMAP_CACHE_TTL_MS && cachedPublicNotes.length > 0) {
    return cachedPublicNotes;
  }

  const { url, key } = getSupabasePublicCredentials();
  if (!url || !key) return cachedPublicNotes;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const endpoint = `${url}/rest/v1/study_notes?select=id,title,description,subject,course_code,course_name,program_name,material_type,note_type,is_restricted,visibility,status,moderation_status,created_at,updated_at&order=created_at.desc&limit=1000`;
    const res = await fetch(endpoint, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: 'application/json'
      },
      signal: controller.signal
    });
    if (!res.ok) return cachedPublicNotes;
    const rows = (await res.json()) as PublicNoteSeoRow[];
    if (Array.isArray(rows)) {
      cachedPublicNotes = rows.filter(isPublicRow);
      cacheTimestamp = now;
    }
    return cachedPublicNotes;
  } catch {
    return cachedPublicNotes;
  } finally {
    clearTimeout(timer);
  }
}

function resolveSiteUrl(req: Request): string {
  const explicit = (process.env.SITE_URL || process.env.PUBLIC_SITE_URL || '').trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  const detected = resolvePublicServerUrl(req);
  if (
    !detected ||
    detected.includes('localhost') ||
    detected.includes('127.0.0.1') ||
    detected.includes('.run.app')
  ) {
    return DEFAULT_PRODUCTION_SITE_URL;
  }
  return detected;
}

function formatMaterialLabel(rawType?: string): string {
  switch (rawType) {
    case 'past_exam':
      return 'Past Papers';
    case 'lecture_notes':
      return 'Lecture Notes';
    case 'study_guide':
      return 'Study Guide';
    case 'cheat_sheet':
      return 'Cheat Sheet';
    case 'lab_manual':
      return 'Lab Manual';
    case 'assignment_solution':
      return 'Assignment Solution';
    default:
      return 'Study Material';
  }
}

function resolveSubjectDisplayFromSlug(slug: string, rows: PublicNoteSeoRow[]): string {
  const cleanSlug = slugifySegment(slug, '');
  const candidates = new Set(CURATED_SUBJECTS);
  for (const row of rows) {
    if (row.subject?.trim()) candidates.add(row.subject.trim());
  }
  for (const candidate of candidates) {
    if (slugifySegment(candidate) === cleanSlug) {
      return candidate;
    }
  }
  return cleanSlug
    .split('-')
    .filter(Boolean)
    .map((w) => (w === 'ai' ? 'AI' : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

function parseResourceId(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, '');
  const match = clean.match(/^\/(?:resources|resource|notes)\/([^/]+)$/i);
  if (!match) return null;
  const rawSegment = decodeURIComponent(match[1]).trim();
  if (!rawSegment) return null;
  const idx = rawSegment.lastIndexOf('--');
  return idx !== -1 ? rawSegment.slice(idx + 2).trim() || null : rawSegment;
}

function injectHeadMetadata(
  htmlTemplate: string,
  meta: {
    title: string;
    description: string;
    canonicalUrl: string;
    ogType: 'website' | 'article';
    robots: string;
    jsonLd?: unknown;
  }
): string {
  const safeTitle = escapeHtml(meta.title);
  const safeDesc = escapeHtml(truncateText(meta.description, 160));
  const safeUrl = escapeHtml(meta.canonicalUrl);
  const safeRobots = escapeHtml(meta.robots);

  let html = htmlTemplate;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);

  const replaceOrInsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
    const regex = new RegExp(`<meta\\s+[^>]*${attr}=["']${key}["'][^>]*>`, 'i');
    const tag = `<meta ${attr}="${key}" content="${content}" />`;
    if (regex.test(html)) {
      html = html.replace(regex, tag);
    } else {
      html = html.replace('</head>', `  ${tag}\n</head>`);
    }
  };

  replaceOrInsertMeta('name', 'description', safeDesc);
  replaceOrInsertMeta('name', 'robots', safeRobots);
  replaceOrInsertMeta('property', 'og:type', meta.ogType);
  replaceOrInsertMeta('property', 'og:title', safeTitle);
  replaceOrInsertMeta('property', 'og:description', safeDesc);
  replaceOrInsertMeta('property', 'og:url', safeUrl);
  replaceOrInsertMeta('name', 'twitter:title', safeTitle);
  replaceOrInsertMeta('name', 'twitter:description', safeDesc);

  const canonicalRegex = /<link\s+[^>]*rel=["']canonical["'][^>]*>/i;
  const canonicalTag = `<link rel="canonical" href="${safeUrl}" />`;
  if (canonicalRegex.test(html)) {
    html = html.replace(canonicalRegex, canonicalTag);
  } else {
    html = html.replace('</head>', `  ${canonicalTag}\n</head>`);
  }

  if (meta.jsonLd) {
    const ldTag = `<script id="xeusar-seo-jsonld" type="application/ld+json">${safeJsonForHtmlScript(
      meta.jsonLd
    )}</script>`;
    html = html.replace('</head>', `  ${ldTag}\n</head>`);
  }

  return html;
}

export function buildSeoRouter(distIndexPath: string) {
  const router = express.Router();

  router.get('/robots.txt', (req: Request, res: Response) => {
    const siteUrl = resolveSiteUrl(req).replace(/\/+$/, '');
    const body = [
      'User-agent: *',
      'Allow: /',
      ...PRIVATE_NOINDEX_PREFIXES.map((p) => `Disallow: ${p}`),
      'Disallow: /api/',
      'Disallow: /.well-known/',
      '',
      `Sitemap: ${siteUrl}/sitemap.xml`,
      ''
    ].join('\n');

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(body);
  });

  router.get('/sitemap.xml', async (req: Request, res: Response) => {
    const siteUrl = resolveSiteUrl(req).replace(/\/+$/, '');
    const rows = await fetchPublicNotesCached();
    const today = new Date().toISOString().split('T')[0];

    const urlMap = new Map<string, { loc: string; lastmod: string; changefreq: string; priority: string }>();
    const addUrl = (routePath: string, changefreq: string, priority: string, lastmod?: string) => {
      const normalized = routePath === '/' ? '/' : routePath.replace(/\/+$/, '');
      const loc = `${siteUrl}${normalized}`;
      if (urlMap.has(loc)) return;
      urlMap.set(loc, {
        loc,
        lastmod: lastmod ? String(lastmod).slice(0, 10) : today,
        changefreq,
        priority
      });
    };

    addUrl('/', 'daily', '1.0');
    addUrl('/library', 'daily', '0.9');
    addUrl('/past-papers', 'daily', '0.9');
    addUrl('/products', 'monthly', '0.6');
    addUrl('/about', 'monthly', '0.6');
    addUrl('/faq', 'monthly', '0.5');
    addUrl('/terms', 'yearly', '0.4');
    addUrl('/copyright', 'yearly', '0.4');
    addUrl('/privacy', 'yearly', '0.4');

    const subjects = new Set(CURATED_SUBJECTS);
    for (const row of rows) {
      if (row.subject?.trim()) subjects.add(row.subject.trim());
    }
    for (const subject of subjects) {
      addUrl(`/subject/${slugifySegment(subject)}`, 'daily', '0.8');
    }

    for (const row of rows) {
      if (!isPublicRow(row)) continue;
      addUrl(buildResourcePath(row), 'weekly', '0.85', row.updated_at || row.created_at);
    }

    const xmlEntries = Array.from(urlMap.values())
      .map(
        (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${escapeXml(u.changefreq)}</changefreq>
    <priority>${escapeXml(u.priority)}</priority>
  </url>`
      )
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlEntries}
</urlset>
`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).send(xml);
  });

  // SSR SEO meta & structured data injection for SPA page routes
  router.get('*', async (req: Request, res: Response, next) => {
    const reqPath = req.path || '/';
    if (
      reqPath.startsWith('/api/') ||
      reqPath.startsWith('/.well-known/') ||
      /\.[a-zA-Z0-9]{2,8}$/.test(reqPath)
    ) {
      next();
      return;
    }

    if (!fs.existsSync(distIndexPath)) {
      next();
      return;
    }

    const siteUrl = resolveSiteUrl(req).replace(/\/+$/, '');
    const normalizedPath = reqPath === '/' ? '/' : reqPath.replace(/\/+$/, '');
    const template = fs.readFileSync(distIndexPath, 'utf8');

    // Private / auth / restricted SPA routes: always emit noindex, nofollow
    if (PRIVATE_NOINDEX_PREFIXES.some((prefix) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`))) {
      const html = injectHeadMetadata(template, {
        title: 'Xeusar Workspace',
        description: 'Sign in or manage your private Xeusar academic workspace.',
        canonicalUrl: `${siteUrl}${normalizedPath}`,
        ogType: 'website',
        robots: 'noindex, nofollow'
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(html);
      return;
    }

    const rows = await fetchPublicNotesCached();
    const resourceId = parseResourceId(normalizedPath);
    if (resourceId) {
      const matched = rows.find((r) => String(r.id) === resourceId || String(r.id) === decodeURIComponent(resourceId));
      if (!matched || !isPublicRow(matched)) {
        const html = injectHeadMetadata(template, {
          title: 'Study Resource Unavailable | Xeusar',
          description: 'This study document is unavailable or restricted from public indexing.',
          canonicalUrl: `${siteUrl}${normalizedPath}`,
          ogType: 'website',
          robots: 'noindex, nofollow'
        });
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.status(200).send(html);
        return;
      }

      const categoryLabel = formatMaterialLabel(matched.note_type || matched.material_type);
      const subjectLabel = matched.subject || 'Academic Studies';
      const canonicalPath = buildResourcePath(matched);
      const canonicalUrl = `${siteUrl}${canonicalPath}`;
      const title = `${truncateText(matched.title, 58)} – ${subjectLabel} ${categoryLabel} | Xeusar`;
      const description =
        matched.description?.trim() ||
        `${matched.title} — ${categoryLabel} for ${subjectLabel}${
          matched.program_name ? ` (${matched.program_name})` : ''
        } on Xeusar.`;

      const html = injectHeadMetadata(template, {
        title,
        description,
        canonicalUrl,
        ogType: 'article',
        robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'LearningResource',
          name: matched.title,
          description: truncateText(description, 240),
          url: canonicalUrl,
          learningResourceType: categoryLabel,
          about: [subjectLabel, matched.course_name, matched.course_code].filter(Boolean),
          datePublished: matched.created_at,
          dateModified: matched.updated_at || matched.created_at,
          isAccessibleForFree: true
        }
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(html);
      return;
    }

    const subjectMatch = normalizedPath.match(/^\/subject\/([^/]+)$/i);
    if (subjectMatch) {
      const subjectName = resolveSubjectDisplayFromSlug(decodeURIComponent(subjectMatch[1]), rows);
      const canonicalUrl = `${siteUrl}/subject/${slugifySegment(subjectName)}`;
      const html = injectHeadMetadata(template, {
        title: `${subjectName} Notes & Past Papers | Xeusar`,
        description: `Browse and download ${subjectName} lecture notes, NET-1 & university past papers, and revision sheets on Xeusar.`,
        canonicalUrl,
        ogType: 'website',
        robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(html);
      return;
    }

    if (normalizedPath === '/past-papers') {
      const html = injectHeadMetadata(template, {
        title: 'Past Papers & Entrance Exam Archive (NET-1, Finals) | Xeusar',
        description:
          'Browse and download solved and unsolved past papers including NET-1, Mathematics, English, and university exam archives on Xeusar.',
        canonicalUrl: `${siteUrl}/past-papers`,
        ogType: 'website',
        robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(html);
      return;
    }

    if (normalizedPath === '/library' || normalizedPath === '/browse') {
      const html = injectHeadMetadata(template, {
        title: 'Study Library – Lecture Notes & Past Papers | Xeusar',
        description:
          'Browse, search, and download verified PDF lecture notes, past papers, cheat sheets, and lab manuals across subjects on Xeusar.',
        canonicalUrl: `${siteUrl}/library`,
        ogType: 'website',
        robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(html);
      return;
    }

    next();
  });

  return router;
}
