# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

### Vaaksetu (`artifacts/vaaksetu/`)
Medical AI platform frontend — React + Vite, served at `/`.

**Features:**
- Home page with 4 scroll-animated sections (Hero, How It Works, Features, CTA)
- Voice Session page with state machine (idle/recording/transcribing/thinking/responded/error)
- Chat page with sidebar, message bubbles, and typing indicator
- History page with filter (All/Week/Month) and session cards
- Session Detail page with full transcript and audio waveform
- Framer Motion page transitions and scroll animations
- Warm earth-tone design system (coral, amber, warm gray)

**Key Components:**
- `src/components/ui/` — Button, Card, Badge, Spinner, SkeletonLoader, MicButton, AudioWaveform, ToastNotification
- `src/components/chat/` — ChatBubble, ChatInput, TypingIndicator, MessageList
- `src/components/layout/` — Navbar, Footer, PageWrapper
- `src/pages/` — Home, VoiceSession, Chat, History, SessionDetail, NotFound
- `src/hooks/` — useAudioRecorder, useScrollAnimation, useToast, useChat
- `src/context/SessionContext.tsx` — session state management

**Design Tokens:**
- Primary CTA: `#D85A30` (coral-400)
- Page bg: `#F1EFE8` (warm gray-50)
- Dark surfaces: `#2C2C2A` (gray-900)
- Font: Inter (Google Fonts)

### API Server (`artifacts/api-server/`)
Express 5 backend served at `/api`.

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
