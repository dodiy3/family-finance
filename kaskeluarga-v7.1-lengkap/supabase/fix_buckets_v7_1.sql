ALTER TABLE public.buckets
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.auto_fill_bucket_family_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.family_id IS NULL AND NEW.user_id IS NOT NULL THEN
    SELECT family_id INTO NEW.family_id
    FROM public.family_members
    WHERE user_id = NEW.user_id
    LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_fill_bucket_family_id ON public.buckets;
CREATE TRIGGER trg_auto_fill_bucket_family_id
BEFORE INSERT ON public.buckets
FOR EACH ROW
EXECUTE FUNCTION public.auto_fill_bucket_family_id();

NOTIFY pgrst, 'reload schema';
