# Flowmate Study (Anki-style flashcards) - MVP step 1

Drop these files into your repo (same paths), then:

1. **Database:** run `supabase/migrations/20261219000000_flashcards.sql`
   (Supabase dashboard > SQL editor, or `supabase db push`). It creates `decks`, `cards`, `review_logs` with row-level security.
2. `npm install` (no new packages were added)
3. `npm run build` then `npx cap sync android`, or push to GitHub and let `.github/workflows/android-build.yml` build the APK.
4. Open the menu button > **Study**.

## What you get
- **Decks and subdecks** (tap = study, hold = menu). Menu: Add card, Browse cards, Rename, Create subdeck, Custom study, Quiz (placeholder), Export deck, Options, Delete deck.
- **Card types:** Basic, Cloze (`{{c1::text}}`, with a Cloze button that wraps your selection), Type-in (character diff, green/red).
- **Hint and Extra** fields on every card; tags; suspend; edit; delete.
- **Review screen:** Again / Hard / Good / Easy with the next interval on each button (1m, 10m, 4d ...).
- **Scheduler:** Anki v2 style (learning steps, graduating and easy intervals, ease, lapses, relearning).
- **Deck options:** new cards/day, max reviews/day, learning steps, relearning steps, graduating interval, easy interval, starting ease.
- **Custom study:** raise today's new/review limit, review ahead, review forgotten cards.
- **Offline-first:** works without internet and syncs later, using your existing sync queue.
- **Export:** Anki-importable text files (Basic, Type-in, Cloze).

## Files
New: `src/lib/{scheduler,cloze,studyQueue}.ts`, `src/hooks/{useDecks,useLongPress}.ts`, `src/components/study/*`, the SQL migration.
Edited: `src/lib/offlineDb.ts` (DB version 1 > 2, adds 3 stores; existing data is kept), `src/lib/syncManager.ts` (3 new tables), `src/pages/Index.tsx` and `src/components/layout/BottomNav.tsx` (Study tab).

## Not done yet (next steps)
Quiz rooms, image occlusion, .apkg import, AI card generation from Notes, fuzz on intervals, undo, filtered decks, iOS build.

## Tested / not tested
Tested: scheduler maths, cloze parser and daily-limit queue (simulated), and all files parse. Not tested: running the app on a device (no dependencies could be installed here), so expect to fix small type or layout issues on first build.
