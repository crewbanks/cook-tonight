# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A static, no-build web app ("What Should I Cook Tonight?") that suggests one recipe based on ingredients the user has on hand, calling the Anthropic Messages API directly from the browser. No backend, no bundler, no package.json — plain HTML/CSS/JS files served as-is.

## Running it locally

No install step. Either open `index.html` directly in a browser, or serve the folder with any static file server, e.g. `python3 -m http.server 8000` then visit `http://localhost:8000`.

Prefer serving over `http://localhost` rather than opening files directly (`file://`). Some browsers (notably Firefox) treat each local file as a separate storage origin, so `localStorage` isn't reliably shared across `index.html`, `history.html`, `favorites.html`, and `import.html` when double-clicked — this has caused real bugs where a profile's history/favorites appear to vanish on a different page.

There is no lint, test, or build tooling in this repo — changes are verified by loading the pages in a browser.

## Architecture

**Multi-page app, one JS file per page, all sharing one storage layer:**

- `shared.js` — loaded first on every page. Owns all `localStorage` I/O and the "profiles" data model. Defines the global `profiles` array and `activeProfileId`, plus `loadProfiles()` / `persistProfiles()`, `getActiveProfile()`, history/favorites helpers (`addToHistory`, `isRecipeFavorited`, `setRecipeFavorited`, `toggleFavoriteForRecipe`), the shared `buildRecipeListItem()` renderer used by both history.html and favorites.html, and the `viewRecipe()` / `consumePendingViewRecipe()` handoff (see below).
- `script.js` — index.html only. Ingredient/pantry input, the settings modal (API key profile CRUD), and `requestRecipe()`, which builds the prompt and calls the Anthropic API directly from the browser.
- `history.js`, `favorites.js`, `import.js` — one per corresponding page; each calls `loadProfiles()` on load and renders from the active profile's data.

Because these are classic (non-module) `<script>` tags, `shared.js`'s top-level `let`/`const` bindings (`profiles`, `activeProfileId`, etc.) are visible to the page-specific script loaded after it in the same document — there's no explicit export/import. Every page's HTML must load `shared.js` before its own page script.

**Data model — "profiles":** Everything (API key, pantry staples, history, favorites, imported recipes) is namespaced per profile, not global. A profile is `{ id, name, apiKey, pantry: [], history: [], favorites: [], imported: [] }`, and all profiles live in one array under the `cookTonight_profiles` localStorage key, with `cookTonight_activeProfileId` pointing at the active one. This lets one browser hold separate API keys/kitchens for different people. `loadProfiles()` also handles migrating the old single-key setup (`cookTonight_apiKey`) into a default profile, and backfills missing array fields on older saved profiles — keep that backfill in mind when changing the profile shape.

**Cross-page recipe viewing:** history.html and favorites.html don't render a full recipe inline — clicking "View recipe" calls `viewRecipe(recipe)`, which stashes the recipe JSON in `cookTonight_viewRecipe` in localStorage and navigates to `index.html`. On load, `index.html` calls `consumePendingViewRecipe()` to pop and render it (single-use handoff, not persisted state).

**Recipe generation flow (`script.js`):** `requestRecipe()` builds a prompt from current ingredients + pantry staples + selected diet/time/cuisine/servings + imported recipes + (if regenerating) previously suggested names to avoid, calls `https://api.anthropic.com/v1/messages` with the user's stored API key sent as `x-api-key` (with `anthropic-dangerous-direct-browser-access: true` since this is a browser-only app with no proxy), asks the model to return raw JSON matching a specific recipe shape, parses it via `parseRecipeJson()` (tolerant of stray markdown fences/text around the JSON), then calls `addToHistory()` and renders it. The model id is hardcoded in the `MODEL` constant.

**Security note:** the Anthropic API key is stored only in `localStorage`, per-profile, and is only ever sent directly to `api.anthropic.com` from the browser — never to any server of this app's own (there is no server).
