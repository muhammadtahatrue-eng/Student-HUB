import { getSupabaseAdmin, getSupabaseEnv } from './connectorAuth.ts';
import {
  escapeIlikePattern,
  isValidNoteId,
  normalizeCourseCode,
  normalizeQueryParam,
  sanitizeExtractedText,
  sanitizeSnippet
} from './sanitization.ts';
import { extractNoteTextFromStorage, type ExtractableNoteRow } from './textExtractor.ts';

export interface SearchNotesParams {
  query?: string;
  subject?: string;
  courseCode?: string;
  documentType?: string;
  limit?: number;
}

export interface SearchNoteResultItem {
  id: string;
  title: string;
  subject: string;
  course_code: string;
  degree_program: string;
  document_type: string;
  snippet: string;
  source_url: string;
  created_at: string;
  rank: number;
}

export interface FullPublicNoteRecord {
  id: string;
  title: string;
  subject: string;
  course_code: string;
  degree_program: string;
  document_type: string;
  extracted_text: string;
  file_url: string;
  visibility: 'public';
  author_name: string;
  author_university: string;
  professor: string;
  academic_year: string;
  semester: string;
  page_count: number;
  tags: string[];
  created_at: string;
}

function clampLimit(limit: unknown): number {
  const num = Number(limit);
  if (!Number.isFinite(num)) return 5;
  return Math.min(10, Math.max(1, Math.trunc(num)));
}

export async function searchPublicAcademicNotes(
  params: SearchNotesParams
): Promise<{ results: SearchNoteResultItem[]; query: string; total: number }> {
  const adminClient = getSupabaseAdmin();
  if (!adminClient) {
    throw new Error('Server Supabase admin credentials are not configured.');
  }

  const cleanQuery = normalizeQueryParam(params.query, 200);
  const cleanSubject = normalizeQueryParam(params.subject, 100) || null;
  const cleanCourse = normalizeCourseCode(params.courseCode) || null;
  const cleanDocType = normalizeQueryParam(params.documentType, 80) || null;
  const limit = clampLimit(params.limit);

  const { data, error } = await adminClient.rpc('search_public_academic_notes', {
    p_query: cleanQuery,
    p_subject: cleanSubject,
    p_course_code: cleanCourse,
    p_document_type: cleanDocType,
    p_limit: limit
  });

  if (!error && Array.isArray(data)) {
    const results: SearchNoteResultItem[] = data.map((row: any) => ({
      id: String(row.id || ''),
      title: String(row.title || 'Untitled Note'),
      subject: String(row.subject || 'General'),
      course_code: String(row.course_code || ''),
      degree_program: String(row.degree_program || ''),
      document_type: String(row.document_type || 'Lecture Notes'),
      snippet: sanitizeSnippet(row.snippet || row.title || ''),
      source_url: String(row.source_url || ''),
      created_at: String(row.created_at || ''),
      rank: Number(row.rank || 0)
    }));
    return { results, query: cleanQuery, total: results.length };
  }

  // Fallback parameterized PostgREST query if RPC is not yet migrated
  let queryBuilder = adminClient
    .from('study_notes')
    .select(
      'id, title, subject, course_code, degree_program, document_type, note_type, description, extracted_text, file_url, created_at'
    )
    .eq('is_public', true)
    .eq('is_restricted', false)
    .limit(limit)
    .order('created_at', { ascending: false });

  if (cleanSubject) {
    queryBuilder = queryBuilder.ilike('subject', `%${escapeIlikePattern(cleanSubject)}%`);
  }
  if (cleanCourse) {
    queryBuilder = queryBuilder.ilike('course_code', `%${escapeIlikePattern(cleanCourse)}%`);
  }
  if (cleanDocType) {
    queryBuilder = queryBuilder.ilike('document_type', `%${escapeIlikePattern(cleanDocType)}%`);
  }
  if (cleanQuery) {
    const safeQ = escapeIlikePattern(cleanQuery);
    queryBuilder = queryBuilder.or(
      `title.ilike.%${safeQ}%,subject.ilike.%${safeQ}%,course_code.ilike.%${safeQ}%,extracted_text.ilike.%${safeQ}%`
    );
  }

  const { data: fallbackRows, error: fbErr } = await queryBuilder;
  if (fbErr) {
    throw new Error(fbErr.message || 'Search query failed.');
  }

  const results: SearchNoteResultItem[] = (fallbackRows || []).map((row: any) => ({
    id: String(row.id || ''),
    title: String(row.title || 'Untitled Note'),
    subject: String(row.subject || 'General'),
    course_code: String(row.course_code || ''),
    degree_program: String(row.degree_program || ''),
    document_type: String(row.document_type || row.note_type || 'Lecture Notes'),
    snippet: sanitizeSnippet(row.extracted_text || row.description || row.title || ''),
    source_url: String(row.file_url || ''),
    created_at: String(row.created_at || ''),
    rank: 1
  }));

  return { results, query: cleanQuery, total: results.length };
}

export async function getPublicAcademicNoteById(
  noteId: string
): Promise<FullPublicNoteRecord | null> {
  if (!isValidNoteId(noteId)) return null;
  const adminClient = getSupabaseAdmin();
  if (!adminClient) {
    throw new Error('Server Supabase admin credentials are not configured.');
  }

  const { data, error } = await adminClient.rpc('get_public_academic_note', {
    p_note_id: noteId.trim()
  });

  if (!error && Array.isArray(data) && data.length > 0) {
    const row = data[0] as any;
    return {
      id: String(row.id || ''),
      title: String(row.title || 'Untitled Note'),
      subject: String(row.subject || 'General'),
      course_code: String(row.course_code || ''),
      degree_program: String(row.degree_program || ''),
      document_type: String(row.document_type || 'Lecture Notes'),
      extracted_text: sanitizeExtractedText(row.extracted_text || ''),
      file_url: String(row.file_url || ''),
      visibility: 'public',
      author_name: String(row.author_name || 'Student'),
      author_university: String(row.author_university || ''),
      professor: String(row.professor || ''),
      academic_year: String(row.academic_year || ''),
      semester: String(row.semester || ''),
      page_count: Number(row.page_count || 1),
      tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
      created_at: String(row.created_at || '')
    };
  }

  const { data: fallbackRow, error: fbErr } = await adminClient
    .from('study_notes')
    .select(
      'id, title, subject, course_code, degree_program, document_type, note_type, extracted_text, description, file_url, visibility, is_public, is_restricted, author_name, author_university, professor, academic_year, semester, page_count, tags, created_at'
    )
    .eq('id', noteId.trim())
    .eq('is_public', true)
    .eq('is_restricted', false)
    .maybeSingle();

  if (fbErr || !fallbackRow) return null;

  return {
    id: String(fallbackRow.id || ''),
    title: String(fallbackRow.title || 'Untitled Note'),
    subject: String(fallbackRow.subject || 'General'),
    course_code: String(fallbackRow.course_code || ''),
    degree_program: String(fallbackRow.degree_program || ''),
    document_type: String(fallbackRow.document_type || fallbackRow.note_type || 'Lecture Notes'),
    extracted_text: sanitizeExtractedText(
      fallbackRow.extracted_text || fallbackRow.description || ''
    ),
    file_url: String(fallbackRow.file_url || ''),
    visibility: 'public',
    author_name: String(fallbackRow.author_name || 'Student'),
    author_university: String(fallbackRow.author_university || ''),
    professor: String(fallbackRow.professor || ''),
    academic_year: String(fallbackRow.academic_year || ''),
    semester: String(fallbackRow.semester || ''),
    page_count: Number(fallbackRow.page_count || 1),
    tags: Array.isArray(fallbackRow.tags) ? fallbackRow.tags.map(String) : [],
    created_at: String(fallbackRow.created_at || '')
  };
}

export async function getExtractionHealthReport() {
  const adminClient = getSupabaseAdmin();
  if (!adminClient) {
    throw new Error('Server Supabase admin credentials are not configured.');
  }

  const [notesViewCheck, keysTableCheck] = await Promise.all([
    adminClient.from('notes').select('id').limit(1),
    adminClient.from('connector_api_keys').select('id').limit(1)
  ]);

  const notesViewReady = !notesViewCheck.error;
  const connectorKeysTableReady = !keysTableCheck.error;

  const { data: rows, error: rowsErr } = await adminClient
    .from('study_notes')
    .select('id, title, course_code, subject, extracted_text, search_vector')
    .eq('is_public', true)
    .eq('is_restricted', false)
    .order('created_at', { ascending: false })
    .limit(500);

  if (rowsErr) {
    throw new Error(rowsErr.message || 'Unable to inspect study_notes health.');
  }

  const publicNotes = rows || [];
  let withExtractedText = 0;
  let withSearchVector = 0;
  let fullyIndexed = 0;

  const missingNotes: Array<{
    id: string;
    title: string;
    course_code: string;
    subject: string;
    missing_extracted_text: boolean;
    missing_search_vector: boolean;
  }> = [];

  for (const row of publicNotes as any[]) {
    const hasText = typeof row.extracted_text === 'string' && row.extracted_text.trim().length > 0;
    const hasVec = Boolean(row.search_vector);
    if (hasText) withExtractedText += 1;
    if (hasVec) withSearchVector += 1;
    if (hasText && hasVec) {
      fullyIndexed += 1;
    } else {
      missingNotes.push({
        id: String(row.id),
        title: String(row.title || 'Untitled Note'),
        course_code: String(row.course_code || ''),
        subject: String(row.subject || 'General'),
        missing_extracted_text: !hasText,
        missing_search_vector: !hasVec
      });
    }
  }

  return {
    schema_ready: notesViewReady && connectorKeysTableReady,
    schema_details: {
      notes_view_ready: notesViewReady,
      connector_keys_table_ready: connectorKeysTableReady
    },
    total_public_notes: publicNotes.length,
    with_extracted_text: withExtractedText,
    with_search_vector: withSearchVector,
    fully_indexed: fullyIndexed,
    missing_extraction_count: publicNotes.length - withExtractedText,
    missing_search_vector_count: publicNotes.length - withSearchVector,
    missing_notes: missingNotes.slice(0, 50),
    checked_at: new Date().toISOString()
  };
}

export async function backfillMissingNoteTexts(limitRaw = 20) {
  const adminClient = getSupabaseAdmin();
  const { url: supabaseUrl } = getSupabaseEnv();
  if (!adminClient || !supabaseUrl) {
    throw new Error('Server Supabase admin credentials are not configured.');
  }

  const limit = Math.min(50, Math.max(1, Number(limitRaw) || 20));

  const { data: rows, error } = await adminClient
    .from('study_notes')
    .select(
      'id, title, description, summary, content, pages, storage_bucket, storage_path, file_url, mime_type, file_name, extracted_text, search_vector'
    )
    .eq('is_public', true)
    .eq('is_restricted', false)
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    throw new Error(error.message || 'Failed to query notes for backfill.');
  }

  const candidates = (rows || []).filter(
    (r: any) =>
      !(typeof r.extracted_text === 'string' && r.extracted_text.trim().length > 0) ||
      !r.search_vector
  );

  const batch = candidates.slice(0, limit);
  let updated = 0;
  let skipped = 0;
  let failed = 0;
  const items: Array<{
    id: string;
    title: string;
    status: 'updated' | 'skipped' | 'failed';
    chars: number;
    source: string;
  }> = [];

  for (const row of batch as ExtractableNoteRow[]) {
    try {
      const { text, source } = await extractNoteTextFromStorage(adminClient, supabaseUrl, row);
      if (!text) {
        skipped += 1;
        items.push({
          id: row.id,
          title: String(row.title || 'Untitled'),
          status: 'skipped',
          chars: 0,
          source
        });
        continue;
      }

      const { error: rpcErr } = await adminClient.rpc('update_study_note_extracted_text', {
        p_note_id: row.id,
        p_extracted_text: text
      });

      if (rpcErr) {
        const { error: updErr } = await adminClient
          .from('study_notes')
          .update({ extracted_text: text })
          .eq('id', row.id);
        if (updErr) {
          throw updErr;
        }
      }

      updated += 1;
      items.push({
        id: row.id,
        title: String(row.title || 'Untitled'),
        status: 'updated',
        chars: text.length,
        source
      });
    } catch {
      failed += 1;
      items.push({
        id: row.id,
        title: String(row.title || 'Untitled'),
        status: 'failed',
        chars: 0,
        source: 'error'
      });
    }
  }

  return {
    processed: batch.length,
    updated,
    skipped,
    failed,
    remaining_missing: Math.max(0, candidates.length - batch.length),
    items
  };
}
