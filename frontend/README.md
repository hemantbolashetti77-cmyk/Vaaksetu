# Vaaksetu Frontend (React 19 + Vite + Tailwind CSS)

This folder contains only the **Frontend web application** for Vaaksetu.

## Folder Structure
- `index.html` — Main HTML shell that loads Google Fonts (`Inter`) and `src/main.tsx`.
- `vite.config.ts` — Vite server config (runs on port `24543` and proxies `/api/*` to the backend on port `8080`).
- `src/App.tsx` — Defines page routes (`/`, `/voice`, `/chat`, `/history`, `/history/:id`, `/login`).
- `src/context/` — Global state (`AuthContext.tsx` for Admin login, `SessionContext.tsx` for Patient Records).
- `src/hooks/` — Reusable hooks (`useAudioRecorder.ts` for mic + speech-to-text, `useChat.ts` for chat threads).
- `src/utils/` — Symptom triage rules (`symptomAnalyzer.ts`), speech playback (`speech.ts`), and formatters.
- `src/pages/` — Screen components (`Home.tsx`, `VoiceSession.tsx`, `Chat.tsx`, `History.tsx`, `SessionDetail.tsx`, `Login.tsx`).
- `src/components/` — Reusable layout, chat, and UI components.

## Run Locally
1. Make sure the `../backend` server is running on port `8080`.
2. Install packages: `pnpm install` (or `npm install`)
3. Start development server: `pnpm dev` (or `npm run dev`)
4. Open http://localhost:24543/ in your browser.
