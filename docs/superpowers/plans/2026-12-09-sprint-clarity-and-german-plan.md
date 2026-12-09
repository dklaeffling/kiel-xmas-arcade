# Sprint Clarity + English/German Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Self-explanatory Snowstorm Sprint obstacles (jump / duck / dodge) and an EN | DE toggle translating every page.

**Architecture:** `shared/strings.js` holds `{ en, de }` dictionaries; `shared/i18n.js` picks the language, translates `data-i18n` elements and fires `arcade:langchange` so games re-render dynamic text. Obstacle kinds change in the pure `difficulty.js` (tested) and are drawn in `game.js`.

**Tech Stack:** vanilla JS ES modules, Canvas 2D, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-09-sprint-clarity-and-german-design.md`

## Global Constraints
- Minimal text in both languages. Informal German ("du").
- Kinds: jump = `bauble|snowball|present`; duck = `arch`; dodge = `tree`. Never three trees in one group.
- Language storage key `kiel-christmas-arcade-lang`; values `en|de`.
- Bump changed `?v=` query strings to `20261209-4`. Verify at desktop and narrow widths, no console errors.

## Review Focus
1. Switching language mid-game (ready screen, running, result shown) updates visible text without breaking the run → Task 3/4 browser checks.
2. Missing German key falls back to English, never shows `undefined` → test in Task 1.
3. Arch: ducking Santa passes, standing Santa is hit; trees can't be jumped or ducked → Task 2 collision rules + browser check.
4. Supply Chain dynamic sentences (plurals) correct in German → Task 4 browser check.
5. Pop-up placeholder and aria-labels translated → Task 3.

---

### Task 1: i18n core
**Files:** Create `shared/strings.js`, `shared/i18n.js`, `tests/i18n.test.js`.
**Interfaces (Produces):** `STRINGS: {en: Record<string,string>, de: Record<string,string>}`; `pickLanguage(stored: string|null, browserLangs: string[]): 'en'|'de'`; `translate(lang, key, vars?): string` (replaces `{name}`; falls back to English, then the key); browser-only: `getLang()`, `setLang(lang)`, `t(key, vars)`, `applyTranslations(root)`; toggle `[data-lang-toggle]`; event `arcade:langchange` on `window`.
- [ ] Tests: en/de key sets equal; `{placeholders}` identical per key; `pickLanguage(null,['de-DE'])==='de'`, `(null,['fr','en'])==='en'`, `('en',['de'])==='en'`, `('xx',['de'])==='de'`; `translate('de','missing.key')==='missing.key'`; `translate('de', <key only in en>)` returns English (via a test-local dictionary passed as 4th arg).
- [ ] RED → implement → GREEN → commit.

### Task 2: Sprint obstacles
**Files:** Modify `santas-snowstorm-sprint/difficulty.js`, `tests/difficulty.test.js`, `santas-snowstorm-sprint/game.js`.
**Interfaces:** `JUMPABLE = ['bauble','snowball','present']`; `pickPattern` kinds `tree|bauble|snowball|present|arch`; sequences = jumpable then `arch` at `DUCK_AFTER_JUMP`.
- [ ] Update tests to the new kinds (never 3 trees; sequence second kind `arch`; all five kinds appear by t=200) → RED → implement → GREEN.
- [ ] game.js: jump clears `JUMPABLE`, duck clears `arch`, `tree` always hits; draw tree (tall decorated pine), present (old crate art), arch (candy-cane posts + garland + lights, drawn after Santa); remove dashed lane lines. Browser check → commit.

### Task 3: Shared pages translated
**Files:** `index.html`, three game `index.html`, `shared/welcome.js`, `shared/audio.js`, `shared/home-leaderboards.js`, `styles.css`.
- [ ] Add `<button class="lang-toggle" type="button" data-lang-toggle>` before ♪ in every header; load `shared/i18n.js` on every page; `data-i18n` on static text; welcome placeholder/aria, sound aria, board messages via `t`. Browser check both languages → commit.

### Task 4: Game texts translated
**Files:** three `game.js`, Supply Chain `index.html`.
- [ ] Replace hard-coded strings with `t(...)`; on `arcade:langchange` re-render HUD/canvas/messages/result. Browser check both languages incl. Supply Chain result → commit.

### Task 5: Docs, push
- [ ] README/PROJECT_CONTEXT/HANDOFF updated; `npm test`; final review; `git push`.
