-- FizioAI Migration 003: Closed-Loop Patient Callback Requests & Pain Analytics Indexes
-- Run this in Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.callback_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES public.plans(id) ON DELETE CASCADE,
  physio_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pain_level TEXT NOT NULL DEFAULT 'mild' CHECK (pain_level IN ('none', 'mild', 'sharp')),
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_callbacks_physio_status
  ON public.callback_requests(physio_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_completions_patient_date
  ON public.completions(patient_id, completed_date DESC);

ALTER TABLE public.callback_requests ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE public.callback_requests TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.callback_requests TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'callback_requests' AND policyname = 'callbacks_physio_all'
  ) THEN
    CREATE POLICY callbacks_physio_all ON public.callback_requests
      FOR ALL
      USING (physio_id = auth.uid())
      WITH CHECK (physio_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'callback_requests' AND policyname = 'callbacks_patient_read'
  ) THEN
    CREATE POLICY callbacks_patient_read ON public.callback_requests
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.patients p
          WHERE p.id = patient_id AND p.user_id = auth.uid()
        )
      );
  END IF;
END $$;
