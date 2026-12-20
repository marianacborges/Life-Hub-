# AGENTS.md

Regras do Life Hub para quem (pessoa ou agente) for mexer no código.

## Application rules
- Load uploaded typography through asset-backed @font-face declarations and semantic display/body tokens so all screens share the same font roles.
- Persist journey settings and area definitions alongside goals in the browser store, with default fallbacks for older saved data, so personalization never removes existing progress.
- Keep area IDs stable and resolve all display names and colors from settings; semantic cool-color tokens supply the palette so renaming an area preserves its goals and habits.
- Store each goal's optional start date independently of the global journey period; editing the journey changes the countdown and new-goal defaults, not existing deadlines or completed steps.

- Store appearance preferences with fallback defaults in the per-user app store; this preserves existing journey data while syncing personalization.
- Centralize positive completion effects and emit a victory event consumed by one app-shell ticket dialog; this covers every marking path without duplicate dialogs.
- Render victory tickets to a font-loaded 1080×1920 canvas using shared assets and semantic CSS palette tokens; previews and downloaded PNGs stay identical.
- Use one shared branding query shape for the sidebar and account settings so cached personalization stays consistent across screens.
- Derive the victories gallery from existing goal progress and completion dates, reusing the app-shell ticket dialog rather than duplicating saved goal data.
- Use one dynamic area detail route keyed by stable area IDs and read-only analytics from existing goals and habit logs; this keeps custom areas and renamed areas consistent without duplicating progress.
- Keep the planner retro-window look in the `--paper-*`, `--win-*` and `--font-paper` tokens in `src/styles.css`; planner items and day notes are id-keyed arrays (note id = date) so sync merges them per item and per day.
- Sync is Supabase (`src/lib/cloud-sync.ts`): the browser store stays the source of truth (works offline); one `life_hub_state` row per user with RLS, optimistic `version` checks, Realtime notices carrying the new row, and the three-way `mergeData` so edits on two devices never overwrite each other.
- Reading tracker (`/leituras`, `src/lib/books.ts`): books and TBR are id-keyed arrays (`books`, `book_tbr`) and custom genres/goals/dark toggle live in `book_settings`, all optional so old backups restore; every Dashboard number comes from the pure `yearStats` (finished = status Concluído + end date in the year), covered by `src/test/books.test.ts`; charts are plain SVG/HTML with exact values in tooltips and alt text, no external library.
- Push reminders: planner items with "Avisar" also reach the phone with the app closed. Devices register in `push_subscriptions` (`src/lib/push.ts`, Configurações → Planner); pg_cron calls the Edge Function `supabase/functions/send-reminders` every minute, whose pure `core.ts` mirrors the app's `occursOn`/`alertAt` (kept in step by `src/test/reminders-core.test.ts`) and uses the same notification `tag` as the in-app alert so the two replace each other; `push_sent` prevents repeats. VAPID keys and the cron secret live only in Supabase Vault, read via `life_hub_secret` (service_role only).
- Listas (`/listas`, `src/components/checklists.tsx`): one tab holds all checklists with no type to pick (new lists are created as `reset`; older `diario` lists keep their daily reset); daily ones also show at the top of Hábitos, and lists with the optional `favorite` flag also show on the Painel, always from the same `checklists` array (no copies).
- Diário (`/diario`): a hub tab (moon icon) whose cards link to Foto do dia and Leituras; it stores no data of its own. Leituras is not in the menu any more: it opens from Diário (back link on the page) and the menu highlights Diário while it is open.
- Foto do dia (`/diario/foto-do-dia`, `src/lib/day-photos.ts`): the store only keeps a tiny id-keyed `day_photos` array (id = date, `v` = photo version, optional caption) so it syncs like the rest; the image itself (resized JPEG) lives in the device's IndexedDB and, when signed in, in the private Supabase Storage bucket `fotos-do-dia` at `<user_id>/<date>-<v>.jpg` (RLS: own folder only, JPEG only, 3 MB). Uploads/deletes made offline wait in a localStorage queue; other devices download on first view. Pure rules covered by `src/test/day-photos.test.ts`.
