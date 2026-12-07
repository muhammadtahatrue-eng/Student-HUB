// Supabase Edge Function: extract-note-text
// Extracts clean plain text from uploaded academic PDFs or text files and updates
// study_notes.extracted_text + PostgreSQL tsvector full-text search index.
//
// Invoke via POST /functions/v1/extract-note-text
// Body: { note_id: string, storage_bucket?: string, storage_path?: string, file_url?: string, text_content?: string }

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import * as pdfjsLib from 'https://esm.sh/pdfjs-dist@4.10.38/legacy/build/pdf.mjs';

const MAX_EXTRACTED_CHARS = 350_000;
const MAX_PDF_PAGES = 120;

function cleanExtractedText(raw: string): string {
  return (raw || '')
    .replace(/\u0000/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{4,}/g, '\n\n')
    .trim()
    .slice(0, MAX_EXTRACTED_CHARS);
}

async function extractPdfTextFromBytes(bytes: Uint8Array): Promise<string> {
  const loadingTask = pdfjsLib.getDocument({
    data: bytes,
    useSystemFonts: true,
    isEvalSupported: false
  });
  const pdfDoc = await loadingTask.promise;

  try {
    const pagesToRead = Math.min(pdfDoc.numPages, MAX_PDF_PAGES);
    const sections: string[] = [];
    let count = 0;

    for (let p = 1; p <= pagesToRead; p++) {
      if (count >= MAX_EXTRACTED_CHARS) break;
      const page = await pdfDoc.getPage(p);
      const textContent = await page.getTextContent();
      const words = (textContent.items || [])
        .map((item: { str?: string }) => (typeof item?.str === 'string' ? item.str : ''))
        .filter(Boolean);
      const joined = words.join(' ').replace(/\s+/g, ' ').trim();
      if (joined) {
        const chunk = `[Page ${p}]\n${joined}`;
        sections.push(chunk);
        count += chunk.length;
      }
      if (typeof page.cleanup === 'function') {
        page.cleanup();
      }
    }

    return cleanExtractedText(sections.join('\n\n'));
  } finally {
    if (typeof pdfDoc.destroy === 'function') {
      await pdfDoc.destroy();
    }
  }
}

function isAllowedRemoteUrl(rawUrl: string, supabaseUrl: string): boolean {
  try {
    const target = new URL(rawUrl);
    const expected = new URL(supabaseUrl);
    return target.protocol === 'https:' && target.hostname === expected.hostname;
  } catch {
    return false;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ error: 'missing_supabase_environment' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return new Response(
      JSON.stringify({ error: 'unauthorized', message: 'Bearer token required.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  // Require either service_role token or valid signed-in user owning the note
  let callerUserId: string | null = null;
  const isServiceCaller = token === serviceRoleKey;

  if (!isServiceCaller) {
    const { data: userData, error: userErr } = await adminClient.auth.getUser(token);
    if (userErr || !userData?.user?.id) {
      return new Response(
        JSON.stringify({ error: 'unauthorized', message: 'Invalid caller token.' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    callerUserId = userData.user.id;
  }

  try {
    const body = (await req.json()) as {
      note_id?: string;
      storage_bucket?: string;
      storage_path?: string;
      file_url?: string;
      text_content?: string;
    };

    const noteId = typeof body.note_id === 'string' ? body.note_id.trim() : '';
    if (!noteId || !/^[a-zA-Z0-9_-]{1,128}$/.test(noteId)) {
      return new Response(
        JSON.stringify({ error: 'invalid_note_id' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const { data: noteRow, error: noteErr } = await adminClient
      .from('study_notes')
      .select('id, uploader_id, author_id, storage_bucket, storage_path, file_url, mime_type, file_name')
      .eq('id', noteId)
      .maybeSingle();

    if (noteErr || !noteRow) {
      return new Response(
        JSON.stringify({ error: 'note_not_found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (
      !isServiceCaller &&
      callerUserId &&
      noteRow.uploader_id !== callerUserId &&
      noteRow.author_id !== callerUserId
    ) {
      return new Response(
        JSON.stringify({ error: 'forbidden', message: 'Only the note owner can extract text.' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }

    let extractedText = '';
    if (typeof body.text_content === 'string' && body.text_content.trim()) {
      extractedText = cleanExtractedText(body.text_content);
    } else {
      const bucket = body.storage_bucket || noteRow.storage_bucket || 'study-materials';
      const storagePath = body.storage_path || noteRow.storage_path || '';
      const mimeType = String(noteRow.mime_type || 'application/pdf').toLowerCase();
      const fileName = String(noteRow.file_name || '').toLowerCase();

      let bytes: Uint8Array | null = null;

      if (storagePath) {
        const { data: downloaded, error: dlErr } = await adminClient.storage
          .from(bucket)
          .download(storagePath);
        if (!dlErr && downloaded) {
          bytes = new Uint8Array(await downloaded.arrayBuffer());
        }
      } else if (
        noteRow.file_url &&
        isAllowedRemoteUrl(noteRow.file_url, supabaseUrl)
      ) {
        const resp = await fetch(noteRow.file_url);
        if (resp.ok) {
          bytes = new Uint8Array(await resp.arrayBuffer());
        }
      }

      if (bytes && bytes.byteLength > 0) {
        if (
          mimeType.startsWith('text/') ||
          /\.(txt|md|csv|tex|rst)$/i.test(fileName)
        ) {
          extractedText = cleanExtractedText(new TextDecoder('utf-8').decode(bytes));
        } else if (mimeType === 'application/pdf' || fileName.endsWith('.pdf')) {
          extractedText = await extractPdfTextFromBytes(bytes);
        }
      }
    }

    if (!extractedText) {
      return new Response(
        JSON.stringify({
          note_id: noteId,
          updated: false,
          extracted_chars: 0,
          message: 'No machine-readable text found in document.'
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const { error: updateErr } = await adminClient.rpc(
      'update_study_note_extracted_text',
      {
        p_note_id: noteId,
        p_extracted_text: extractedText
      }
    );

    if (updateErr) {
      const { error: fallbackErr } = await adminClient
        .from('study_notes')
        .update({ extracted_text: extractedText })
        .eq('id', noteId);
      if (fallbackErr) {
        throw fallbackErr;
      }
    }

    return new Response(
      JSON.stringify({
        note_id: noteId,
        updated: true,
        extracted_chars: extractedText.length
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Extraction pipeline error';
    return new Response(
      JSON.stringify({ error: 'extraction_failed', message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
