-- ============================================================================
-- SKEMA LENGKAP DATABASE VERSI 7 (UNTUK INSTALASI BARU)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.families (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  invite_code TEXT UNIQUE NOT NULL,
  telegram_chat_id TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member',
  display_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(family_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.buckets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  percentage NUMERIC NOT NULL DEFAULT 0,
  color TEXT DEFAULT '#10b981',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.incomes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  amount NUMERIC NOT NULL,
  source TEXT NOT NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  receipt_url TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.income_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  income_id UUID NOT NULL REFERENCES public.incomes(id) ON DELETE CASCADE,
  bucket_id UUID NOT NULL REFERENCES public.buckets(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL
);

CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  bucket_id UUID NOT NULL REFERENCES public.buckets(id),
  amount NUMERIC NOT NULL,
  description TEXT NOT NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  receipt_url TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.families ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "families_access" ON public.families FOR ALL TO authenticated
USING (id IN (SELECT family_id FROM public.family_members WHERE user_id = auth.uid()) OR true)
WITH CHECK (true);

CREATE POLICY "family_members_access" ON public.family_members FOR ALL TO authenticated
USING (family_id IN (SELECT family_id FROM public.family_members WHERE user_id = auth.uid()) OR user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "buckets_access" ON public.buckets FOR ALL TO authenticated
USING (family_id IN (SELECT family_id FROM public.family_members WHERE user_id = auth.uid()))
WITH CHECK (family_id IN (SELECT family_id FROM public.family_members WHERE user_id = auth.uid()));

CREATE POLICY "incomes_access" ON public.incomes FOR ALL TO authenticated
USING (family_id IN (SELECT family_id FROM public.family_members WHERE user_id = auth.uid()))
WITH CHECK (family_id IN (SELECT family_id FROM public.family_members WHERE user_id = auth.uid()));

CREATE POLICY "income_allocations_access" ON public.income_allocations FOR ALL TO authenticated
USING (income_id IN (SELECT id FROM public.incomes WHERE family_id IN (SELECT family_id FROM public.family_members WHERE user_id = auth.uid())));

CREATE POLICY "expenses_access" ON public.expenses FOR ALL TO authenticated
USING (family_id IN (SELECT family_id FROM public.family_members WHERE user_id = auth.uid()))
WITH CHECK (family_id IN (SELECT family_id FROM public.family_members WHERE user_id = auth.uid()));

-- RPC Alokasi Otomatis
CREATE OR REPLACE FUNCTION public.add_income_with_allocation(
  p_family_id UUID,
  p_user_id UUID,
  p_amount NUMERIC,
  p_source TEXT,
  p_date DATE DEFAULT CURRENT_DATE,
  p_notes TEXT DEFAULT NULL,
  p_receipt_url TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_income_id UUID;
  v_bucket RECORD;
BEGIN
  INSERT INTO public.incomes (family_id, user_id, amount, source, date, notes, receipt_url)
  VALUES (p_family_id, p_user_id, p_amount, p_source, p_date, p_notes, p_receipt_url)
  RETURNING id INTO v_income_id;

  FOR v_bucket IN
    SELECT id, percentage FROM public.buckets WHERE family_id = p_family_id AND percentage > 0
  LOOP
    INSERT INTO public.income_allocations (income_id, bucket_id, amount)
    VALUES (v_income_id, v_bucket.id, ROUND((p_amount * v_bucket.percentage / 100.0), 2));
  END LOOP;

  RETURN v_income_id;
END;
$$;

-- Storage Bucket Privat 'receipts'
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Anggota keluarga dapat mengunggah nota"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'receipts'
  AND (storage.foldername(name))[1] IN (
    SELECT family_id::text FROM public.family_members WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Anggota keluarga dapat melihat nota"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'receipts'
  AND (storage.foldername(name))[1] IN (
    SELECT family_id::text FROM public.family_members WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Anggota keluarga dapat menghapus nota"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'receipts'
  AND (storage.foldername(name))[1] IN (
    SELECT family_id::text FROM public.family_members WHERE user_id = auth.uid()
  )
);

ALTER PUBLICATION supabase_realtime ADD TABLE public.incomes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.expenses;
