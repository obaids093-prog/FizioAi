# FizioAI — Physiotherapy Home-Care Translator

FizioAI converts a physiotherapist's spoken or written clinic instructions into simple, illustrated Urdu and English home-care plans, approved by the physiotherapist and shared with the patient via a secure WhatsApp link.

## Monorepo Structure

- `mobile/` — Expo React Native app (Physiotherapist & Patient roles)
- `backend/` — Flask API (`/api/v1`) with Supabase JWT verification, RLS schema, rate limiting, and Gemini AI
- `patient-web/` — Lightweight static patient web portal for WhatsApp share links (Vercel)
- `docs/` — Deployment guide (`DEPLOYMENT.md`) and bilingual customer guide (`USER_GUIDE.md`)

## Key Security & Safety Guarantees

- **No secrets in mobile/web:** Gemini API key and Supabase Service Role key live only in `backend/.env`.
- **Supabase RLS:** Every table and the `avatars` storage bucket enforce Row Level Security (`backend/migrations/001_init.sql` and `002_patient_plan_profile_upgrade.sql`).
- **Physio Approval Gate:** Plans remain `draft` until explicitly approved; share links only work for `approved` plans.
- **Unguessable Tokens:** Share links use `secrets.token_urlsafe(32)` with expiration and instant revocation.
- **Medical Disclaimer:** Not a medical diagnosis. Every plan and exercise carries a pain-stop warning.
