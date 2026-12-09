import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_SITE_URL = 'https://xeusar.online';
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

export function slugifySegment(value, fallback = 'item') {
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

export function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function isPublicIndexableRow(row) {
  if (!row || !row.id) return false;
  if (row.is_restricted === true) return false;
  if (row.is_public === false) return false;
  if (String(row.visibility || '').toLowerCase() === 'private') return false;
  if (String(row.status || '').toLowerCase() === 'removed') return false;
  if (String(row.moderation_status || '').toLowerCase() === 'removed') return false;
  return true;
}

export function buildResourcePathFromRow(row) {
  const safeId = encodeURIComponent(String(row.id).trim());
  const parts = [row.title, row.course_code || row.course_name, row.subject]
    .filter((v) => typeof v === 'string' && v.trim().length > 0)
    .join(' ');
  const slug = slugifySegment(parts, 'study-resource').slice(0, 80);
  return `/resources/${slug}--${safeId}`;
}

export async function fetchPublicNotesForSitemap({
  supabaseUrl,
  supabaseKey,
  timeoutMs = 6000
} = {}) {
  const resolvedUrl = (
    supabaseUrl ||
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL
  )
    .trim()
    .replace(/\/+$/, '');

  const resolvedKey = (
    supabaseKey ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    DEFAULT_SUPABASE_ANON_KEY
  ).trim();

  if (!resolvedUrl || !resolvedKey) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `${resolvedUrl}/rest/v1/study_notes?select=id,title,subject,course_code,material_type,is_restricted,visibility,status,moderation_status,created_at,updated_at&order=created_at.desc&limit=1000`;
    const response = await fetch(endpoint, {
      headers: {
        apikey: resolvedKey,
        Authorization: `Bearer ${resolvedKey}`,
        Accept: 'application/json'
      },
      signal: controller.signal
    });

    if (!response.ok) {
      return [];
    }

    const rows = await response.json();
    if (!Array.isArray(rows)) return [];
    return rows.filter(isPublicIndexableRow);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export function buildRobotsTxt(siteUrl = DEFAULT_SITE_URL) {
  const cleanSiteUrl = String(siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /login',
    'Disallow: /signup',
    'Disallow: /forgot-password',
    'Disallow: /reset-password',
    'Disallow: /profile',
    'Disallow: /profile-setup',
    'Disallow: /explore',
    'Disallow: /program',
    'Disallow: /university',
    'Disallow: /forum',
    'Disallow: /api/',
    'Disallow: /.well-known/',
    '',
    `Sitemap: ${cleanSiteUrl}/sitemap.xml`,
    ''
  ].join('\n');
}

export function buildSitemapXml(rows = [], siteUrl = DEFAULT_SITE_URL) {
  const baseUrl = String(siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  const nowIso = new Date().toISOString().split('T')[0];

  const entries = new Map();
  const addEntry = (routePath, { changefreq = 'weekly', priority = '0.7', lastmod } = {}) => {
    const normalizedPath = routePath === '/' ? '/' : routePath.replace(/\/+$/, '');
    const fullUrl = `${baseUrl}${normalizedPath}`;
    if (entries.has(fullUrl)) return;
    entries.set(fullUrl, {
      loc: fullUrl,
      lastmod: lastmod ? String(lastmod).slice(0, 10) : nowIso,
      changefreq,
      priority
    });
  };

  // Core public landing & browse routes
  addEntry('/', { changefreq: 'daily', priority: '1.0' });
  addEntry('/library', { changefreq: 'daily', priority: '0.9' });
  addEntry('/past-papers', { changefreq: 'daily', priority: '0.9' });
  addEntry('/products', { changefreq: 'monthly', priority: '0.6' });
  addEntry('/about', { changefreq: 'monthly', priority: '0.6' });
  addEntry('/faq', { changefreq: 'monthly', priority: '0.5' });
  addEntry('/terms', { changefreq: 'yearly', priority: '0.4' });
  addEntry('/copyright', { changefreq: 'yearly', priority: '0.4' });
  addEntry('/privacy', { changefreq: 'yearly', priority: '0.4' });

  // Subject hub pages (curated + discovered from public notes)
  const subjectSet = new Set(CURATED_SUBJECTS);
  for (const row of rows) {
    if (row.subject && typeof row.subject === 'string' && row.subject.trim()) {
      subjectSet.add(row.subject.trim());
    }
  }
  for (const subject of subjectSet) {
    addEntry(`/subject/${slugifySegment(subject)}`, {
      changefreq: 'daily',
      priority: '0.8'
    });
  }

  // Permitted public study resources
  for (const row of rows) {
    if (!isPublicIndexableRow(row)) continue;
    addEntry(buildResourcePathFromRow(row), {
      changefreq: 'weekly',
      priority: '0.85',
      lastmod: row.updated_at || row.created_at || nowIso
    });
  }

  const urlNodes = Array.from(entries.values())
    .map(
      (item) => `  <url>
    <loc>${escapeXml(item.loc)}</loc>
    <lastmod>${escapeXml(item.lastmod)}</lastmod>
    <changefreq>${escapeXml(item.changefreq)}</changefreq>
    <priority>${escapeXml(item.priority)}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes}
</urlset>
`;
}

export async function generateSeoAssets(targetDir = path.resolve('dist')) {
  const siteUrl = (
    process.env.SITE_URL ||
    process.env.PUBLIC_SITE_URL ||
    DEFAULT_SITE_URL
  )
    .trim()
    .replace(/\/+$/, '');

  const publicRows = await fetchPublicNotesForSitemap();
  const sitemapXml = buildSitemapXml(publicRows, siteUrl);
  const robotsTxt = buildRobotsTxt(siteUrl);

  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  fs.writeFileSync(path.join(targetDir, 'sitemap.xml'), sitemapXml, 'utf8');
  fs.writeFileSync(path.join(targetDir, 'robots.txt'), robotsTxt, 'utf8');

  console.log(
    `✓ Generated sitemap.xml (${publicRows.length} public study resources) and robots.txt in ${targetDir}`
  );
  return { count: publicRows.length, targetDir };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  generateSeoAssets().catch((err) => {
    console.warn('SEO asset generation warning:', err?.message || err);
  });
}
