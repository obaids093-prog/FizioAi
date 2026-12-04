# FizioAI Production Deployment Guide

## 1. Supabase (Database & Auth)
1. Go to [supabase.com](https://supabase.com) and click **New Project**.
2. Open **SQL Editor**, paste and run `backend/migrations/001_init.sql`, then run `backend/migrations/002_patient_plan_profile_upgrade.sql`.
3. Go to **Authentication -> Providers -> Email** and ensure Email/Password signup is enabled.
4. Go to **Project Settings -> API** and copy:
   - **Project URL** (`SUPABASE_URL`)
   - **anon public** key (`EXPO_PUBLIC_SUPABASE_ANON_KEY`)
   - **service_role secret** key (`SUPABASE_SERVICE_KEY`)
5. Go to **Project Settings -> API -> JWT Settings** and copy **JWT Secret** (`SUPABASE_JWT_SECRET`).

## 2. Render (Flask Backend)
1. Push this repo to GitHub.
2. Go to [render.com](https://render.com) -> **New -> Web Service** -> select your repo.
3. Set **Root Directory** to `backend`.
4. Set **Build Command** to `pip install -r requirements.txt`.
5. Set **Start Command** to `gunicorn --bind 0.0.0.0:$PORT --workers 2 --timeout 90 wsgi:app`.
6. Add Environment Variables from `backend/.env.example`:
   - `FLASK_ENV=production`
   - `GEMINI_API_KEY=<your Gemini key from aistudio.google.com>`
   - `GEMINI_MODEL=gemini-2.5-flash`
   - `SUPABASE_URL=<your Supabase URL>`
   - `SUPABASE_SERVICE_KEY=<your Supabase service_role key>`
   - `SUPABASE_JWT_SECRET=<your Supabase JWT secret>`
   - `CORS_ORIGINS=https://your-patient-web.vercel.app`
   - `PATIENT_WEB_BASE_URL=https://your-patient-web.vercel.app`
7. Deploy and verify `https://your-backend.onrender.com/api/v1/health` returns `{"status":"ok"}`.

## 3. Vercel (Patient Web Link Portal)
1. Open `patient-web/index.html` and set `API_BASE` default (or pass `?api=https://your-backend.onrender.com/api/v1` or update the line `const API_BASE = ...`).
2. Go to [vercel.com](https://vercel.com) -> **Add New -> Project** -> import repo.
3. Set **Root Directory** to `patient-web`.
4. Leave Build Command empty (static site) and Output Directory `.`.
5. Click **Deploy**. Copy the Vercel URL into Render's `PATIENT_WEB_BASE_URL` and `CORS_ORIGINS`.

## 4. Expo EAS (Android APK)
1. Copy `mobile/.env.example` to `mobile/.env` and fill in `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, and `EXPO_PUBLIC_API_BASE_URL`.
2. Run:
   ```bash
   cd mobile
   npx eas-cli login
   npx eas-cli build -p android --profile preview --non-interactive
   ```
3. Download the `.apk` from the EAS link and share with physiotherapists or patients.
