# Vaaksetu – Non-AI Community Healthcare Management System

Vaaksetu is a **100% non-AI, rule-based** digital healthcare management platform built for **ASHA (Accredited Social Health Activist)** workers, health supervisors, administrators, and families across India.

## Strict Non-AI Safety Policy
- Zero OpenAI, ChatGPT, Gemini, Claude, LLM, ML, or AI dependencies.
- All patient data is entered manually by authorised health workers or administrators.
- All calculations (EDD from LMP, gestational weeks, vaccination due dates from DOB), high-risk flags, urgent referral warning checklists, and reminders use deterministic, predefined programming logic and Admin-configured healthcare rules.
- The system **never** diagnoses diseases, auto-prescribes medicines, calculates personalised dosages, or auto-marks vaccines as completed.

## Roles & Demo Accounts
Seeded automatically on first MongoDB connection (`backend/src/lib/mongodb.ts` + `backend/src/lib/seedExtra.ts`):

| Role | User Code | Email | Password |
|---|---|---|---|
| **Administrator** | `ADM-001` | `admin@ashahealthtrack.org` | `Admin@123` |
| **Health Supervisor** | `SUP-101` | `supervisor@ashahealthtrack.org` | `Super@123` |
| **ASHA Worker** | `ASH-201` | `sunita.asha@ashahealthtrack.org` | `Asha@123` |
| **ASHA Worker** | `ASH-202` | `kavita.asha@ashahealthtrack.org` | `Asha@123` |
| **Patient / Family** | `PAT-1001` | `pooja.patient@vaaksetu.org` | `Patient@123` |

## Key Modules Implemented
1. **Household & Family Member Registration** — Auto-generated Family/Patient IDs, duplicate patient detection, consent records, search & filtering.
2. **Pregnancy Management** — LMP/EDD calculator, automatic gestational age & trimester, ANC milestone calendar, Td vaccination tracking, IFA/Calcium logs, Admin-configurable high-risk referral flags.
3. **Child Health & Vaccination (India NIS)** — Configurable schedule (BCG, OPV, Hep-B, Pentavalent, Rotavirus, fIPV, PCV, MR, JE, Vitamin A, DPT Boosters, Td), DOB-based due date calculation (NEVER auto-completed), overdue/missed tracking, printable Digital Vaccination Card PDF.
4. **Postnatal Care (HBNC)** — Delivery details, mother/newborn status, breastfeeding, newborn vaccines, postnatal visit tracking.
5. **Nutrition & Growth Monitoring** — Weight, height/length, MUAC, Hb, feeding/counselling logs, Recharts growth trajectory chart, non-diagnostic threshold notes.
6. **Health Complaints & Urgent Referral Checklist** — Manual symptom logging with predefined warning sign referral guidance (auto-creates Hospital Referral when specified).
7. **Medicine & Supplement Distribution** — Approved catalog (Admin-managed) + manual handout logging with optional prescription reference enforcement.
8. **Home Visit Management** — Today / Upcoming / Completed / Pending / Missed summary cards, offline queue support.
9. **Rule-Based Notification Engine** — Reminders for ANC, Td, IFA, Calcium, Polio, child vaccines, postnatal visits, missed appointments, referrals, overdue visits.
10. **Patient / Family Portal (`/my-health`)** — Read-only personal health card, pregnancy milestones, family vaccination history, scheduled checkups, reminders, PDF health & vaccine cards.
11. **Admin Governance (`/admin-settings`)** — Villages management, Government-approved Healthcare Rules configuration, Audit Logs, full JSON Data Backup (excluding password hashes).
12. **Kannada (`ಕನ್ನಡ`) & English (`EN`) Language Toggle** — Built-in switcher in the Navbar.
13. **Offline Data Entry Queue** — Queues field entries locally when offline and auto-syncs upon reconnect.
14. **Reports & Exports** — Live dashboard KPIs & charts, PDF/Excel exports, Digital Health Card PDF, Digital Vaccination Card PDF.

## Running Locally
### 1. Backend (`backend/`)
1. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` and `JWT_SECRET`.
2. Start:
   ```powershell
   pnpm --dir backend dev
   ```
   Runs on `http://localhost:8080`.

### 2. Frontend (`frontend/`)
```powershell
pnpm --dir frontend dev
```
Runs on `http://localhost:24543` and proxies `/api/*` to `http://127.0.0.1:8080`.

See [API_DOCS.md](./API_DOCS.md) for full REST API documentation.
