-- ============================================================================
-- MIGRASI VERSI 7.3: MODE ALOKASI PEMASUKAN FLEKSIBEL (AUTO / 1 POS 100% / CUSTOM)
-- ============================================================================

-- 1. Tambahkan kolom mode alokasi pada tabel incomes
ALTER TABLE public.incomes
ADD COLUMN IF NOT EXISTS allocation_mode TEXT NOT NULL DEFAULT 'auto',
ADD COLUMN IF NOT EXISTS target_bucket_id UUID REFERENCES public.buckets(id) ON DELETE SET NULL;

-- 2. Hapus versi lama fungsi RPC agar tidak bentrok signature
DROP FUNCTION IF EXISTS public.add_income_with_allocation(UUID, UUID, NUMERIC, TEXT, DATE, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.update_income_with_allocation(UUID, NUMERIC, TEXT, DATE, TEXT, TEXT);

-- 3. Fungsi RPC Simpan Pemasukan dengan dukungan 3 Mode Alokasi
CREATE OR REPLACE FUNCTION public.add_income_with_allocation(
  p_family_id UUID,
  p_user_id UUID,
  p_amount NUMERIC,
  p_source TEXT,
  p_date DATE,
  p_notes TEXT DEFAULT NULL,
  p_receipt_url TEXT DEFAULT NULL,
  p_allocation_mode TEXT DEFAULT 'auto',
  p_target_bucket_id UUID DEFAULT NULL,
  p_custom_allocations JSONB DEFAULT '[]'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_income_id UUID;
  v_bucket RECORD;
  v_item JSONB;
BEGIN
  INSERT INTO public.incomes (
    family_id, user_id, amount, source, date, notes, receipt_url, allocation_mode, target_bucket_id
  )
  VALUES (
    p_family_id, p_user_id, p_amount, p_source, p_date, p_notes, p_receipt_url,
    COALESCE(p_allocation_mode, 'auto'), p_target_bucket_id
  )
  RETURNING id INTO v_income_id;

  IF p_allocation_mode = 'single' AND p_target_bucket_id IS NOT NULL THEN
    INSERT INTO public.income_allocations (income_id, bucket_id, amount)
    VALUES (v_income_id, p_target_bucket_id, p_amount);
  ELSIF p_allocation_mode = 'custom' AND jsonb_array_length(COALESCE(p_custom_allocations, '[]'::jsonb)) > 0 THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_custom_allocations)
    LOOP
      IF COALESCE((v_item->>'amount')::NUMERIC, 0) > 0 THEN
        INSERT INTO public.income_allocations (income_id, bucket_id, amount)
        VALUES (
          v_income_id,
          (v_item->>'bucket_id')::UUID,
          (v_item->>'amount')::NUMERIC
        );
      END IF;
    END LOOP;
  ELSE
    FOR v_bucket IN
      SELECT id, percentage FROM public.buckets WHERE family_id = p_family_id AND percentage > 0
    LOOP
      INSERT INTO public.income_allocations (income_id, bucket_id, amount)
      VALUES (v_income_id, v_bucket.id, ROUND((p_amount * v_bucket.percentage / 100.0), 2));
    END LOOP;
  END IF;

  RETURN v_income_id;
END;
$$;

-- 4. Fungsi RPC Edit Pemasukan dengan dukungan 3 Mode Alokasi
CREATE OR REPLACE FUNCTION public.update_income_with_allocation(
  p_income_id UUID,
  p_amount NUMERIC,
  p_source TEXT,
  p_date DATE,
  p_notes TEXT DEFAULT NULL,
  p_receipt_url TEXT DEFAULT NULL,
  p_allocation_mode TEXT DEFAULT 'auto',
  p_target_bucket_id UUID DEFAULT NULL,
  p_custom_allocations JSONB DEFAULT '[]'::jsonb
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_family_id UUID;
  v_bucket RECORD;
  v_item JSONB;
BEGIN
  SELECT family_id INTO v_family_id
  FROM public.incomes
  WHERE id = p_income_id;

  IF v_family_id IS NULL THEN
    RAISE EXCEPTION 'Data pemasukan tidak ditemukan';
  END IF;

  UPDATE public.incomes
  SET amount = p_amount,
      source = p_source,
      date = p_date,
      notes = p_notes,
      receipt_url = p_receipt_url,
      allocation_mode = COALESCE(p_allocation_mode, 'auto'),
      target_bucket_id = p_target_bucket_id
  WHERE id = p_income_id;

  DELETE FROM public.income_allocations WHERE income_id = p_income_id;

  IF p_allocation_mode = 'single' AND p_target_bucket_id IS NOT NULL THEN
    INSERT INTO public.income_allocations (income_id, bucket_id, amount)
    VALUES (p_income_id, p_target_bucket_id, p_amount);
  ELSIF p_allocation_mode = 'custom' AND jsonb_array_length(COALESCE(p_custom_allocations, '[]'::jsonb)) > 0 THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_custom_allocations)
    LOOP
      IF COALESCE((v_item->>'amount')::NUMERIC, 0) > 0 THEN
        INSERT INTO public.income_allocations (income_id, bucket_id, amount)
        VALUES (
          p_income_id,
          (v_item->>'bucket_id')::UUID,
          (v_item->>'amount')::NUMERIC
        );
      END IF;
    END LOOP;
  ELSE
    FOR v_bucket IN
      SELECT id, percentage FROM public.buckets WHERE family_id = v_family_id AND percentage > 0
    LOOP
      INSERT INTO public.income_allocations (income_id, bucket_id, amount)
      VALUES (p_income_id, v_bucket.id, ROUND((p_amount * v_bucket.percentage / 100.0), 2));
    END LOOP;
  END IF;
END;
$$;

-- 5. Pastikan izin baca tabel income_allocations tersedia bagi user terautentikasi
DROP POLICY IF EXISTS "income_allocations_access" ON public.income_allocations;
CREATE POLICY "income_allocations_access" ON public.income_allocations
FOR ALL TO authenticated
USING (
  income_id IN (
    SELECT id FROM public.incomes WHERE family_id IN (SELECT public.get_my_family_ids())
  )
)
WITH CHECK (
  income_id IN (
    SELECT id FROM public.incomes WHERE family_id IN (SELECT public.get_my_family_ids())
  )
);

-- 6. Segarkan schema cache API Supabase
NOTIFY pgrst, 'reload schema';
