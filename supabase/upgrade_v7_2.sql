-- ============================================================================
-- MIGRASI VERSI 7.2: SIKLUS PERIODE GAJIAN (TGL 25) & EDIT PEMASUKAN
-- ============================================================================

-- 1. Tambahkan kolom tanggal mulai siklus periode pada tabel families (default tgl 25)
ALTER TABLE public.families
ADD COLUMN IF NOT EXISTS period_start_day INTEGER NOT NULL DEFAULT 25;

-- 2. Fungsi RPC untuk mengedit pemasukan & menghitung ulang pembagian pos anggaran
CREATE OR REPLACE FUNCTION public.update_income_with_allocation(
  p_income_id UUID,
  p_amount NUMERIC,
  p_source TEXT,
  p_date DATE,
  p_notes TEXT DEFAULT NULL,
  p_receipt_url TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_family_id UUID;
  v_bucket RECORD;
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
      receipt_url = p_receipt_url
  WHERE id = p_income_id;

  DELETE FROM public.income_allocations WHERE income_id = p_income_id;

  FOR v_bucket IN
    SELECT id, percentage FROM public.buckets WHERE family_id = v_family_id AND percentage > 0
  LOOP
    INSERT INTO public.income_allocations (income_id, bucket_id, amount)
    VALUES (p_income_id, v_bucket.id, ROUND((p_amount * v_bucket.percentage / 100.0), 2));
  END LOOP;
END;
$$;

-- 3. Segarkan schema cache API Supabase
NOTIFY pgrst, 'reload schema';
