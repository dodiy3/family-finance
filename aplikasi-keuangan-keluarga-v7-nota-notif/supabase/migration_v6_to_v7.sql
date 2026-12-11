-- ============================================================================
-- MIGRASI DATABASE DARI VERSI 6 KE VERSI 7
-- Fitur: Foto Bukti Nota Opsional, Realtime Notifications & Telegram Chat ID
-- ============================================================================

-- 1. Tambah kolom opsional receipt_url pada tabel incomes & expenses
ALTER TABLE public.incomes
ADD COLUMN IF NOT EXISTS receipt_url TEXT DEFAULT NULL;

ALTER TABLE public.expenses
ADD COLUMN IF NOT EXISTS receipt_url TEXT DEFAULT NULL;

-- 2. Tambah kolom telegram_chat_id pada tabel families
ALTER TABLE public.families
ADD COLUMN IF NOT EXISTS telegram_chat_id TEXT DEFAULT NULL;

-- 3. Perbarui fungsi RPC add_income_with_allocation agar menerima p_receipt_url (opsional)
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

-- 4. Buat Storage Bucket privat bernama 'receipts'
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', false)
ON CONFLICT (id) DO NOTHING;

-- 5. Kebijakan RLS Storage untuk anggota keluarga dengan family_id sama
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Anggota keluarga dapat mengunggah nota' AND tablename = 'objects'
  ) THEN
    CREATE POLICY "Anggota keluarga dapat mengunggah nota"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
      bucket_id = 'receipts'
      AND (storage.foldername(name))[1] IN (
        SELECT family_id::text FROM public.family_members WHERE user_id = auth.uid()
      )
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Anggota keluarga dapat melihat nota' AND tablename = 'objects'
  ) THEN
    CREATE POLICY "Anggota keluarga dapat melihat nota"
    ON storage.objects FOR SELECT TO authenticated
    USING (
      bucket_id = 'receipts'
      AND (storage.foldername(name))[1] IN (
        SELECT family_id::text FROM public.family_members WHERE user_id = auth.uid()
      )
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Anggota keluarga dapat menghapus nota' AND tablename = 'objects'
  ) THEN
    CREATE POLICY "Anggota keluarga dapat menghapus nota"
    ON storage.objects FOR DELETE TO authenticated
    USING (
      bucket_id = 'receipts'
      AND (storage.foldername(name))[1] IN (
        SELECT family_id::text FROM public.family_members WHERE user_id = auth.uid()
      )
    );
  END IF;
END $$;

-- 6. Aktifkan Supabase Realtime pada tabel incomes & expenses
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'incomes'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.incomes;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'expenses'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.expenses;
  END IF;
END $$;
