-- SYNORA Mart AI knowledge base: curated, multilingual and searchable.
BEGIN;

CREATE TABLE IF NOT EXISTS public.ai_knowledge_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  language text NOT NULL CHECK (language IN ('ht','fr','en','es','multi')),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 3 AND 240),
  content text NOT NULL CHECK (length(trim(content)) BETWEEN 20 AND 20000),
  keywords text[] NOT NULL DEFAULT ARRAY[]::text[],
  source_label text NOT NULL,
  source_url text,
  content_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  created_by uuid REFERENCES public.profiles(id),
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_vector tsvector NOT NULL DEFAULT ''::tsvector
);

CREATE OR REPLACE FUNCTION public.ai_knowledge_entries_search_vector_update()
RETURNS trigger LANGUAGE plpgsql AS $func$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('simple'::regconfig, coalesce(NEW.title,'')), 'A') ||
    setweight(to_tsvector('simple'::regconfig, coalesce(array_to_string(NEW.keywords,' '),'')), 'A') ||
    setweight(to_tsvector('simple'::regconfig, coalesce(NEW.category,'')), 'B') ||
    setweight(to_tsvector('simple'::regconfig, coalesce(NEW.content,'')), 'C');
  NEW.updated_at := now();
  RETURN NEW;
END;
$func$;

DROP TRIGGER IF EXISTS ai_knowledge_entries_search_vector_trigger ON public.ai_knowledge_entries;
CREATE TRIGGER ai_knowledge_entries_search_vector_trigger
BEFORE INSERT OR UPDATE OF category, language, title, content, keywords
ON public.ai_knowledge_entries
FOR EACH ROW EXECUTE FUNCTION public.ai_knowledge_entries_search_vector_update();

CREATE INDEX IF NOT EXISTS ai_knowledge_search_idx
  ON public.ai_knowledge_entries USING GIN(search_vector);
CREATE INDEX IF NOT EXISTS ai_knowledge_status_category_idx
  ON public.ai_knowledge_entries(status, category, language);
CREATE INDEX IF NOT EXISTS ai_knowledge_created_idx
  ON public.ai_knowledge_entries(created_at DESC);

CREATE TABLE IF NOT EXISTS public.ai_knowledge_import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  imported_by uuid NOT NULL REFERENCES public.profiles(id),
  source_label text NOT NULL,
  submitted_count integer NOT NULL DEFAULT 0,
  inserted_count integer NOT NULL DEFAULT 0,
  duplicate_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_knowledge_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_knowledge_import_batches ENABLE ROW LEVEL SECURITY;

COMMIT;
