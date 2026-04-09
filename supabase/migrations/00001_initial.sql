-- BuildSwift initial schema (Supabase Postgres + RLS)

-- Profiles (1:1 with auth.users)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text,
  company_name text,
  logo_url text,
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro')),
  subscription_status text NOT NULL DEFAULT 'active'
    CHECK (subscription_status IN ('active', 'past_due', 'canceled')),
  stripe_customer_id text UNIQUE,
  stripe_subscription_id text UNIQUE,
  current_period_end timestamptz,
  cancel_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('rfi', 'submittal', 'change_order')),
  title text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'final')),
  approval_state text CHECK (approval_state IS NULL OR approval_state IN ('pending', 'approved', 'rejected')),
  cost_breakdown jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX documents_project_id_idx ON public.documents (project_id);
CREATE INDEX documents_user_id_idx ON public.documents (user_id);

CREATE TABLE public.document_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents (id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  filename text NOT NULL,
  mime_type text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX document_attachments_document_id_idx ON public.document_attachments (document_id);

CREATE TABLE public.document_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_document_id uuid NOT NULL REFERENCES public.documents (id) ON DELETE CASCADE,
  target_document_id uuid NOT NULL REFERENCES public.documents (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT document_links_distinct CHECK (source_document_id <> target_document_id),
  CONSTRAINT document_links_unique_pair UNIQUE (source_document_id, target_document_id)
);

CREATE TABLE public.review_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents (id) ON DELETE CASCADE,
  reviewer_email text NOT NULL,
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  expires_at timestamptz,
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT review_invitations_unique_email UNIQUE (document_id, reviewer_email)
);

CREATE INDEX review_invitations_document_id_idx ON public.review_invitations (document_id);
CREATE INDEX review_invitations_token_idx ON public.review_invitations (token);

CREATE TABLE public.document_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_id uuid NOT NULL REFERENCES public.review_invitations (id) ON DELETE CASCADE,
  decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  notes text NOT NULL DEFAULT '',
  signature_name text NOT NULL,
  signature_image_path text,
  ip_address text,
  responded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT document_reviews_one_per_invitation UNIQUE (invitation_id)
);

CREATE TABLE public.usage_monthly (
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  period text NOT NULL,
  document_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, period)
);

CREATE TABLE public.status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents (id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  note text,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX status_history_document_id_idx ON public.status_history (document_id);

-- Updated_at helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();

CREATE TRIGGER documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();

-- New user -> profile
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email);
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_monthly ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_history ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Projects
CREATE POLICY "projects_all_own" ON public.projects FOR ALL USING (auth.uid() = user_id);

-- Documents
CREATE POLICY "documents_all_own" ON public.documents FOR ALL USING (auth.uid() = user_id);

-- Attachments (via document ownership)
CREATE POLICY "attachments_select_own" ON public.document_attachments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_attachments.document_id AND d.user_id = auth.uid()
    )
  );
CREATE POLICY "attachments_insert_own" ON public.document_attachments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_attachments.document_id AND d.user_id = auth.uid()
    )
  );
CREATE POLICY "attachments_delete_own" ON public.document_attachments FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_attachments.document_id AND d.user_id = auth.uid()
    )
  );

-- Document links
CREATE POLICY "links_select_own" ON public.document_links FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_links.source_document_id AND d.user_id = auth.uid()
    )
  );
CREATE POLICY "links_insert_own" ON public.document_links FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_links.source_document_id AND d.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.documents d2
      WHERE d2.id = document_links.target_document_id AND d2.user_id = auth.uid()
    )
  );
CREATE POLICY "links_delete_own" ON public.document_links FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_links.source_document_id AND d.user_id = auth.uid()
    )
  );

-- Review invitations
CREATE POLICY "invitations_all_own" ON public.review_invitations FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = review_invitations.document_id AND d.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = review_invitations.document_id AND d.user_id = auth.uid()
    )
  );

-- Document reviews (owner read-only; writes via service role in API)
CREATE POLICY "reviews_select_own" ON public.document_reviews FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.review_invitations ri
      JOIN public.documents d ON d.id = ri.document_id
      WHERE ri.id = document_reviews.invitation_id AND d.user_id = auth.uid()
    )
  );

-- Usage
CREATE POLICY "usage_all_own" ON public.usage_monthly FOR ALL USING (auth.uid() = user_id);

-- Status history
CREATE POLICY "history_select_own" ON public.status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = status_history.document_id AND d.user_id = auth.uid()
    )
  );
CREATE POLICY "history_insert_own" ON public.status_history FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = status_history.document_id AND d.user_id = auth.uid()
    )
  );

-- Storage buckets (private; app uses signed URLs / server uploads)
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('logos', 'logos', false),
  ('attachments', 'attachments', false),
  ('signatures', 'signatures', false)
ON CONFLICT (id) DO NOTHING;

-- logos: objects stored as {user_id}/...
CREATE POLICY "logos_select_own"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'logos' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "logos_insert_own"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'logos' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "logos_update_own"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'logos' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "logos_delete_own"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'logos' AND (storage.foldername(name))[1] = auth.uid()::text);

-- attachments: {document_id}/...
CREATE POLICY "attachments_storage_select"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'attachments'
    AND EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id::text = (storage.foldername(name))[1] AND d.user_id = auth.uid()
    )
  );

CREATE POLICY "attachments_storage_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'attachments'
    AND EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id::text = (storage.foldername(name))[1] AND d.user_id = auth.uid()
    )
  );

CREATE POLICY "attachments_storage_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'attachments'
    AND EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id::text = (storage.foldername(name))[1] AND d.user_id = auth.uid()
    )
  );

-- signatures: uploaded by service role only (no user policies)
