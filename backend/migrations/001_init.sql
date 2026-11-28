-- FizioAI Production Schema & Row Level Security (Supabase / PostgreSQL)
-- Run this in Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('physio', 'patient')),
  full_name TEXT NOT NULL DEFAULT '',
  preferred_lang TEXT NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'ur')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Patients (owned by a physio; optionally linked to a patient auth user)
CREATE TABLE IF NOT EXISTS public.patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  physio_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  body_area TEXT NOT NULL,
  phone TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Plans (draft until explicitly approved by physio)
CREATE TABLE IF NOT EXISTS public.plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  physio_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  body_area TEXT NOT NULL,
  original_instructions TEXT NOT NULL,
  urdu_simple TEXT NOT NULL,
  english_simple TEXT NOT NULL,
  precautions_urdu TEXT NOT NULL,
  precautions_english TEXT NOT NULL,
  schedule JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved')),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Plan Exercises
CREATE TABLE IF NOT EXISTS public.plan_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES public.plans(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  title_ur TEXT NOT NULL,
  steps_en TEXT NOT NULL,
  steps_ur TEXT NOT NULL,
  sets INTEGER NOT NULL DEFAULT 3 CHECK (sets BETWEEN 1 AND 20),
  reps INTEGER NOT NULL DEFAULT 10 CHECK (reps BETWEEN 1 AND 100),
  hold_seconds INTEGER NOT NULL DEFAULT 5 CHECK (hold_seconds BETWEEN 0 AND 300),
  time_of_day TEXT NOT NULL DEFAULT 'Morning',
  pain_warning_en TEXT NOT NULL,
  pain_warning_ur TEXT NOT NULL,
  image_url TEXT DEFAULT '',
  exercise_slug TEXT DEFAULT ''
);

-- 5. Completions (per exercise per day)
CREATE TABLE IF NOT EXISTS public.completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES public.plans(id) ON DELETE CASCADE,
  plan_exercise_id UUID NOT NULL REFERENCES public.plan_exercises(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  completed_date DATE NOT NULL DEFAULT CURRENT_DATE,
  pain_level TEXT CHECK (pain_level IN ('none', 'mild', 'sharp')),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (plan_exercise_id, completed_date)
);

-- 6. Share Links (unguessable 32+ byte token, expirable, revocable)
CREATE TABLE IF NOT EXISTS public.share_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES public.plans(id) ON DELETE CASCADE,
  physio_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_patients_physio ON public.patients(physio_id);
CREATE INDEX IF NOT EXISTS idx_plans_physio ON public.plans(physio_id);
CREATE INDEX IF NOT EXISTS idx_plans_patient ON public.plans(patient_id);
CREATE INDEX IF NOT EXISTS idx_plan_exercises_plan ON public.plan_exercises(plan_id);
CREATE INDEX IF NOT EXISTS idx_completions_patient_date ON public.completions(patient_id, completed_date);
CREATE INDEX IF NOT EXISTS idx_share_links_token ON public.share_links(token);

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Patients policies
CREATE POLICY patients_physio_all ON public.patients
  FOR ALL USING (physio_id = auth.uid()) WITH CHECK (physio_id = auth.uid());
CREATE POLICY patients_patient_select ON public.patients
  FOR SELECT USING (user_id = auth.uid());

-- Plans policies
CREATE POLICY plans_physio_all ON public.plans
  FOR ALL USING (physio_id = auth.uid()) WITH CHECK (physio_id = auth.uid());
CREATE POLICY plans_patient_select ON public.plans
  FOR SELECT USING (
    status = 'approved'
    AND EXISTS (
      SELECT 1 FROM public.patients p
      WHERE p.id = plans.patient_id AND p.user_id = auth.uid()
    )
  );

-- Plan Exercises policies
CREATE POLICY exercises_physio_all ON public.plan_exercises
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.plans pl
      WHERE pl.id = plan_exercises.plan_id AND pl.physio_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.plans pl
      WHERE pl.id = plan_exercises.plan_id AND pl.physio_id = auth.uid()
    )
  );
CREATE POLICY exercises_patient_select ON public.plan_exercises
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.plans pl
      JOIN public.patients p ON p.id = pl.patient_id
      WHERE pl.id = plan_exercises.plan_id
        AND pl.status = 'approved'
        AND p.user_id = auth.uid()
    )
  );

-- Completions policies
CREATE POLICY completions_physio_select ON public.completions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.plans pl
      WHERE pl.id = completions.plan_id AND pl.physio_id = auth.uid()
    )
  );
CREATE POLICY completions_patient_all ON public.completions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.patients p
      WHERE p.id = completions.patient_id AND p.user_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.patients p
      WHERE p.id = completions.patient_id AND p.user_id = auth.uid()
    )
  );

-- Share Links policies (physio only; public access goes through backend service validation)
CREATE POLICY share_links_physio_all ON public.share_links
  FOR ALL USING (physio_id = auth.uid()) WITH CHECK (physio_id = auth.uid());

-- Ensure service_role and authenticated roles have table privileges
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

