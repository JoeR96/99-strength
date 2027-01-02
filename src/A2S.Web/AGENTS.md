# Frontend — A2S.Web

React SPA for the 99-Strength workout tracker. Inherits root `AGENTS.md` for domain model, ubiquitous language, and architecture context.

## Stack

| Tech | Version | Purpose |
|------|---------|---------|
| React | 19 | UI framework |
| TypeScript | 5.9 | Type safety |
| Vite | 7.2 | Build tool, dev server (port 5173) |
| Tailwind CSS | 4.1 | Utility-first styling |
| ShadCN UI | Partial (Button, Card, Dialog, Input, Label, Switch) | Component primitives |
| TanStack Query | 5.x | Server state management |
| React Router DOM | 7.x | Client-side routing |
| Clerk | `@clerk/clerk-react` | Authentication |
| Recharts | 3.x | Charts/graphs |
| @dnd-kit | Drag-and-drop (exercise reordering) |
| Lucide React | Icons |
| Axios | HTTP client |

## Project Structure

```
src/
├── api/              # API client (Axios), typed endpoint functions
│   ├── apiClient.ts  # Base Axios instance with Clerk auth interceptor
│   ├── workouts.ts   # Workout CRUD + progression endpoints
│   ├── users.ts      # User endpoints
│   └── index.ts      # Re-exports
├── components/
│   ├── ui/           # ShadCN primitives (button, card, dialog, etc.)
│   ├── shared/       # App-wide shared components (ErrorBoundary, ProtectedRoute, modals)
│   ├── layout/       # Navbar, page layout
│   └── hevy/         # Hevy-specific components
├── contexts/         # React contexts (HevyContext, hevyStatusContext)
├── features/         # Feature-folder organized pages
│   ├── auth/         # Login, SignUp, Dashboard pages
│   ├── cardio/       # Progress → Cardio (CardioView), effort log sheet, track history
│   ├── current/      # Current workout page (the cycle), the main tab
│   ├── hevy/         # Matching sheet for Hevy workouts that fitted no session
│   ├── home/         # Home sessions: picker, Today card, drill pictures, body map
│   ├── history/      # Workout history page
│   ├── settings/     # Settings page
│   └── workout/      # Setup wizard, block editor, supersets, finish screen
├── hooks/            # Custom hooks (useAuth, useWorkouts, useHevySync)
├── services/         # Business logic services (hevySyncService, etc.)
├── data/             # Static data (exercise templates, workout templates)
├── types/            # TypeScript type definitions
├── utils/            # Pure utility functions
├── lib/              # Library utilities (cn() for class merging)
├── test/             # Test utilities and setup
├── App.tsx           # Router + providers
├── main.tsx          # Entry point
├── index.css         # Tailwind + theme CSS
└── queryClient.ts    # TanStack Query client config
```

## Conventions

### Components

- **Feature-folder structure**: Pages and related components live under `features/{feature}/`
- **Max 500 lines per file** — decompose into sub-components if exceeding
- **ShadCN primitives** for common UI elements (buttons, cards, dialogs, inputs)
- **Tailwind for styling** — no CSS modules, no styled-components
- **`cn()` utility** from `lib/utils` for conditional class merging (`clsx` + `tailwind-merge`)

### API & Server State

- **TanStack Query** for all server state — no manual `useState` + `useEffect` fetching
- **Axios-based API client** (`api/apiClient.ts`) with Clerk auth token injection
- **Path alias**: `@/` maps to `src/` (configured in `vite.config.ts`)
- **API base URL**: `VITE_API_BASE_URL` env var (default: `https://localhost:5001/api/v1`)

### Hevy push and pull (UI)

- Every Hevy call goes through our API (`api/hevySync.ts`); the hooks are in `hooks/useHevySync.ts` (pull, push session, push week, inbox, assign, ignore).
- Routines are pushed by the server only. The v1 browser-built push (Send to Hevy on the Plan tab, the re-sync after an exercise edit, the routine swap at week rollover) is gone; the Plan tab links to Today and Settings instead. What is left in `services/` goes through the `/hevy/{resource}` proxy and builds no routines: the Plan tab's Pull from Hevy (`hevySyncPull.ts`) and the routine list on `/hevy`. The v1 browser-side Send to Hevy is gone: finished sessions are posted by the server (gym mode).
- **Home sessions** (`features/home/`, route `/home-session`, Today's "Tonight at home"): the three built-in sessions come from `HomeSessionCatalog` on the server and are ordinary routines with `homeSession` set; `useHomeSessions` adds missing ones. `drills.ts` keys each drill's picture, demo video, muscles and area by its name (a test checks the names against the catalogue). `homeSessions.ts` holds the lengths, what a session worked (`work` on the completion) and weekly totals from `GET /mobility-routines/history`, which spans every plan. Pictures come from `@repdb/exercises`: import only the ones shown, never copy them into the repo (it is public), and keep the `PictureCredit` link. Moves without a picture use the drawings in `figures.ts`. Demo videos (`DemoVideo.tsx`) are YouTube ids; before adding one, check `playableInEmbed` on its `/embed/<id>` page. YouTube routines play in the app (`youtube.ts`) and log themselves when the video ends.
- **Mobility check** (`/mobility-check`, Progress → Mobility): five tests every 28 days, defined in `features/home/mobilityChecks.ts` and saved per local date through `/mobility-checks`. Any test can be skipped; results compare with the last time that test was measured.
- **Gym mode** (`features/gym/`, route `/gym/:day`, Today's Start): `gymSession.ts` is the pure checklist state (warm-up → lifts → cardio exercises → finisher; `gymCardio.ts` holds the cardio items, `GymCardioCard` renders them, `cardioBlockLine` is the one-line text shared with the session lists; `toFinishRequest` sends only confirmed sets), saved to localStorage on every tap; `useRestTimer.ts` counts against the wall clock and beeps at zero; `GymModePage.tsx` loads the week plan, warm-up routine and finisher protocol, holds the wake lock and finishes through `useFinishGymSession` (an offline `gym.finish` op keyed by the client session id). After Finish it shows `CompletionSummary` with a `hevyNotice` (`GymHevyStatus`). Settings → Gym sessions (`features/settings/GymSessionSettings.tsx`) sets each lift slot's warm-up and finisher. `?preview=1&date=` renders `GymPreview.tsx` read-only instead (no draft, wake lock or timer).
- **Gym mode screen**: full screen, no Navbar. One section is open at a time (`gymOpen.ts`), the rest are `CollapsedSection` rows. Set rows show Last time (`lastTime.ts`, from `/workouts/history`) beside Today; tap the row to tick, tap the numbers to edit. ⋯ (`LiftMenu`) replaces an exercise for today (`gymSwap.ts`; sent as `wasTemporarySubstitution` + `substituteName`, so progression waits and Hevy gets what was lifted) or, with Keep for good, in the plan (`features/exercises/replacement.ts`). `CompletionSummary` leads with `gymResult.ts`' best AMRAP and mentions Hevy only when it has not worked.
- **Sheets**: use `components/ui/sheet.tsx` (mount to open, `onClose`) for anything that docks to the bottom on phones. `features/exercises/ReplaceExerciseSheet.tsx` is the one exercise picker sheet.
- **Offline and saving** (details in `docs/development.md`): `useOfflineMutation`'s `run(variables, idempotencyKey)` must pass the key to the api function (they take it last and send `Idempotency-Key`); the same key becomes the queued op's id. Op kinds: `habit.increment`, `habit.set`, `plan.complete`, `gym.finish`, `cardio.log` (a queued track log shows **Waiting to sync** via `overlayCardioOps`). Gym drafts are versioned and expired (`migrateGymSession`, `expireGymDrafts`); a 409 on Finish shows `FinishedElsewhereNotice`. Form drafts: `hooks/useFormDraft.ts` + `DraftRestorePrompt` + `UnsavedChangesGuard` (needs the data router in `App.tsx`; under `MemoryRouter` only `beforeunload` runs).
- **Current workout** (`features/current/`, routes `/today` and `/current`, tab "Today"): follows the A2S2 cycle, not the calendar. `useCurrentCycle` (`GET /workouts/current/cycle`) gives the current session then the rest of this week and next week; `CurrentSessionCard` (sets summary from `cycle.ts`, cardio finisher via `features/gym/PlannedCardioItem.tsx`, inline Set TM, Start → `/gym/:day`), `AlsoToday` (cardio tracks that finish no lift, today's mobility: one Log or Play each), `SessionPreviewSheet` (the next session, opened from its row), `LastSessionStrip` (In Hevy ✓ / Not in Hevy yet + Retry from today's completions), `TodayHabits` (one row and one control per habit: `features/today/HabitRow.tsx`). Stories/tests: `mocks/fixtures/cycle.ts`, `workoutsHandlers.cycle({ week, day, deload, pendingTm })`. No `?date=` stepping here; the calendar APIs stay for Terran CC and push.
- **Plan pages** (`features/train/`): `/train/session/:day?week=N` (`SessionPage`: one line per exercise, add, supersets, Start on the next session) and `/train/exercise/:id` (`ExercisePage`: `LiftChart`, training max or weight → `EditExerciseSheet`, how it progresses, last sessions, Replace). `progression.ts` holds the rules in words (`progressionLine` is the one under each exercise here and in gym mode) and mirrors the server's `AmrapDeltaTable`. Pages opened from a tab use `components/layout/SubPage` (back, title, ⋯, footer). Fixture: `workoutsHandlers.plan()`.
- **Muscle map**: `useMusclesWorked` (`GET /workouts/muscles`) has the active plan's lifts with their muscles and every session's sets per muscle for eight weeks; always read muscles from it, never from lift names in the app. `features/train/muscleSets.ts` holds the rules, `features/home/BodyMap` draws. Shown on Train (`MusclesCard`, `WeekSessions`), a session (`SessionLifts`) and Today. `liftPictures.ts` maps library names to RepDB pictures; a lift without one shows none.
- **Progress** (`features/progress/`, `?view=strength|cardio|mobility`): `StrengthView` (lift rows → `/progress/lift/:id` = `LiftPage`, hard sets sheet, last sessions), `features/cardio/CardioView` (one card per track, the rest behind ⋯ in `TrackMenu`). Lift history spans plans: `useTrainingHistory` joins the active plan with `GET /workouts/history/earlier` by lift name (`joinHistory.ts`; earlier weeks count back from 0). History (`features/history/`, `/history`) lists sessions by week, then the earlier plans; `sessions.ts` works out which lifts went up.
- **Routines** (`features/routines/`): the list lives on Train (`/routines` redirects there). `/routines/:id` = `RoutineDetailPage` (drills, versions sheet, `RoutineProgress`, Play), `/play` starts after `START_SECONDS` and records itself through `useMarkRoutineDone` on finish (any routine, planned today or not), `/edit` = one row per drill, each opening `DrillSheet`. Leaving uses `hooks/useGoBack`.
- **Starting a plan** (`features/plans/`): four steps in `StepPage`: `ChoosePlanPage` (`/plans/templates`), `PlanDetailsPage` (`/:key`, sessions and phases in sheets), then `StartPlanPage` (`/:key/start?step=date|lifts|review`; training maxes prefilled from `GET /plans/templates/{key}/starting-numbers`, empty = set before the first session). `BuildPlanPage` (`/setup`) keeps its exercises in `buildDraft.ts` and shares `train/ExerciseFields` with the edit sheet. The review names the running plan, so starting sends `confirmReplace` / `replaceActive`.
- **Tabs** (`components/layout/tabs.ts`, four): Today (`/today`, gym mode) · Train (`/train` = `features/train/TrainPage`: program card with ⋯, `WeekSessions`, `YourWeek` (which weekday has which lift, cardio track or routine; a track with days shows on Today only on those), routines; `/workout` and `/programs` redirect here) · Progress (also `/history`; `/cardio` redirects to `/progress?view=cardio`) · You (`/settings`, plus `/habits`, `/simulate`, `/hevy`).
- **Coach signals**: `features/today/PhaseHeadsUpCard.tsx` (`TodayPhaseHeadsUp`; Swap confirms, then `workoutsApi.substituteExercise`), `features/cardio/GateProgress.tsx` (gated tracks in `TrackCard`). The readiness card was removed from the UI (API and `hooks/useReadiness.ts` stay); gym mode still drops the finisher while readiness says `finisherSkipped`. Stubs: `mocks/handlers/readiness.ts`; `installPlansHandlers` resets readiness and the heads-up, so install those afterwards.
- Pages that only need to know whether a key is stored read `useHevyStatus()` from `contexts/hevyStatusContext.ts`. It answers "no key" without a `HevyProvider`, so tests and stories need `HevyStatusStub` / `withHevyStatus(true)` only for the configured states. `useHevy()` (key management) still requires the provider.
- The Current workout page pulls in the background on mount, on app resume (at most once a minute), on Refresh / pull-to-refresh and after coming back from "Open in Hevy" (`useAutoPullHevy`). It must never block render, and it does not run without a key or offline.
- A lift finished in gym mode whose post has not landed shows "Not in Hevy yet" with Retry on the Current workout page (`hevyPostStatus` Pending/Failed on `TodaySessionDto`; queued offline finishes are overlaid as Pending). The old per-session Push to Hevy / Open in Hevy buttons went with the Today page; finished sessions are posted by the server.
- Unmatched Hevy workouts open from Today in `features/hevy/MatchHevySheet.tsx` (read-only offline); `/hevy/inbox` redirects to `/today?match=1`.
- Logging a cardio track: `useTrackLog` + `TrackLogSheet` (tapping an effort saves) + `LoggedBanner` (what it did, Undo), shared by Today and Cardio.
- **You** (`features/settings/SettingsPage`): one `ListRow`/`SwitchRow` per setting with its current value, the form in a `Sheet`. Each row file owns its query and sheet: `GymSessionRow`, `HeartRateRows`, `PushRows` (the two switches are flags on the device's push subscription; both off unsubscribes it), `HevyAccountRow`, `HevySyncRows` (Sync now = pull, then push the week), `ApiTokensRow`, `StartFreshRow` (end the plan, wipe training data, or put a wipe back; server side is `TrainingDataVault`, where every new user-owned table must be listed as wiped or kept). Export my data downloads everything (`exportData.ts`). Habits (`features/habits/HabitsPage`) is setup and history only; logging is on Today. There is no progression guide page: rules live in `HowItProgressesSheet` (lifts) and `TrackInfoSheet` (cardio).

### Auth

- **Clerk** handles all auth — `useAuth()` hook from `@clerk/clerk-react`
- **Token injection**: `setTokenGetter()` sets up automatic Bearer token on Axios requests
- **Protected routes**: `ProtectedRoute` component wraps authenticated pages

### Theming

**One theme: "Arcade Minimal"** — Apple-style minimal design language with the Retro Arcade palette (near-black background, burnt-orange primary, amber accent, system fonts; depth from stepped surface fills, not outlines). All tokens live in `src/index.css` (`@theme`). There is no theme switcher.

> ⚠️ The colour CSS variables are named `--color-*` (Tailwind v4 `@theme`) and **already contain a full `hsl(...)` value**. Reference them as `var(--color-primary)` (or the `bg-primary` / `text-foreground` utilities) — **never** `hsl(var(--primary))`, which resolves to `hsl(undefined)` and renders black/illegible. Charts use `src/lib/chartTheme.ts`. See **`src/AGENTS.md`** for the full styling contract — read it before touching any colour.

### Storybook

- Storybook 10 configured at port 6006
- Stories colocated with components: `Component.stories.tsx`
- Addons: a11y, docs, vitest

## Build & Dev

```bash
npm run dev           # Vite dev server (port 5173)
npm run build         # TypeScript check + Vite production build
npm test              # Vitest (run once)
npm run test:watch    # Vitest (watch mode)
npm run storybook     # Storybook (port 6006)
npm run lint          # ESLint
npm run format        # Prettier
```

## Testing

- **Vitest** for unit tests — colocated `*.test.ts(x)` files
- **Testing Library** (`@testing-library/react`) for component tests
- **`renderHook`** for custom hook tests
- **Mock API calls** — manual mocks or TanStack Query test utilities
- **No `console.log`** in test files
