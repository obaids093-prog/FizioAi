<div align="center">

<img src="mobile/assets/icon.png" alt="FizioAI Icon" width="92" height="92" />

# FizioAI

**Bilingual (English & اردو) Physiotherapy Home-Care Planner**

Turn spoken or typed clinic instructions into illustrated, patient-friendly Urdu & English home exercise plans — reviewed by a physiotherapist and delivered over WhatsApp without requiring patient login.

[![Expo SDK](https://img.shields.io/badge/Expo-~58.0-166E61?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React_Native-0.88-1F8F7E?style=for-the-badge&logo=react&logoColor=white)](https://reactnative.dev)
[![Flask API](https://img.shields.io/badge/Flask-3.x-12363A?style=for-the-badge&logo=flask&logoColor=white)](https://flask.palletsprojects.com)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS-166E61?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)
[![Gemini AI](https://img.shields.io/badge/Gemini-2.5_Flash-FF7F61?style=for-the-badge&logo=google-gemini&logoColor=12363A)](https://ai.google.dev)

</div>

---

## Overview

In busy physiotherapy clinics, patients often leave with rushed verbal instructions they forget at home. **FizioAI** bridges the clinic-to-home gap in three steps:

1. **Capture** — The physiotherapist records voice instructions (or types / picks from an 18-exercise library across 6 body areas) and selects a patient.
2. **Structure & Review** — Gemini converts clinical notes into plain **English & Urdu** exercise steps with sets, reps, hold timers, and pain-stop alerts. Every plan stays `draft` until explicitly approved by the clinician.
3. **Share via WhatsApp** — Approval generates an unguessable, revocable share link (`patient-web`) so the patient can read steps, listen to audio guidance, run hold timers, and log exercise completion + pain feedback from any browser or phone.

---

## Architecture

```mermaid
flowchart LR
    M["Mobile App (Expo RN)\nAndroid / iOS / Web"] <-->|"Bearer JWT · /api/v1"| B["Flask REST API\nRender (Gunicorn)"]
    B <-->|"Service Role + RLS"| S["Supabase\nAuth · Postgres · Avatars"]
    B <-->|"JSON Schema / Transcription"| G["Google Gemini 2.5 Flash\n(or OpenRouter Free)"]
    W["Patient Web Viewer\nVercel Static Portal"] -->|"Share Token Lookup"| B
```

---

## Key Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Physiotherapist Workspace</h3>
      <ul>
        <li><strong>Dashboard & Alerts</strong> — Track total patients, plans, recent drafts, and sharp pain reports.</li>
        <li><strong>Voice & Library Capture</strong> — Record up to 2 minutes of audio, browse 18 clinical exercises across 6 body areas, or type notes directly.</li>
        <li><strong>Full Patient CRUD</strong> — Live search, active/archived filters, swipe-to-edit & archive with Undo, cascade deletion, and completion rings.</li>
        <li><strong>Plan Lifecycle</strong> — Edit AI drafts, review safety warnings, approve, duplicate plans across patients, and revoke or extend WhatsApp links.</li>
        <li><strong>Custom Clinic Profile</strong> — Clinic branding, avatar uploads to Supabase Storage, default AI language, and personalized WhatsApp templates.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Patient Home Experience</h3>
      <ul>
        <li><strong>Zero-Login Web Access</strong> — Patients open a private WhatsApp link directly in any mobile browser (<code>patient-web</code>).</li>
        <li><strong>Bilingual EN / اردو + RTL</strong> — Instant toggle between plain English and Nastaliq Urdu layouts.</li>
        <li><strong>Voice Playback</strong> — Built-in speech read-aloud via <code>expo-speech</code> on mobile and Web Speech API on web.</li>
        <li><strong>Interactive Hold Timer</strong> — Live countdown bar, rep tracker, pain feedback (None / Mild / Sharp), and daily streaks.</li>
        <li><strong>Mint-to-Peach Glass UI</strong> — Translucent blur cards, 3D tactile CTAs, spring tab indicator, and animated mic waveforms.</li>
      </ul>
    </td>
  </tr>
</table>

---

## Security & Clinical Safety

- **Zero Client Secrets:** `GEMINI_API_KEY` and `SUPABASE_SERVICE_KEY` exist only in backend environment variables — never in `mobile/` or `patient-web/`.
- **Verified Auth & RLS:** Flask verifies Supabase JWT tokens (`PyJWT`) and Postgres enforces Row-Level Security across tables and the `avatars` storage bucket ([001_init.sql](backend/migrations/001_init.sql), [002_patient_plan_profile_upgrade.sql](backend/migrations/002_patient_plan_profile_upgrade.sql)).
- **Clinician Approval Gate:** Draft plans cannot be shared until the physiotherapist explicitly marks them `approved`.
- **Tokenized Sharing:** Patient portals rely on high-entropy `secrets.token_urlsafe(32)` tokens supporting expiration dates and instant revocation.
- **Safety Disclaimer:** Every screen and shared plan displays an explicit non-diagnostic notice instructing patients to stop immediately if sharp pain occurs.

---

## Repository Structure

```text
FizioAi/
├── mobile/                  # Expo React Native app (Android APK + Web preview)
│   ├── App.js               # Bootstrap, 5-tab Glass dock, role routing
│   └── src/
│       ├── components/      # 3D PrimaryButton, GlassCard, GlassTabBar, MicWaveVisual, SplashView
│       ├── screens/         # Auth, PhysioHome, Record, PlanReview, Patients, Plans, Profile, PatientHome
│       ├── i18n/            # Full English & Urdu (RTL) strings
│       └── services/        # Supabase Auth & API client
├── backend/                 # Flask REST API (/api/v1)
│   ├── app/routes/          # Auth, Patient CRUD, Plans, Share, Profile endpoints
│   ├── app/services/        # Gemini / OpenRouter structured JSON + Supabase REST helpers
│   ├── migrations/          # SQL schemas & RLS policies
│   └── tests/               # Pytest API & security tests
├── patient-web/             # Lightweight bilingual patient web portal (Vercel)
└── docs/                    # Setup, deployment & user documentation
    ├── DEPLOYMENT.md
    └── USER_GUIDE.md
```

---

## Quick Start (Local Development)

### 1. Database Setup (Supabase)
Run [backend/migrations/001_init.sql](backend/migrations/001_init.sql) followed by [backend/migrations/002_patient_plan_profile_upgrade.sql](backend/migrations/002_patient_plan_profile_upgrade.sql) in the **Supabase SQL Editor**.

### 2. Backend API (`backend/`)
```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env   # Fill SUPABASE_URL, SUPABASE_SERVICE_KEY, SUPABASE_JWT_SECRET, GEMINI_API_KEY
python wsgi.py
```

### 3. Mobile & Web Preview (`mobile/`)
```powershell
cd mobile
npm install
copy .env.example .env   # Fill EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY, EXPO_PUBLIC_API_BASE_URL
npm run web              # Launches local browser preview (http://localhost:8081)
```

### 4. Patient Web Portal (`patient-web/`)
Serve `patient-web/` statically or connect directly to your Vercel deployment (set `PATIENT_WEB_BASE_URL` in `backend/.env`).

For full production deployment instructions (Render + Vercel + EAS Android APK), see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Verification

```powershell
# Backend unit & API tests
cd backend
python -m pytest -v

# Mobile ESLint & bundle checks
cd ../mobile
npx eslint .
npx expo export --platform android --output-dir .expo-check
npx expo export --platform web --output-dir .expo-web-check
```

---

> **Medical Disclaimer:** FizioAI is a clinical communication and home-care formatting assistant. It does **not** provide medical diagnoses or replace professional clinical judgment. Patients should stop exercises immediately and contact a doctor or physiotherapist if sharp or worsening pain occurs.
