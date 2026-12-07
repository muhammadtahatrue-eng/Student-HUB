-- =============================================================================
-- XEUSAR / STUDYVAULT AI CONNECTOR & RETRIEVAL API LAYER
-- Migration: 20261206000000_ai_connector_retrieval_layer.sql
--
-- Provides:
--   1. Academic record metadata columns on public.study_notes + canonical public.notes view:
--      id, title, subject, course_code, degree_program, document_type,
--      extracted_text, file_url, visibility ('public' | 'private'),
--      created_at, uploader_id
--   2. Trigger-maintained weighted PostgreSQL tsvector FTS + GIN index
--   3. connector_api_keys & connector_rate_limits tables (hashed keys, 60 req/min)
--   4. SECURITY DEFINER RPCs for atomic key verification, rate limiting,
--      and visibility-enforced full-text retrieval
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- -----------------------------------------------------------------------------
-- 0. BOOTSTRAP CORE PREREQUISITES (IDEMPOTENT / SAFE FOR FRESH PROJECTS)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.moderator_roles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'moderator',
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT moderator_roles_role_chk CHECK (role IN ('moderator', 'admin', 'super_admin'))
);

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.moderator_roles mr
    WHERE mr.user_id = auth.uid()
      AND mr.role IN ('moderator', 'admin', 'super_admin')
  );
$$;
ALTER FUNCTION public.is_platform_admin() OWNER TO postgres;

CREATE TABLE IF NOT EXISTS public.study_notes (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title text NOT NULL,
  subject text NOT NULL DEFAULT 'General',
  course_code text DEFAULT '',
  course_id text DEFAULT NULL,
  university text DEFAULT '',
  university_id text DEFAULT NULL,
  program_id text DEFAULT NULL,
  department text DEFAULT '',
  department_id text DEFAULT NULL,
  semester text DEFAULT '',
  academic_year text DEFAULT '',
  professor text DEFAULT '',
  note_type text NOT NULL DEFAULT 'lecture_notes',
  resource_type text DEFAULT 'notes',
  description text DEFAULT '',
  summary text DEFAULT '',
  content text DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}'::text[],
  pages jsonb NOT NULL DEFAULT '[]'::jsonb,
  page_count integer NOT NULL DEFAULT 1,
  file_url text DEFAULT '',
  storage_bucket text NOT NULL DEFAULT 'study-materials',
  storage_path text DEFAULT '',
  file_name text DEFAULT '',
  file_type text DEFAULT 'application/pdf',
  mime_type text DEFAULT 'application/pdf',
  file_size bigint NOT NULL DEFAULT 0,
  file_size_bytes bigint NOT NULL DEFAULT 0,
  content_hash text DEFAULT NULL,
  file_sha256 text DEFAULT NULL,
  file_id text DEFAULT NULL,
  preview_url text DEFAULT '',
  author_id uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  uploader_id uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name text NOT NULL DEFAULT 'Student',
  author_avatar text DEFAULT '',
  author_university text DEFAULT '',
  upvotes integer NOT NULL DEFAULT 0,
  downloads integer NOT NULL DEFAULT 0,
  views_count integer NOT NULL DEFAULT 0,
  rating numeric(3,2) NOT NULL DEFAULT 0.00,
  is_verified boolean NOT NULL DEFAULT false,
  is_public boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT true,
  is_restricted boolean NOT NULL DEFAULT false,
  moderation_status text NOT NULL DEFAULT 'approved',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT study_notes_title_len_chk CHECK (char_length(btrim(title)) BETWEEN 2 AND 300),
  CONSTRAINT study_notes_page_count_chk CHECK (page_count >= 1),
  CONSTRAINT study_notes_bucket_chk CHECK (
    storage_bucket IN ('study-materials', 'study-materials-restricted')
  ),
  CONSTRAINT study_notes_file_size_chk CHECK (file_size >= 0 AND file_size <= 5242880),
  CONSTRAINT study_notes_counters_chk CHECK (
    upvotes >= 0 AND downloads >= 0 AND views_count >= 0 AND rating >= 0 AND rating <= 5
  ),
  CONSTRAINT study_notes_mod_status_chk CHECK (
    moderation_status IN ('approved', 'pending', 'flagged', 'archived', 'rejected')
  )
);

-- Ensure baseline RLS on study_notes if freshly created without existing policies
ALTER TABLE public.study_notes ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'study_notes'
  ) THEN
    CREATE POLICY "study_notes_public_read"
      ON public.study_notes
      FOR SELECT
      USING (
        (coalesce(is_public, true) = true AND coalesce(is_restricted, false) = false)
        OR uploader_id = auth.uid()
        OR author_id = auth.uid()
        OR public.is_platform_admin()
      );
    CREATE POLICY "study_notes_authenticated_insert"
      ON public.study_notes
      FOR INSERT
      TO authenticated
      WITH CHECK (uploader_id = auth.uid() OR author_id = auth.uid() OR public.is_platform_admin());
    CREATE POLICY "study_notes_owner_update"
      ON public.study_notes
      FOR UPDATE
      TO authenticated
      USING (uploader_id = auth.uid() OR author_id = auth.uid() OR public.is_platform_admin())
      WITH CHECK (uploader_id = auth.uid() OR author_id = auth.uid() OR public.is_platform_admin());
    CREATE POLICY "study_notes_owner_delete"
      ON public.study_notes
      FOR DELETE
      TO authenticated
      USING (uploader_id = auth.uid() OR author_id = auth.uid() OR public.is_platform_admin());
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. EXTEND public.study_notes WITH CONNECTOR & FULL-TEXT SEARCH COLUMNS
-- -----------------------------------------------------------------------------
ALTER TABLE public.study_notes
  ADD COLUMN IF NOT EXISTS degree_program text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS document_type text NOT NULL DEFAULT 'Lecture Notes',
  ADD COLUMN IF NOT EXISTS extracted_text text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS search_vector tsvector;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'study_notes_visibility_chk'
      AND conrelid = 'public.study_notes'::regclass
  ) THEN
    ALTER TABLE public.study_notes
      ADD CONSTRAINT study_notes_visibility_chk
      CHECK (visibility IN ('public', 'private'));
  END IF;
END;
$$;

-- Helper: normalize raw note_type / resource_type codes to canonical document types
CREATE OR REPLACE FUNCTION public.normalize_academic_document_type(p_raw text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_clean text := lower(btrim(coalesce(p_raw, '')));
BEGIN
  CASE v_clean
    WHEN 'lecture_notes' THEN RETURN 'Lecture Notes';
    WHEN 'lecture notes' THEN RETURN 'Lecture Notes';
    WHEN 'notes' THEN RETURN 'Lecture Notes';
    WHEN 'past_exam' THEN RETURN 'Past Paper';
    WHEN 'past_paper' THEN RETURN 'Past Paper';
    WHEN 'past paper' THEN RETURN 'Past Paper';
    WHEN 'lab_manual' THEN RETURN 'Lab Manual';
    WHEN 'lab manual' THEN RETURN 'Lab Manual';
    WHEN 'summary' THEN RETURN 'Summary';
    WHEN 'cheat_sheet' THEN RETURN 'Cheat Sheet';
    WHEN 'cheat sheet' THEN RETURN 'Cheat Sheet';
    ELSE
      IF btrim(coalesce(p_raw, '')) = '' THEN
        RETURN 'Lecture Notes';
      END IF;
      RETURN initcap(replace(btrim(p_raw), '_', ' '));
  END CASE;
END;
$$;

-- Helper: flatten study_notes.pages JSONB array into clean searchable plain text
CREATE OR REPLACE FUNCTION public.extract_plain_text_from_note_payload(
  p_extracted_text text,
  p_content text,
  p_description text,
  p_summary text,
  p_pages jsonb
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_page_text text := '';
  v_combined text := '';
BEGIN
  IF btrim(coalesce(p_extracted_text, '')) <> '' THEN
    RETURN btrim(regexp_replace(p_extracted_text, '\s+', ' ', 'g'));
  END IF;

  IF jsonb_typeof(p_pages) = 'array' THEN
    SELECT string_agg(
      trim(both ' ' from concat_ws(
        E'\n',
        nullif(elem->>'sectionTitle', ''),
        nullif(elem->>'content', ''),
        CASE
          WHEN jsonb_typeof(elem->'keyFormulasOrPoints') = 'array' THEN (
            SELECT string_agg(val, ', ')
            FROM jsonb_array_elements_text(elem->'keyFormulasOrPoints') AS val
          )
          ELSE NULL
        END
      )),
      E'\n\n'
    )
    INTO v_page_text
    FROM jsonb_array_elements(p_pages) AS elem;
  END IF;

  v_combined := trim(both E'\n ' from concat_ws(
    E'\n\n',
    nullif(btrim(coalesce(p_summary, '')), ''),
    nullif(btrim(coalesce(p_description, '')), ''),
    nullif(btrim(coalesce(p_content, '')), ''),
    nullif(btrim(coalesce(v_page_text, '')), '')
  ));

  RETURN coalesce(v_combined, '');
END;
$$;

-- Helper: build weighted PostgreSQL full-text search vector
CREATE OR REPLACE FUNCTION public.compute_study_note_search_vector(
  p_title text,
  p_subject text,
  p_course_code text,
  p_degree_program text,
  p_extracted_text text
)
RETURNS tsvector
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    setweight(to_tsvector('english', coalesce(p_title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(p_course_code, '') || ' ' || coalesce(p_subject, '') || ' ' || coalesce(p_degree_program, '')), 'B') ||
    setweight(to_tsvector('english', left(coalesce(p_extracted_text, ''), 250000)), 'C');
$$;

-- Trigger: keep visibility, document_type, extracted_text, and search_vector synchronized
CREATE OR REPLACE FUNCTION public.sync_study_notes_connector_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_program_title text;
BEGIN
  -- Keep visibility strictly synchronized with is_public and is_restricted
  IF TG_OP = 'INSERT' THEN
    IF NEW.visibility = 'private' OR coalesce(NEW.is_public, true) = false OR coalesce(NEW.is_restricted, false) = true THEN
      NEW.visibility := 'private';
      NEW.is_public := false;
    ELSE
      NEW.visibility := 'public';
      NEW.is_public := true;
    END IF;
  ELSE
    IF NEW.visibility IS DISTINCT FROM OLD.visibility THEN
      IF NEW.visibility = 'private' THEN
        NEW.is_public := false;
      ELSE
        NEW.visibility := 'public';
        NEW.is_public := CASE WHEN coalesce(NEW.is_restricted, false) THEN false ELSE true END;
        IF NEW.is_public = false THEN
          NEW.visibility := 'private';
        END IF;
      END IF;
    ELSIF NEW.is_public IS DISTINCT FROM OLD.is_public OR NEW.is_restricted IS DISTINCT FROM OLD.is_restricted THEN
      IF coalesce(NEW.is_public, true) = false OR coalesce(NEW.is_restricted, false) = true THEN
        NEW.visibility := 'private';
      ELSE
        NEW.visibility := 'public';
      END IF;
    END IF;
  END IF;

  -- Normalize document_type if empty or slug-formatted
  IF btrim(coalesce(NEW.document_type, '')) = '' OR NEW.document_type ~ '^[a-z_]+$' THEN
    NEW.document_type := public.normalize_academic_document_type(
      coalesce(nullif(btrim(NEW.document_type), ''), nullif(btrim(NEW.note_type), ''), nullif(btrim(NEW.resource_type), ''))
    );
  END IF;

  -- Populate degree_program automatically from academic_programs (if table exists) or pages metadata when blank
  IF btrim(coalesce(NEW.degree_program, '')) = '' THEN
    IF NEW.program_id IS NOT NULL AND to_regclass('public.academic_programs') IS NOT NULL THEN
      EXECUTE 'SELECT coalesce(nullif(btrim(ap.name), ''''), ap.title) FROM public.academic_programs ap WHERE ap.id = $1 LIMIT 1'
      INTO v_program_title
      USING NEW.program_id;
    END IF;

    IF v_program_title IS NULL AND jsonb_typeof(NEW.pages) = 'array' AND jsonb_array_length(NEW.pages) > 0 THEN
      v_program_title := nullif(btrim(NEW.pages->0->'_xeusarMeta'->>'programName'), '');
    END IF;

    NEW.degree_program := coalesce(v_program_title, '');
  END IF;

  -- Ensure extracted_text is cleanly populated
  NEW.extracted_text := public.extract_plain_text_from_note_payload(
    NEW.extracted_text,
    NEW.content,
    NEW.description,
    NEW.summary,
    NEW.pages
  );

  -- Compute weighted full-text search index vector
  NEW.search_vector := public.compute_study_note_search_vector(
    NEW.title,
    NEW.subject,
    NEW.course_code,
    NEW.degree_program,
    NEW.extracted_text
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_study_notes_connector_metadata ON public.study_notes;
CREATE TRIGGER trg_sync_study_notes_connector_metadata
  BEFORE INSERT OR UPDATE ON public.study_notes
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_study_notes_connector_metadata();

-- Backfill existing records cleanly (without statically referencing optional tables)
UPDATE public.study_notes sn
SET
  visibility = CASE
    WHEN coalesce(sn.is_public, true) = false OR coalesce(sn.is_restricted, false) = true THEN 'private'
    ELSE 'public'
  END,
  document_type = public.normalize_academic_document_type(
    coalesce(nullif(btrim(sn.note_type), ''), nullif(btrim(sn.resource_type), ''), sn.document_type)
  ),
  degree_program = coalesce(
    nullif(btrim(sn.degree_program), ''),
    CASE WHEN jsonb_typeof(sn.pages) = 'array' AND jsonb_array_length(sn.pages) > 0
      THEN nullif(btrim(sn.pages->0->'_xeusarMeta'->>'programName'), '')
      ELSE NULL
    END,
    ''
  ),
  extracted_text = public.extract_plain_text_from_note_payload(
    sn.extracted_text,
    sn.content,
    sn.description,
    sn.summary,
    sn.pages
  );

DO $$
BEGIN
  IF to_regclass('public.academic_programs') IS NOT NULL THEN
    EXECUTE '
      UPDATE public.study_notes sn
      SET degree_program = coalesce(nullif(btrim(ap.name), ''''), ap.title)
      FROM public.academic_programs ap
      WHERE sn.program_id = ap.id
        AND btrim(coalesce(sn.degree_program, '''')) = ''''
    ';
  END IF;
END;
$$;

UPDATE public.study_notes sn
SET search_vector = public.compute_study_note_search_vector(
  sn.title,
  sn.subject,
  sn.course_code,
  sn.degree_program,
  sn.extracted_text
);

-- Indexes for fast public FTS & filtering
CREATE INDEX IF NOT EXISTS idx_study_notes_search_vector
  ON public.study_notes USING GIN (search_vector);

CREATE INDEX IF NOT EXISTS idx_study_notes_visibility_public_created
  ON public.study_notes (created_at DESC)
  WHERE visibility = 'public';

CREATE INDEX IF NOT EXISTS idx_study_notes_connector_filters
  ON public.study_notes (visibility, subject, course_code, document_type);

-- Canonical public.notes read projection matching exact connector contract
CREATE OR REPLACE VIEW public.notes
WITH (security_invoker = true)
AS
SELECT
  sn.id,
  sn.title,
  sn.subject,
  sn.course_code,
  sn.degree_program,
  sn.document_type,
  sn.extracted_text,
  sn.file_url,
  sn.visibility,
  sn.created_at,
  sn.uploader_id,
  sn.search_vector
FROM public.study_notes sn;

-- -----------------------------------------------------------------------------
-- 2. CONNECTOR API KEYS & PER-KEY RATE LIMITING TABLES
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.connector_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  key_prefix text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  owner_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  scopes text[] NOT NULL DEFAULT ARRAY['notes:read']::text[],
  rate_limit_per_minute integer NOT NULL DEFAULT 60,
  is_active boolean NOT NULL DEFAULT true,
  last_used_at timestamptz DEFAULT NULL,
  revoked_at timestamptz DEFAULT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT connector_api_keys_name_chk CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  CONSTRAINT connector_api_keys_rate_chk CHECK (rate_limit_per_minute BETWEEN 1 AND 1000)
);

CREATE TABLE IF NOT EXISTS public.connector_rate_limits (
  key_id uuid NOT NULL REFERENCES public.connector_api_keys(id) ON DELETE CASCADE,
  window_minute timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (key_id, window_minute)
);

CREATE INDEX IF NOT EXISTS idx_connector_api_keys_hash_active
  ON public.connector_api_keys (key_hash)
  WHERE is_active = true AND revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_connector_rate_limits_window
  ON public.connector_rate_limits (window_minute);

DROP TRIGGER IF EXISTS trg_connector_api_keys_updated_at ON public.connector_api_keys;
CREATE TRIGGER trg_connector_api_keys_updated_at
  BEFORE UPDATE ON public.connector_api_keys
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.connector_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connector_rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "connector_api_keys_owner_select" ON public.connector_api_keys;
CREATE POLICY "connector_api_keys_owner_select"
  ON public.connector_api_keys
  FOR SELECT
  TO authenticated
  USING (owner_id = auth.uid() OR public.is_platform_admin());

DROP POLICY IF EXISTS "connector_api_keys_owner_insert" ON public.connector_api_keys;
CREATE POLICY "connector_api_keys_owner_insert"
  ON public.connector_api_keys
  FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid() OR public.is_platform_admin());

DROP POLICY IF EXISTS "connector_api_keys_owner_update" ON public.connector_api_keys;
CREATE POLICY "connector_api_keys_owner_update"
  ON public.connector_api_keys
  FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid() OR public.is_platform_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_platform_admin());

DROP POLICY IF EXISTS "connector_api_keys_owner_delete" ON public.connector_api_keys;
CREATE POLICY "connector_api_keys_owner_delete"
  ON public.connector_api_keys
  FOR DELETE
  TO authenticated
  USING (owner_id = auth.uid() OR public.is_platform_admin());

-- Lock down direct client access to connector_rate_limits (accessed via SECURITY DEFINER / service_role)
REVOKE ALL ON public.connector_rate_limits FROM anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. ATOMIC API KEY VERIFICATION & PER-KEY RATE LIMITING RPC
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_connector_api_key_and_rate_limit(
  p_key_hash text,
  p_default_limit integer DEFAULT 60
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_key public.connector_api_keys;
  v_window timestamptz := date_trunc('minute', now());
  v_limit integer;
  v_count integer;
  v_reset_epoch bigint;
BEGIN
  IF p_key_hash IS NULL OR btrim(p_key_hash) = '' THEN
    RETURN jsonb_build_object('valid', false, 'allowed', false, 'reason', 'missing_key');
  END IF;

  SELECT *
  INTO v_key
  FROM public.connector_api_keys k
  WHERE k.key_hash = btrim(p_key_hash)
    AND k.is_active = true
    AND k.revoked_at IS NULL
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'allowed', false, 'reason', 'invalid_key');
  END IF;

  v_limit := GREATEST(1, coalesce(v_key.rate_limit_per_minute, p_default_limit, 60));

  INSERT INTO public.connector_rate_limits (key_id, window_minute, request_count)
  VALUES (v_key.id, v_window, 1)
  ON CONFLICT (key_id, window_minute) DO UPDATE
    SET request_count = public.connector_rate_limits.request_count + 1
  RETURNING request_count INTO v_count;

  UPDATE public.connector_api_keys
  SET last_used_at = now()
  WHERE id = v_key.id;

  -- Prune expired rate-limit buckets older than 2 hours
  DELETE FROM public.connector_rate_limits
  WHERE window_minute < (now() - interval '2 hours');

  v_reset_epoch := extract(epoch FROM (v_window + interval '1 minute'))::bigint;

  RETURN jsonb_build_object(
    'valid', true,
    'allowed', v_count <= v_limit,
    'key_id', v_key.id,
    'key_name', v_key.name,
    'scopes', v_key.scopes,
    'limit', v_limit,
    'current_count', v_count,
    'remaining', GREATEST(0, v_limit - v_count),
    'reset_epoch', v_reset_epoch
  );
END;
$$;

ALTER FUNCTION public.verify_connector_api_key_and_rate_limit(text, integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.verify_connector_api_key_and_rate_limit(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_connector_api_key_and_rate_limit(text, integer) TO service_role;

-- -----------------------------------------------------------------------------
-- 4. RANKED PUBLIC FULL-TEXT SEARCH & SINGLE-RECORD RETRIEVAL RPCs
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.search_public_academic_notes(
  p_query text DEFAULT '',
  p_subject text DEFAULT NULL,
  p_course_code text DEFAULT NULL,
  p_document_type text DEFAULT NULL,
  p_limit integer DEFAULT 5
)
RETURNS TABLE (
  id text,
  title text,
  subject text,
  course_code text,
  degree_program text,
  document_type text,
  snippet text,
  source_url text,
  created_at timestamptz,
  rank real
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_clean_query text := btrim(coalesce(p_query, ''));
  v_limit integer := LEAST(10, GREATEST(1, coalesce(p_limit, 5)));
  v_tsquery tsquery;
BEGIN
  IF v_clean_query <> '' THEN
    BEGIN
      v_tsquery := websearch_to_tsquery('english', v_clean_query);
    EXCEPTION WHEN OTHERS THEN
      v_tsquery := plainto_tsquery('english', v_clean_query);
    END;
  END IF;

  RETURN QUERY
  SELECT
    sn.id,
    sn.title,
    sn.subject,
    coalesce(sn.course_code, '') AS course_code,
    coalesce(sn.degree_program, '') AS degree_program,
    coalesce(sn.document_type, public.normalize_academic_document_type(sn.note_type)) AS document_type,
    CASE
      WHEN v_tsquery IS NOT NULL AND v_tsquery::text <> '' THEN
        coalesce(
          nullif(
            btrim(
              replace(
                replace(
                  ts_headline(
                    'english',
                    coalesce(nullif(sn.extracted_text, ''), sn.description, sn.title),
                    v_tsquery,
                    'MaxWords=75, MinWords=18, ShortWord=2, HighlightAll=FALSE'
                  ),
                  '<b>',
                  ''
                ),
                '</b>',
                ''
              )
            ),
            ''
          ),
          left(coalesce(nullif(sn.extracted_text, ''), sn.description, sn.title), 540)
        )
      ELSE
        left(coalesce(nullif(sn.extracted_text, ''), sn.description, sn.title), 540)
    END AS snippet,
    coalesce(sn.file_url, '') AS source_url,
    sn.created_at,
    CASE
      WHEN v_tsquery IS NOT NULL AND v_tsquery::text <> '' THEN
        ts_rank_cd(coalesce(sn.search_vector, to_tsvector('english', sn.title)), v_tsquery)
      ELSE
        1.0::real
    END AS rank
  FROM public.study_notes sn
  WHERE sn.visibility = 'public'
    AND coalesce(sn.is_public, true) = true
    AND coalesce(sn.is_restricted, false) = false
    AND coalesce(sn.is_published, true) = true
    AND coalesce(sn.moderation_status, 'approved') IN ('approved', 'active', 'published')
    AND (
      nullif(btrim(coalesce(p_subject, '')), '') IS NULL
      OR lower(sn.subject) = lower(btrim(p_subject))
      OR sn.subject ILIKE ('%' || btrim(p_subject) || '%')
    )
    AND (
      nullif(btrim(coalesce(p_course_code, '')), '') IS NULL
      OR replace(upper(coalesce(sn.course_code, '')), ' ', '') = replace(upper(btrim(p_course_code)), ' ', '')
      OR upper(coalesce(sn.course_code, '')) ILIKE ('%' || upper(btrim(p_course_code)) || '%')
    )
    AND (
      nullif(btrim(coalesce(p_document_type, '')), '') IS NULL
      OR lower(coalesce(sn.document_type, '')) = lower(btrim(p_document_type))
      OR lower(coalesce(sn.note_type, '')) = lower(btrim(p_document_type))
      OR lower(coalesce(sn.document_type, '')) = lower(public.normalize_academic_document_type(p_document_type))
    )
    AND (
      v_clean_query = ''
      OR (v_tsquery IS NOT NULL AND v_tsquery::text <> '' AND sn.search_vector @@ v_tsquery)
      OR sn.title ILIKE ('%' || v_clean_query || '%')
      OR sn.course_code ILIKE ('%' || v_clean_query || '%')
      OR sn.subject ILIKE ('%' || v_clean_query || '%')
      OR sn.extracted_text ILIKE ('%' || v_clean_query || '%')
    )
  ORDER BY
    rank DESC,
    sn.created_at DESC
  LIMIT v_limit;
END;
$$;

ALTER FUNCTION public.search_public_academic_notes(text, text, text, text, integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.search_public_academic_notes(text, text, text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_public_academic_notes(text, text, text, text, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.get_public_academic_note(p_note_id text)
RETURNS TABLE (
  id text,
  title text,
  subject text,
  course_code text,
  degree_program text,
  document_type text,
  extracted_text text,
  file_url text,
  visibility text,
  uploader_id uuid,
  author_name text,
  author_university text,
  professor text,
  academic_year text,
  semester text,
  page_count integer,
  tags text[],
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    sn.id,
    sn.title,
    sn.subject,
    coalesce(sn.course_code, '') AS course_code,
    coalesce(sn.degree_program, '') AS degree_program,
    coalesce(sn.document_type, public.normalize_academic_document_type(sn.note_type)) AS document_type,
    coalesce(nullif(sn.extracted_text, ''), sn.description, '') AS extracted_text,
    coalesce(sn.file_url, '') AS file_url,
    sn.visibility,
    sn.uploader_id,
    sn.author_name,
    sn.author_university,
    coalesce(sn.professor, '') AS professor,
    coalesce(sn.academic_year, '') AS academic_year,
    coalesce(sn.semester, '') AS semester,
    sn.page_count,
    sn.tags,
    sn.created_at
  FROM public.study_notes sn
  WHERE sn.id = p_note_id
    AND sn.visibility = 'public'
    AND coalesce(sn.is_public, true) = true
    AND coalesce(sn.is_restricted, false) = false
    AND coalesce(sn.is_published, true) = true
    AND coalesce(sn.moderation_status, 'approved') IN ('approved', 'active', 'published')
  LIMIT 1;
$$;

ALTER FUNCTION public.get_public_academic_note(text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_public_academic_note(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_academic_note(text) TO service_role;

-- -----------------------------------------------------------------------------
-- 5. TEXT EXTRACTION QUEUE / TRIGGER HOOK NOTES
--    Updates study_notes.extracted_text & search_vector from Edge Function
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_study_note_extracted_text(
  p_note_id text,
  p_extracted_text text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_updated integer;
BEGIN
  UPDATE public.study_notes
  SET
    extracted_text = btrim(coalesce(p_extracted_text, '')),
    updated_at = now()
  WHERE id = p_note_id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

ALTER FUNCTION public.update_study_note_extracted_text(text, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.update_study_note_extracted_text(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_study_note_extracted_text(text, text) TO service_role;

COMMIT;
