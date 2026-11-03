# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A static, no-build web app ("What Should I Cook Tonight?") that suggests one real recipe from a hand-curated list (`recipes.json`) based on ingredients the user has on hand. No backend, no bundler, no package.json, no API keys — plain HTML/CSS/JS files served as-is. Product scope and the out-of-scope list (including Spoonacular as a v2 option) live in `prd.md`.

## Running it locally

No install step. Serve the folder with any static file server, e.g. `python3 -m http.server 8000`, then visit `http://localhost:8000`.

It must be served over `http://localhost`, not opened directly (`file://`): `script.js` loads `recipes.json` with `fetch()`, which browsers block on `file://` (the app shows a "use the local server" error in that case). `file://` also breaks shared `localStorage` in some browsers (notably Firefox treats each local file as a separate origin), which has caused real bugs where a profile's history/favorites appear to vanish on a different page.

There is no lint, test, or build tooling in this repo — changes are verified by loading the pages in a browser. `matching.js` has no DOM access, so its logic can be checked by loading it into a throwaway HTML page and calling its functions directly.

## Architecture

**Multi-page app, one JS file per page, all sharing one storage layer:**

- `shared.js` — loaded first on every page. Owns all `localStorage` I/O and the "profiles" data model. Defines the global `profiles` array and `activeProfileId`, plus `loadProfiles()` / `persistProfiles()`, `getActiveProfile()`, history/favorites helpers (`addToHistory`, `isRecipeFavorited`, `setRecipeFavorited`, `toggleFavoriteForRecipe`), the shared `buildRecipeListItem()` renderer used by both history.html and favorites.html, and the `viewRecipe()` / `consumePendingViewRecipe()` handoff (see below).
- `matching.js` — index.html only, loaded between `shared.js` and `script.js`. Pure functions: `ingredientsMatch()` and `findMatchingRecipes()`.
- `script.js` — index.html only. Ingredient/pantry input, the Profiles modal (profile CRUD), loading `recipes.json`, and showing/rendering matches.
- `history.js`, `favorites.js` — one per corresponding page; each calls `loadProfiles()` on load and renders from the active profile's data.

Because these are classic (non-module) `<script>` tags, top-level `let`/`const`/function bindings in earlier scripts are visible to later ones in the same document — there's no explicit export/import. Every page's HTML must load `shared.js` before its own page script (and index.html must load `matching.js` before `script.js`).

**Data model — "profiles":** Pantry staples, history, and favorites are namespaced per profile, not global. A profile is `{ id, name, pantry: [], history: [], favorites: [] }`, and all profiles live in one array under the `cookTonight_profiles` localStorage key, with `cookTonight_activeProfileId` pointing at the active one. `loadProfiles()` backfills missing array fields on older saved profiles — keep that in mind when changing the profile shape. It also erases leftovers from the old Claude-powered version: any per-profile `apiKey` and the legacy `cookTonight_apiKey` key. Older profiles may still carry an `imported` array from the removed Import page; it's intentionally left untouched and unused.

**Recipe catalog — `recipes.json`:** An array of `{ id, title, chef, blog, url, ingredients: [], totalTimeMinutes, diet: [], cuisine }`. `ingredients` are main ingredients only (no salt/oil/water). `diet` tags must match the Diet dropdown values (`vegetarian`, `vegan`, `gluten-free`, `dairy-free`; `vegan` also satisfies vegetarian and dairy-free via `DIET_IMPLIES`), and `cuisine` must match a Cuisine dropdown value. `id` is used as the saved recipe's id, so it must be unique and stable or favorites break. No instructions or photos are stored — the app links out to `url` and credits the chef/blog. The owner curates entries by hand; it starts with 20 recipes (two per cuisine, one each for Mediterranean and Middle Eastern), each checked against its own recipe page, and new entries should be checked the same way rather than filled in from memory. Ids follow `blog-recipe-name` (e.g. `recipetineats-chicken-fried-rice`).

**Matching (`matching.js`):** Ingredients match on whole words in either direction after lowercasing and simple plural stripping (`normalizeWord`), so "chicken" ↔ "chicken thighs" and "eggs" ↔ "egg" match, but "egg" ↛ "eggplant" and "pepper" ↛ "peppermint". `findMatchingRecipes()` applies the diet/time/cuisine filters, counts the user's typed ingredients plus pantry staples as "have", and only keeps recipes where at least one *typed* ingredient matches (pantry-only matches are excluded). Ranking: largest share of the recipe's ingredients already on hand, then most matched, then fewest missing, then quickest.

**Recipe flow (`script.js`):** `findRecipe()` loads `recipes.json` once (`loadRecipeCatalog()`, cached in `recipeCatalog`), ranks matches into `currentMatches`, and shows the first; "Suggest something else" (`showNextMatch()`) steps through the same ranked list without re-searching, then says it's out of matches. `showMatch()` converts a catalog entry into the stored recipe shape (`{ id, name, blurb: "By Chef · Blog", chef, blog, url, time, cuisine, haveIngredients, needIngredients, createdAt }`), calls `addToHistory()`, and renders it. `renderRecipe()` shows a "Get the full recipe on [Blog]" link instead of steps; older AI-generated recipes still saved in history/favorites have a `steps` array (and maybe `servings`), and are rendered with their steps instead.

**Cross-page recipe viewing:** history.html and favorites.html don't render a full recipe inline — clicking "View recipe" calls `viewRecipe(recipe)`, which stashes the recipe JSON in `cookTonight_viewRecipe` in localStorage and navigates to `index.html`. On load, `index.html` calls `consumePendingViewRecipe()` to pop and render it (single-use handoff, not persisted state).
