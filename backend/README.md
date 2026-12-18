# Vaaksetu Backend (Express 5 + MongoDB Atlas)

This folder contains only the **Backend API server** for Vaaksetu.

## Folder Structure
- `src/index.ts` — Loads `.env`, connects to MongoDB, and starts the HTTP server on port `8080`.
- `src/app.ts` — Sets up Express middleware (CORS, request logger, JSON body parser) and mounts `/api` routes.
- `src/lib/mongodb.ts` — Connects to MongoDB Atlas and inserts initial demo Admin & Patient records if empty.
- `src/lib/crypto.ts` — Hashes and verifies admin PINs safely using Node's built-in `scrypt`.
- `src/lib/logger.ts` — Configures readable console logs (`pino`).
- `src/models/` — Mongoose database schemas (`Admin.ts`, `PatientRecord.ts`, `ChatThread.ts`).
- `src/routes/` — REST API endpoints (`/api/healthz`, `/api/auth`, `/api/sessions`, `/api/chats`).

## Run Locally
1. Ensure `.env` has your `MONGODB_URI` (see `.env.example`).
2. Install packages: `pnpm install` (or `npm install`)
3. Start development server: `pnpm dev` (or `npm run dev`)
4. Build & start production bundle: `pnpm build && pnpm start`
