import { StudyNote, FilterState } from '../types/index.ts';
import { MATERIAL_TYPE_LABELS } from '../data/seedData.ts';
import { InfoCenterSectionId } from '../data/legalAndInfoData.ts';
import { getNoteCourseCategory, getNoteCourseDisplay } from './resourceService.ts';
import { getPublicOrigin, getResourcePath, getSubjectPath } from './seoRoutes.ts';

export interface SeoMetadataPayload {
  title: string;
  description: string;
  canonicalPath: string;
  robots?: string;
  ogType?: 'website' | 'article';
  jsonLd?: Record<string, any> | Record<string, any>[];
}

function clampLength(text: string, max: number): string {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
  if (normalized.length <= max) return normalized;
  return `${normalized.slice(0, max - 1).trimEnd()}…`;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(data: Record<string, any> | Record<string, any>[] | undefined): void {
  if (typeof document === 'undefined') return;
  const existing = document.head.querySelector('script[data-xeusar-seo-jsonld="true"]');
  if (!data) {
    existing?.remove();
    return;
  }
  const script = existing || document.createElement('script');
  script.setAttribute('type', 'application/ld+json');
  script.setAttribute('data-xeusar-seo-jsonld', 'true');
  script.textContent = JSON.stringify(data);
  if (!existing) {
    document.head.appendChild(script);
  }
}

export function applySeoMetadata(payload: SeoMetadataPayload): void {
  if (typeof document === 'undefined') return;
  const origin = getPublicOrigin();
  const cleanPath = payload.canonicalPath.startsWith('/')
    ? payload.canonicalPath
    : `/${payload.canonicalPath}`;
  const canonicalUrl = `${origin}${cleanPath === '/' ? '/' : cleanPath}`;
  const title = clampLength(payload.title, 70);
  const description = clampLength(payload.description, 160);
  const robots = payload.robots || 'index, follow';

  document.title = title;
  upsertMeta('name', 'description', description);
  upsertMeta('name', 'robots', robots);
  upsertCanonical(canonicalUrl);

  upsertMeta('property', 'og:site_name', 'Xeusar');
  upsertMeta('property', 'og:type', payload.ogType || 'website');
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', canonicalUrl);

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);

  upsertJsonLd(payload.jsonLd);
}

export function buildHomeSeoMetadata(): SeoMetadataPayload {
  const origin = getPublicOrigin();
  return {
    title: 'Xeusar – Study Notes, Past Papers & Exam Archive',
    description:
      'Explore free peer-shared study notes, NET-1 past papers, Mathematics, English, and university exam guides on Xeusar.',
    canonicalPath: '/',
    robots: 'index, follow',
    ogType: 'website',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Xeusar',
        url: `${origin}/`,
        description:
          'Student study-material sharing platform for public past papers, lecture notes, and exam preparation guides.',
        potentialAction: {
          '@type': 'SearchAction',
          target: `${origin}/library?q={search_term_string}`,
          'query-input': 'required name=search_term_string'
        }
      }
    ]
  };
}

export function buildLibrarySeoMetadata(
  filters: FilterState,
  currentPathname: string,
  totalCount: number
): SeoMetadataPayload {
  const origin = getPublicOrigin();
  const hasSearchOrComplexFilter =
    Boolean(filters.searchQuery.trim()) ||
    filters.courseCode !== 'all' ||
    filters.academicYear !== 'all' ||
    (Boolean(filters.programId) && filters.programId !== 'all') ||
    (Boolean(filters.semesterNumber) && filters.semesterNumber !== 'all');

  if (currentPathname === '/past-papers' || (filters.materialType === 'past_exam' && filters.subject === 'all')) {
    return {
      title: 'Past Papers & NET-1 Exam Archive | Xeusar Study Library',
      description:
        `Browse ${totalCount > 0 ? `${totalCount} verified ` : ''}past papers, NET-1 preparation PDFs, and university exam guides on Xeusar.`,
      canonicalPath: '/past-papers',
      robots: hasSearchOrComplexFilter ? 'noindex, follow' : 'index, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Past Papers & NET-1 Exam Archive',
        url: `${origin}/past-papers`,
        description: 'Public archive of university past papers, sample tests, and NET-1 exam guides on Xeusar.'
      }
    };
  }

  if (filters.subject && filters.subject !== 'all') {
    const subjectCanonical = getSubjectPath(filters.subject);
    return {
      title: `${filters.subject} Study Notes & Past Papers | Xeusar`,
      description: `Download and read free ${filters.subject} study notes, past papers, and exam preparation PDFs shared by students on Xeusar.`,
      canonicalPath: subjectCanonical,
      robots: hasSearchOrComplexFilter ? 'noindex, follow' : 'index, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${filters.subject} Study Library`,
        url: `${origin}${subjectCanonical}`,
        description: `Public ${filters.subject} notes, lecture summaries, and past papers on Xeusar.`
      }
    };
  }

  return {
    title: 'Study Library – Lecture Notes, Past Papers & Guides | Xeusar',
    description:
      'Search and read public student lecture notes, NET-1 past papers, Mathematics, English, and exam formula sheets on Xeusar.',
    canonicalPath: '/library',
    robots: hasSearchOrComplexFilter ? 'noindex, follow' : 'index, follow',
    ogType: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Xeusar Study Library',
      url: `${origin}/library`,
      description: 'Searchable archive of student-shared lecture notes, past papers, and study guides.'
    }
  };
}

export function buildResourceSeoMetadata(
  note: StudyNote | null,
  status: 'loading' | 'ready' | 'not-found' | 'restricted',
  fallbackPath: string
): SeoMetadataPayload {
  const origin = getPublicOrigin();
  if (status === 'restricted') {
    return {
      title: 'Restricted Study Material | Xeusar',
      description: 'This study material is restricted to authorized program members and is not publicly indexed.',
      canonicalPath: fallbackPath,
      robots: 'noindex, nofollow',
      ogType: 'website'
    };
  }

  if (status === 'not-found' || !note) {
    return {
      title: status === 'loading' ? 'Loading Study Material | Xeusar' : 'Study Material Not Found | Xeusar',
      description: 'Browse public study materials, lecture notes, and past papers in the Xeusar Study Library.',
      canonicalPath: fallbackPath,
      robots: 'noindex, follow',
      ogType: 'website'
    };
  }

  const subject = getNoteCourseCategory(note);
  const course = getNoteCourseDisplay(note);
  const materialLabel = MATERIAL_TYPE_LABELS[note.materialType]?.label || 'Study Material';
  const resourcePath = getResourcePath(note);
  const subjectPath = getSubjectPath(subject);
  const summarySource =
    note.description?.trim() ||
    note.extractedText?.trim() ||
    `${note.title} — ${materialLabel} for ${course} (${subject}), ${note.pageCount} pages on Xeusar.`;

  const seoTitle = `${note.title}${subject ? ` – ${subject}` : ''} | Xeusar`;
  const seoDescription = clampLength(
    `${materialLabel} for ${course}: ${summarySource}`,
    158
  );

  return {
    title: seoTitle,
    description: seoDescription,
    canonicalPath: resourcePath,
    robots: 'index, follow',
    ogType: 'article',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'LearningResource',
        name: note.title,
        headline: note.title,
        description: seoDescription,
        educationalUse: materialLabel,
        learningResourceType: materialLabel,
        about: [subject, course, note.programName].filter(Boolean),
        url: `${origin}${resourcePath}`,
        datePublished: note.createdAt,
        dateModified: note.updatedAt || note.createdAt,
        isAccessibleForFree: true,
        provider: {
          '@type': 'Organization',
          name: 'Xeusar',
          url: `${origin}/`
        }
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Xeusar',
            item: `${origin}/`
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Study Library',
            item: `${origin}/library`
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: subject,
            item: `${origin}${subjectPath}`
          },
          {
            '@type': 'ListItem',
            position: 4,
            name: note.title,
            item: `${origin}${resourcePath}`
          }
        ]
      }
    ]
  };
}

export function buildInfoCenterSeoMetadata(section: InfoCenterSectionId): SeoMetadataPayload {
  const map: Record<InfoCenterSectionId, { title: string; desc: string; path: string }> = {
    about: {
      title: 'About Xeusar – Academic Study Resource Platform',
      desc: 'Learn about Xeusar, our mission to make study notes, past papers, and exam preparation accessible to students.',
      path: '/about'
    },
    faq: {
      title: 'Frequently Asked Questions | Xeusar',
      desc: 'Answers to common questions about browsing, downloading, and sharing study notes and past papers on Xeusar.',
      path: '/faq'
    },
    terms: {
      title: 'Terms & Conditions | Xeusar',
      desc: 'Review the terms and conditions for using Xeusar and accessing peer-shared academic study materials.',
      path: '/terms'
    },
    copyright: {
      title: 'Copyright & Academic Integrity Policy | Xeusar',
      desc: 'Read Xeusar copyright guidelines, takedown procedures, and academic resource sharing policies.',
      path: '/copyright'
    },
    contact: {
      title: 'Contact Xeusar Support & Legal',
      desc: 'Reach the Xeusar team for support, academic resource inquiries, or copyright notifications.',
      path: '/contact'
    }
  };
  const info = map[section] || map.about;
  return {
    title: info.title,
    description: info.desc,
    canonicalPath: info.path,
    robots: 'index, follow'
  };
}

export function buildProductsSeoMetadata(): SeoMetadataPayload {
  return {
    title: 'Products & Study Tools | Xeusar',
    description: 'Explore Xeusar academic tools, study library workspace, and upcoming student productivity products.',
    canonicalPath: '/products',
    robots: 'index, follow'
  };
}

export function buildPrivacySeoMetadata(): SeoMetadataPayload {
  return {
    title: 'Privacy Policy | Xeusar',
    description: 'Read how Xeusar handles account privacy, uploaded study materials, and student data protection.',
    canonicalPath: '/privacy',
    robots: 'index, follow'
  };
}

export function buildAppsSeoMetadata(activeAppId: string | null): SeoMetadataPayload {
  if (activeAppId === 'pdf-editor') {
    return {
      title: 'Built-in PDF Editor – Edit Text, Pages & Signatures | Xeusar',
      description:
        'Edit PDF text, add or delete pages, insert signatures, and download your edited PDF locally with zero limits and no server storage.',
      canonicalPath: '/apps/pdf-editor',
      robots: 'index, follow',
      ogType: 'website'
    };
  }
  return {
    title: 'Xeusar Apps – Built-in Study & PDF Utilities',
    description:
      'Access free built-in student tools on Xeusar including the browser-based PDF editor, page organizer, and signature studio.',
    canonicalPath: '/apps',
    robots: 'index, follow',
    ogType: 'website'
  };
}

export function buildPrivateRouteSeoMetadata(pathname: string): SeoMetadataPayload {
  return {
    title: 'Xeusar Account & Workspace',
    description: 'Sign in or manage your private Xeusar academic workspace.',
    canonicalPath: pathname || '/login',
    robots: 'noindex, nofollow'
  };
}
