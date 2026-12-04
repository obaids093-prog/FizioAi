-- FizioAI Migration 002: Full Patient, Plan & Profile Management + Storage RLS
-- Run this in Supabase SQL Editor.

-- 1. Extend profiles with clinic & preferences metadata
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS clinic_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS specialization TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS registration_number TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS default_language TEXT NOT NULL DEFAULT 'ur' CHECK (default_language IN ('en', 'ur')),
  ADD COLUMN IF NOT EXISTS whatsapp_template TEXT NOT NULL DEFAULT E'Assalam-o-Alaikum {patient_name}, here is your FizioAI home exercise plan:\n\n{url}\n\nNote: {precautions}';

-- Repair any existing rows that stored literal backslash-n characters from earlier runs
UPDATE public.profiles
SET whatsapp_template = replace(whatsapp_template, '\n', chr(10))
WHERE whatsapp_template LIKE '%\n%';

-- 2. Extend patients with age, phone, notes, and soft archive timestamp
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS age INTEGER CHECK (age IS NULL OR (age >= 0 AND age <= 120)),
  ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS notes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

-- 3. Extend plans with soft archive timestamp
ALTER TABLE public.plans
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_patients_archived ON public.patients(physio_id, archived_at);
CREATE INDEX IF NOT EXISTS idx_plans_archived ON public.plans(physio_id, archived_at);

-- 4. Supabase Storage bucket for physio profile avatars
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  3145728,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS policies: physio can only write/delete inside their own uid folder
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'avatars_public_read'
  ) THEN
    CREATE POLICY avatars_public_read ON storage.objects
      FOR SELECT USING (bucket_id = 'avatars');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'avatars_owner_write'
  ) THEN
    CREATE POLICY avatars_owner_write ON storage.objects
      FOR INSERT WITH CHECK (
        bucket_id = 'avatars'
        AND auth.uid()::text = (storage.foldername(name))[1]
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'avatars_owner_update'
  ) THEN
    CREATE POLICY avatars_owner_update ON storage.objects
      FOR UPDATE USING (
        bucket_id = 'avatars'
        AND auth.uid()::text = (storage.foldername(name))[1]
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'avatars_owner_delete'
  ) THEN
    CREATE POLICY avatars_owner_delete ON storage.objects
      FOR DELETE USING (
        bucket_id = 'avatars'
        AND auth.uid()::text = (storage.foldername(name))[1]
      );
  END IF;
END $$;
