import { StudyNote } from '../types/index.ts';
import {
  getMaterialTypeLabel,
  getResourcePath,
  getSiteBaseUrl,
  getSubjectPath,
  isNoteIndexable
} from './seoRoutes.ts';
import { getNoteCourseCategory, getNoteCourseDisplay } from './resourceService.ts';

export interface SeoMetaPayload {
  title: string;
  description: string;
  canonicalPath: string;
  ogType?: 'website' | 'article';
  noindex?: boolean;
  keywords?: string[];
  structuredData?: Record<string, unknown> | Record<string, unknown>[];
}

function upsertMetaByName(name: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertMetaByProperty(property: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`meta[property="${property}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('property', property);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(data?: Record<string, unknown> | Record<string, unknown>[]): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('xeusar-seo-jsonld');
  if (!data) {
    if (existing) existing.remove();
    return;
  }
  const scriptEl = (existing as HTMLScriptElement | null) || document.createElement('script');
  scriptEl.id = 'xeusar-seo-jsonld';
  scriptEl.type = 'application/ld+json';
  scriptEl.textContent = JSON.stringify(data);
  if (!existing) {
    document.head.appendChild(scriptEl);
  }
}

function truncateText(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 3).trimEnd()}...`;
}

export function applySeoMetadata(payload: SeoMetaPayload): void {
  if (typeof document === 'undefined') return;

  const baseUrl = getSiteBaseUrl().replace(/\/+$/, '');
  const normalizedPath = payload.canonicalPath.startsWith('/')
    ? payload.canonicalPath
    : `/${payload.canonicalPath}`;
  const canonicalUrl = `${baseUrl}${normalizedPath === '/' ? '/' : normalizedPath}`;

  const cleanTitle = payload.title.trim();
  const cleanDescription = truncateText(payload.description, 160);
  const robotsValue = payload.noindex
    ? 'noindex, nofollow'
    : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';

  document.title = cleanTitle;
  upsertMetaByName('description', cleanDescription);
  upsertMetaByName('robots', robotsValue);
  if (payload.keywords && payload.keywords.length > 0) {
    upsertMetaByName('keywords', payload.keywords.join(', '));
  }
  upsertCanonicalLink(canonicalUrl);

  upsertMetaByProperty('og:type', payload.ogType || 'website');
  upsertMetaByProperty('og:site_name', 'Xeusar');
  upsertMetaByProperty('og:title', cleanTitle);
  upsertMetaByProperty('og:description', cleanDescription);
  upsertMetaByProperty('og:url', canonicalUrl);

  upsertMetaByName('twitter:card', 'summary_large_image');
  upsertMetaByName('twitter:title', cleanTitle);
  upsertMetaByName('twitter:description', cleanDescription);

  upsertJsonLd(payload.structuredData);
}

export function buildHomeSeoMetadata(): SeoMetaPayload {
  const baseUrl = getSiteBaseUrl().replace(/\/+$/, '');
  return {
    title: 'Xeusar – Study Notes, Past Papers & Exam Archive',
    description:
      'Discover peer-shared lecture notes, NET-1 past papers, Mathematics, English, and engineering study guides organized by subject on Xeusar.',
    canonicalPath: '/',
    ogType: 'website',
    keywords: [
      'Xeusar',
      'past papers',
      'NET-1 past papers',
      'Mathematics notes',
      'English notes',
      'study materials',
      'lecture notes'
    ],
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Xeusar',
        url: `${baseUrl}/`,
        description:
          'Open student academic repository for peer-shared lecture notes, past papers, cheat sheets, and study guides.',
        potentialAction: {
          '@type': 'SearchAction',
          target: `${baseUrl}/library?q={search_term_string}`,
          'query-input': 'required name=search_term_string'
        }
      },
      {
        '@context': 'https://schema.org',
        '@type': 'EducationalOrganization',
        name: 'Xeusar',
        url: `${baseUrl}/`
      }
    ]
  };
}

export function buildLibrarySeoMetadata(options: {
  subject?: string;
  materialType?: string;
  searchQuery?: string;
  totalCount?: number;
}): SeoMetaPayload {
  const baseUrl = getSiteBaseUrl().replace(/\/+$/, '');
  const activeSubject = options.subject && options.subject !== 'all' ? options.subject : '';
  const isPastPapers = options.materialType === 'past_exam';

  let canonicalPath = '/library';
  let title = 'Study Library – Lecture Notes & Past Papers | Xeusar';
  let description =
    'Browse, search, and download verified PDF lecture notes, past papers, cheat sheets, and lab manuals across subjects on Xeusar.';

  if (activeSubject) {
    canonicalPath = getSubjectPath(activeSubject);
    title = `${activeSubject} Notes & Past Papers | Xeusar`;
    description = `Explore ${activeSubject} lecture notes, past papers, and downloadable PDF study guides shared by students on Xeusar.`;
  } else if (isPastPapers) {
    canonicalPath = '/past-papers';
    title = 'Past Papers & Entrance Exam Archive (NET-1, Finals) | Xeusar';
    description =
      'Browse and download solved and unsolved past papers including NET-1, Mathematics, English, and university exam archives on Xeusar.';
  } else if (options.searchQuery?.trim()) {
    const cleanQ = options.searchQuery.trim();
    title = `${cleanQ} – Search Study Materials | Xeusar`;
    description = `Search results for "${cleanQ}" in Xeusar public study notes, past papers, and academic guides.`;
  }

  const breadcrumbs: Record<string, unknown>[] = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
    { '@type': 'ListItem', position: 2, name: 'Study Library', item: `${baseUrl}/library` }
  ];
  if (activeSubject) {
    breadcrumbs.push({
      '@type': 'ListItem',
      position: 3,
      name: activeSubject,
      item: `${baseUrl}${canonicalPath}`
    });
  } else if (isPastPapers) {
    breadcrumbs.push({
      '@type': 'ListItem',
      position: 3,
      name: 'Past Papers',
      item: `${baseUrl}/past-papers`
    });
  }

  return {
    title,
    description,
    canonicalPath,
    ogType: 'website',
    noindex: Boolean(options.searchQuery?.trim()),
    keywords: [
      activeSubject || 'Study Library',
      isPastPapers ? 'Past Papers' : 'Lecture Notes',
      'NET-1 past papers',
      'Mathematics',
      'English',
      'Xeusar'
    ],
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        description,
        url: `${baseUrl}${canonicalPath}`
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs
      }
    ]
  };
}

export function buildResourceSeoMetadata(
  note: StudyNote | null,
  requestedPath: string
): SeoMetaPayload {
  const baseUrl = getSiteBaseUrl().replace(/\/+$/, '');

  if (!note) {
    return {
      title: 'Study Resource Not Found | Xeusar',
      description:
        'This study document could not be found or is no longer publicly available. Explore public notes and past papers on Xeusar.',
      canonicalPath: requestedPath || '/library',
      noindex: true
    };
  }

  if (!isNoteIndexable(note)) {
    return {
      title: 'Restricted Study Material | Xeusar',
      description:
        'This study resource has restricted visibility and is excluded from public search indexing.',
      canonicalPath: requestedPath,
      noindex: true
    };
  }

  const subject = getNoteCourseCategory(note);
  const courseDisplay = getNoteCourseDisplay(note);
  const categoryLabel = getMaterialTypeLabel(note.materialType);
  const canonicalPath = getResourcePath(note);

  const descriptorParts = [note.title];
  if (courseDisplay && !note.title.toLowerCase().includes(courseDisplay.toLowerCase())) {
    descriptorParts.push(courseDisplay);
  }
  if (subject && !descriptorParts.join(' ').toLowerCase().includes(subject.toLowerCase())) {
    descriptorParts.push(subject);
  }
  if (
    categoryLabel &&
    !descriptorParts.join(' ').toLowerCase().includes(categoryLabel.toLowerCase())
  ) {
    descriptorParts.push(categoryLabel);
  }

  const fullTitle = `${truncateText(descriptorParts.join(' – '), 68)} | Xeusar`;
  const rawSummary =
    note.description?.trim() ||
    note.pages?.[0]?.content?.trim() ||
    `${categoryLabel} for ${subject}${courseDisplay ? ` (${courseDisplay})` : ''} shared on Xeusar.`;

  const metaDescription = truncateText(
    `${note.title} — ${categoryLabel} for ${subject}${
      note.programName ? ` (${note.programName})` : ''
    }. ${rawSummary}`,
    158
  );

  const resourceKeywords = Array.from(
    new Set(
      [
        note.title,
        subject,
        courseDisplay,
        note.courseCode,
        categoryLabel,
        note.programName,
        ...(note.tags || []),
        'Xeusar'
      ].filter((v): v is string => Boolean(v && v.trim()))
    )
  );

  const breadcrumbs = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
    { '@type': 'ListItem', position: 2, name: 'Study Library', item: `${baseUrl}/library` },
    {
      '@type': 'ListItem',
      position: 3,
      name: subject,
      item: `${baseUrl}${getSubjectPath(subject)}`
    },
    {
      '@type': 'ListItem',
      position: 4,
      name: note.title,
      item: `${baseUrl}${canonicalPath}`
    }
  ];

  return {
    title: fullTitle,
    description: metaDescription,
    canonicalPath,
    ogType: 'article',
    noindex: false,
    keywords: resourceKeywords,
    structuredData: [
      {
        '@context': 'https://schema.org',
        '@type': 'LearningResource',
        name: note.title,
        headline: note.title,
        description: rawSummary,
        url: `${baseUrl}${canonicalPath}`,
        learningResourceType: categoryLabel,
        educationalLevel: note.degreeTier || 'University & Entrance Preparation',
        about: [subject, courseDisplay, note.programName].filter(Boolean),
        datePublished: note.createdAt,
        dateModified: note.updatedAt || note.createdAt,
        inLanguage: 'en',
        isAccessibleForFree: true,
        keywords: resourceKeywords.join(', '),
        provider: {
          '@type': 'Organization',
          name: 'Xeusar',
          url: `${baseUrl}/`
        }
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs
      }
    ]
  };
}
