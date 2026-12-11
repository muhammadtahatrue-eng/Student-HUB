import fs from 'fs';
import path from 'path';

const DEFAULT_SITE_URL = 'https://xeusar.online';
const DEFAULT_SUPABASE_URL = 'https://mfyngivzwyjgcnzhodud.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_Bpa3IEI_19hEqC5dwM6QiQ_VCMRlSfn';

const BASE_SUBJECTS = [
  'Mathematics',
  'English',
  'Computer Science',
  'Engineering',
  'Data Science & AI',
  'Physics',
  'Chemistry',
  'Biology',
  'Economics',
  'Business & Management',
  'Psychology',
  'History',
  'Philosophy'
];

function slugifySegment(value, maxLength = 72) {
  const cleaned = String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleaned) return 'resource';
  return cleaned.slice(0, maxLength).replace(/-+$/g, '') || 'resource';
}

function escapeXml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatLastMod(rawDate) {
  if (!rawDate) return null;
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().split('T')[0];
}

function isPublicIndexableRow(row) {
  if (!row || !row.id) return false;
  if (row.is_restricted === true) return false;
  if (row.is_public === false) return false;
  if (String(row.visibility || '').toLowerCase() === 'private') return false;
  if (row.status === 'removed' || row.moderation_status === 'removed') return false;
  return true;
}

function isValidHttpUrl(urlString) {
  if (!urlString || typeof urlString !== 'string') return false;
  const trimmed = urlString.trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    return false;
  }
  if (
    trimmed.includes('your-project') ||
    trimmed.includes('xyzcompany') ||
    trimmed.includes('example.com')
  ) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return Boolean(parsed.hostname && (parsed.protocol === 'http:' || parsed.protocol === 'https:'));
  } catch {
    return false;
  }
}

async function fetchPublicStudyNotes() {
  const envUrl = String(process.env.VITE_SUPABASE_URL || '').trim();
  const envKey = String(process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const hasValidEnv =
    isValidHttpUrl(envUrl) && Boolean(envKey) && envKey !== 'your-anon-key';
  const supabaseUrl = (hasValidEnv ? envUrl : DEFAULT_SUPABASE_URL).replace(/\/+$/, '');
  const supabaseKey = hasValidEnv ? envKey : DEFAULT_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const endpoint = `${supabaseUrl}/rest/v1/study_notes?select=id,title,subject,course_code,material_type,note_type,is_restricted,is_public,visibility,status,moderation_status,created_at,updated_at&order=created_at.desc&limit=2000`;
    const response = await fetch(endpoint, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        Accept: 'application/json'
      },
      signal: controller.signal
    });

    if (!response.ok) {
      console.warn(`! Sitemap Supabase fetch returned HTTP ${response.status}; using static routes only.`);
      return [];
    }

    const rows = await response.json();
    if (!Array.isArray(rows)) return [];
    return rows.filter(isPublicIndexableRow);
  } catch (err) {
    console.warn(`! Sitemap Supabase fetch skipped (${err?.message || 'network unavailable'}).`);
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function generateSeoAssets(outputDirs = ['dist']) {
  const siteUrl = (process.env.SITE_URL || process.env.PUBLIC_SITE_URL || DEFAULT_SITE_URL).replace(
    /\/+$/,
    ''
  );
  const publicRows = await fetchPublicStudyNotes();

  const entries = new Map();
  const addEntry = (urlPath, opts = {}) => {
    const cleanPath = urlPath.startsWith('/') ? urlPath : `/${urlPath}`;
    const fullUrl = `${siteUrl}${cleanPath === '/' ? '/' : cleanPath}`;
    if (!entries.has(fullUrl)) {
      entries.set(fullUrl, {
        loc: fullUrl,
        lastmod: opts.lastmod || null,
        changefreq: opts.changefreq || 'weekly',
        priority: opts.priority || '0.7'
      });
    }
  };

  // Core public landing & catalog routes
  addEntry('/', { changefreq: 'daily', priority: '1.0' });
  addEntry('/library', { changefreq: 'daily', priority: '0.9' });
  addEntry('/past-papers', { changefreq: 'daily', priority: '0.9' });
  addEntry('/apps', { changefreq: 'weekly', priority: '0.8' });
  addEntry('/apps/pdf-editor', { changefreq: 'weekly', priority: '0.8' });
  addEntry('/about', { changefreq: 'monthly', priority: '0.6' });
  addEntry('/faq', { changefreq: 'monthly', priority: '0.6' });
  addEntry('/products', { changefreq: 'monthly', priority: '0.6' });
  addEntry('/privacy', { changefreq: 'yearly', priority: '0.4' });
  addEntry('/terms', { changefreq: 'yearly', priority: '0.4' });
  addEntry('/copyright', { changefreq: 'yearly', priority: '0.4' });
  addEntry('/contact', { changefreq: 'yearly', priority: '0.4' });

  // Subject routes (seeded subjects + real database subjects)
  const subjectNames = new Set(BASE_SUBJECTS);
  publicRows.forEach(row => {
    if (row.subject && String(row.subject).trim()) {
      subjectNames.add(String(row.subject).trim());
    }
  });
  subjectNames.forEach(subject => {
    const slug = slugifySegment(subject, 48);
    if (slug && slug !== 'resource') {
      addEntry(`/subject/${slug}`, { changefreq: 'weekly', priority: '0.8' });
    }
  });

  // Individual public resource routes
  publicRows.forEach(row => {
    const titleSlug = slugifySegment(row.title || row.course_code || 'study-material', 72);
    const encodedId = encodeURIComponent(String(row.id));
    addEntry(`/resources/${titleSlug}--${encodedId}`, {
      lastmod: formatLastMod(row.updated_at || row.created_at),
      changefreq: 'weekly',
      priority: '0.8'
    });
  });

  const urlNodes = Array.from(entries.values())
    .map(entry => {
      const lines = ['  <url>', `    <loc>${escapeXml(entry.loc)}</loc>`];
      if (entry.lastmod) {
        lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
      }
      if (entry.changefreq) {
        lines.push(`    <changefreq>${escapeXml(entry.changefreq)}</changefreq>`);
      }
      if (entry.priority) {
        lines.push(`    <priority>${escapeXml(entry.priority)}</priority>`);
      }
      lines.push('  </url>');
      return lines.join('\n');
    })
    .join('\n');

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlNodes}\n</urlset>\n`;

  const robotsTxt = [
    'User-agent: *',
    'Allow: /',
    'Allow: /library',
    'Allow: /past-papers',
    'Allow: /apps',
    'Allow: /subject/',
    'Allow: /resources/',
    'Allow: /about',
    'Allow: /faq',
    'Allow: /terms',
    'Allow: /copyright',
    'Allow: /privacy',
    'Allow: /products',
    '',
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
    `Sitemap: ${siteUrl}/sitemap.xml`,
    ''
  ].join('\n');

  outputDirs.forEach(dir => {
    const absDir = path.resolve(dir);
    if (!fs.existsSync(absDir)) {
      fs.mkdirSync(absDir, { recursive: true });
    }
    fs.writeFileSync(path.join(absDir, 'sitemap.xml'), sitemapXml, 'utf8');
    fs.writeFileSync(path.join(absDir, 'robots.txt'), robotsTxt, 'utf8');
  });

  console.log(
    `✓ Generated sitemap.xml (${entries.size} URLs, ${publicRows.length} public resources) & robots.txt.`
  );
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isDirectExecution) {
  generateSeoAssets(['dist', 'public']).catch(err => {
    console.error('Failed to generate SEO assets:', err);
    process.exitCode = 1;
  });
}
