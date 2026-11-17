# How the App Picks a Recipe (Our "Harness")

This document explains, in plain English, everything that happens between someone typing "eggs, rice" and the app showing them a recipe. It's written for someone who doesn't read code. File and function names are included so a developer can find each piece. A *function* is a named block of code that does one job.

Written November 17, 2026, from the code on the `curated-recipes` branch.

---

## 1. Every place the code decides which recipe to show

**No AI is involved.** The app makes no calls to Claude, ChatGPT, or any other AI model. The only time it fetches anything over the internet is when it loads our own recipe list, `recipes.json`, from our own website (`script.js`, `loadRecipeCatalog`). The only mentions of AI left in the code are in `shared.js`, which *deletes* old AI keys saved by an earlier version of the app.

| File | Function | What it does |
|---|---|---|
| `script.js` | `findRecipe` | Runs when you click **"What should I cook?"** It loads the recipe list, passes along your ingredients, pantry staples and filters to get a ranked list of matches, and shows the first one. |
| `script.js` | `loadRecipeCatalog` | Fetches `recipes.json` from the website the first time it's needed, then keeps a copy so it doesn't fetch again until you reload the page. |
| `matching.js` | `findMatchingRecipes` | **The heart of the app.** Takes the full recipe list plus your input and returns the matching recipes, best first. All the rules in section 2 live here. |
| `matching.js` | `ingredientsMatch` (with helpers `normalizeWord`, `ingredientWords`, `containsWords`) | Decides whether one ingredient you have counts as one the recipe needs. |
| `matching.js` | `recipeFitsDiet`, `recipeFitsTime`, `recipeFitsCuisine` | The three filters. Each answers yes or no for one recipe. |
| `script.js` | `showNextMatch` | Runs when you click **"Suggest something else."** It doesn't search again. It moves to the next recipe in the ranked list it already has. |
| `script.js` | `showMatch` | Turns the chosen recipe into a card, records it in History, and displays it. |
| `shared.js` → `script.js` | `viewRecipe`, then `consumePendingViewRecipe` (called from `init`) | When you click **"View recipe"** on the History or Favorites page, *you* chose the recipe, not the app. It's passed to the main page and shown as it was saved. |

---

## 2. The matching rules, step by step

All of these live in `matching.js`, mostly in `findMatchingRecipes`.

**Step 1: Apply the filters.** The app looks at every recipe in the list and throws out any that fail a filter you chose. If you leave a filter on "Any" or "No restriction," it's skipped.
- **Dietary preference** (`recipeFitsDiet`): a recipe stays only if it's tagged with that diet. One shortcut: a recipe tagged *vegan* also counts as *vegetarian* and *dairy-free* (the `DIET_IMPLIES` list at the top of the file). The app doesn't check the ingredients themselves. It trusts the tags we typed in.
- **Time available** (`recipeFitsTime`): a recipe stays only if its total time is at or under your limit (15, 30 or 45 minutes). A recipe with no time listed is thrown out whenever a time limit is chosen.
- **Cuisine** (`recipeFitsCuisine`): a recipe stays only if its cuisine exactly matches the one you picked. Capital letters don't matter.

**Step 2: Compare ingredients.** For each remaining recipe, the app goes through its main ingredients one at a time and asks, "Does the user have this?"
- It counts as **have** if it matches something you typed *or* one of your pantry staples.
- Otherwise it counts as **need**.

**Step 3: How two ingredient names "match"** (`ingredientsMatch`):
1. Both names are lowercased and split into words.
2. Simple plurals are trimmed, so "eggs" becomes "egg" and "tomatoes" becomes "tomato" (`normalizeWord`).
3. They match if one name's words appear, as whole words, inside the other. So "chicken" matches "chicken thighs," and "eggs" matches "egg." But "egg" does *not* match "eggplant," and "pepper" does *not* match "peppermint," because those aren't whole words.

**Step 4: Must use something you typed.** A recipe is kept only if at least one of its ingredients matched something you **typed in**. Pantry staples help a recipe score better, but a recipe that only matches your pantry (say, only "garlic" and "soy sauce") is dropped.

**Step 5: Rank what's left.** Recipes are sorted best first by:
1. the biggest **share** of the recipe's ingredients you already have (for example, 4 of 5 beats 6 of 10)
2. then, if tied, the most ingredients you have
3. then the fewest ingredients you'd need to buy
4. then the quickest to cook

**Step 6: Show one at a time.** The top recipe is shown. "Suggest something else" moves down the same list.

---

## 3. What information the matching uses, and what it ignores

**It uses:**
| Information | Where it comes from |
|---|---|
| The ingredients you typed | The "Ingredients you have" box |
| Your pantry staples | The active profile, saved in your browser |
| Diet, time and cuisine choices | The three dropdowns |
| The recipe list | `recipes.json`, published as part of our website |

**It does NOT use:**
- **Favorites.** Hearting a recipe doesn't make it show up more often.
- **History.** Past suggestions don't affect future ones, and the app may suggest the same recipe again.
- Anything about you beyond the above: no location, account, age, or past behavior.
- Any outside recipe source or AI.

**Where your data is stored:** in your own browser's **localStorage**, a small storage area each website gets inside your browser. Nothing is sent to us. It's all handled in `shared.js`, except the "last typed ingredients" list, which `script.js` handles.
| What | Saved under the name |
|---|---|
| All profiles, each with its own pantry staples, history (last 30) and favorites | `cookTonight_profiles` |
| Which profile is active | `cookTonight_activeProfileId` |
| The ingredients you last typed (shared by every profile) | `cookTonight_lastIngredients` |
| A recipe being passed from History or Favorites to the main page (deleted right after) | `cookTonight_viewRecipe` |

---

## 4. Checks on the result, and what happens when things go wrong

**Checks before searching:**
- The **"What should I cook?"** button stays greyed out until you've added at least one ingredient (`updateCookButtonState`).

**If the recipe list can't load** (`loadRecipeCatalog`), you see one of these messages instead of a recipe:
| Problem | Message shown |
|---|---|
| The browser couldn't fetch the file at all (usually because the page was opened by double-clicking instead of through a web server) | "Couldn't load the recipe list. Open the app through the local server (http://localhost:8000) instead of double-clicking index.html." |
| The website answered with an error (for example, file not found) | "Couldn't load the recipe list (error 404)." with the actual error number |
| The file has a typo and can't be read | "recipes.json has a typo in it, so the recipe list couldn't be read." |
| The file isn't a list | "recipes.json should be a list of recipes wrapped in [ ]." |
| The list is empty | "The recipe list is empty. Add some recipes to recipes.json first." |

**If nothing matches** (`findRecipe`): "No recipes use those ingredients with these filters. Try adding ingredients or loosening a filter."

**If you've seen every match** (`showNextMatch`): "That's every match. Try adding ingredients or loosening a filter."

**Checks when showing a recipe** (`renderRecipe`):
- The "Get the full recipe" button only appears if the recipe's link is a real web address (it starts with `http://` or `https://`).
- A missing title shows as "Tonight's recipe."
- Old AI-made recipes saved in History or Favorites show their saved steps instead of a link.

**What's *not* checked:** whether each recipe in `recipes.json` is filled in correctly (see section 6).

---

## 5. What we built vs. what we rent

| We built this | We rent this |
|---|---|
| **The curated recipe list** (`recipes.json`): 20 recipes, each hand-checked against its original page, with main ingredients, time, diet tags and cuisine | **Vercel**: hosts the website (per our setup; there's no Vercel settings file in the code, so the settings live in Vercel's dashboard) |
| **The matching rules** (`matching.js`): whole-word matching, plural handling, the "must use something you typed" rule, and the ranking order | **GitHub**: stores the code (`github.com/crewbanks/cook-tonight`) |
| **The recipe flow** (`script.js`): search, "Suggest something else," the recipe card, and error messages | **The recipe blogs we link to**: the actual recipes, instructions and photos belong to 9 blogs: RecipeTin Eats, Just One Cookbook, Korean Bapsang, Love and Lemons, Pardon Your French, Pati Jinich, Spain on a Fork, Swasthi's Recipes and The Daring Gourmet |
| **Profiles, History and Favorites** (`shared.js`, `history.js`, `favorites.js`) | **Google Fonts**: serves the Fraunces heading font (loaded at the top of `design.css`) |
| **The look** (`design.css`, the Enamel & Butter palette, the index-card recipe design) and the three pages | **The user's web browser**: runs the app and stores all user data in localStorage |
| **The product plan and docs** (`prd.md`, `CLAUDE.md`, `README.md`, `build-log.md`) | **Stripe** (planned): would handle payments for the paid tier |

---

## 6. Things that look fragile, duplicated or missing

*Listed only. Nothing has been changed.*

### Fragile
1. **Nothing checks `recipes.json` for mistakes.** If someone adds a recipe with a misspelled cuisine ("mexican food"), a diet tag that isn't on the list ("veggie"), a time written as text ("20 min"), or a repeated id, the app won't complain. That recipe will quietly never show up under that filter, or the wrong one will get hearted.
2. **Diet filters rely only on the tags we typed in.** The app never checks the ingredients. One wrong tag could suggest a recipe with dairy to someone who picked "Dairy-free." For a food app, this is the riskiest spot.
3. **Matching only knows exact words.** It doesn't know that "scallions" and "green onions" are the same thing, or that "ground beef" is beef for a recipe that just says "beef." It also matches loosely sometimes: typing "onion" counts as having "green onions."
4. **The plural trimming is simple.** It handles "eggs" and "tomatoes," but irregular plurals like "leaves" vs. "leaf" won't match.
5. **The ranking favors short ingredient lists.** Because it ranks by *share*, a recipe where you have 2 of 2 ingredients (100%) always beats one where you have 9 of 10 (90%), even though the 9-of-10 recipe may be the better use of your fridge.
6. **The "couldn't load" message is written for local testing.** On the live Vercel site, a dropped internet connection would tell a regular user to "open the app through the local server (http://localhost:8000)," which won't make sense to them.
7. **Saving to the browser isn't protected from errors.** If the browser refuses to save (private browsing on some browsers, or storage full), the profile code in `shared.js` (`persistProfiles`, `loadProfiles`) doesn't catch the error, so parts of the app could stop working. The "View recipe" handoff *is* protected, so the code is inconsistent here.
8. **User data lives in one browser only.** Clearing browser data erases every profile, favorite and history entry. There's no backup, export or way to move it to another device.
9. **Links to blogs can break.** If a blog moves or deletes a post, our "Get the full recipe" button leads nowhere, and nothing checks for that.
10. **Favorites depend on each recipe's `id` never changing.** Renaming an id in `recipes.json` won't remove the saved favorite, but that favorite will no longer be recognized as the same recipe (for example, the heart won't show as filled when it comes up again).

### Duplicated
11. **The cuisine list is written in four places:** the dropdown in `index.html`, the values in `recipes.json`, `README.md`, and `CLAUDE.md`. They must all be kept in sync by hand.
12. **The diet list is written in several places:** the dropdown in `index.html`, the vegan shortcut in `matching.js`, `README.md`, and `CLAUDE.md`.
13. **History fills up with skipped suggestions.** Every recipe shown, including ones you skip with "Suggest something else," is saved to History. Searching twice saves the same recipe twice. With a 30-item limit, real history gets pushed out quickly.
14. **Saved recipes are frozen copies.** Favorites and History store a snapshot of the recipe (including which ingredients you had *that day*). If we fix a recipe's details in `recipes.json`, saved copies keep the old version.
15. **`history.js` and `favorites.js` are nearly identical.** This is small and not a real problem today.

### Missing
16. **Automatic tests are new and small.** When this was first written there were none. Since then, the `evals/` folder added 13 cases that run the matching rules automatically (first run: 10 of 13 pass; see `evals/results/2026-11-17.md`). They test the matching code only, not the pages themselves, and there's no case yet for "egg" vs. "eggplant."
17. **The catalog is thin for some filters.** Of the 20 recipes, only 1 takes 15 minutes or less, only 2 are vegan, and 3 have no diet tags, so they never appear when any diet is picked. Many filter combinations will return "No recipes."
18. **Nothing personalizes yet.** The paid tier in `prd.md` promises recommendations based on past recipes and preferences, but matching ignores History and Favorites today.
19. **Leftover unused code.** `generateRecipeId` in `shared.js` isn't used anywhere (it was for the old AI recipes).
20. **The first profile is hard-coded with a real name ("Camryn")** in `shared.js`. Every new visitor on the live site starts with a profile by that name.
21. **The button isn't locked while searching.** Clicking "What should I cook?" twice quickly runs two searches. With a small local file this is harmless, but it's untidy.
22. **Google Fonts contacts Google.** `prd.md` says no data is sent to any other company. That's true for user data, but each page visit does ask Google's servers for the heading font, so Google sees the visitor's internet address.
