// Matching recipes from recipes.json against what the user has on hand.
// index.html only, loaded before script.js. No DOM access here, so it can be tested on its own.

// A recipe tagged with the key also satisfies these diet filters.
const DIET_IMPLIES = {
  vegan: ["vegetarian", "dairy-free"],
};

// Splits what the user typed into separate ingredients:
// "CHICKEN , Rice,onion" becomes ["CHICKEN", "Rice", "onion"].
// Used by script.js for both boxes, and by the evals (evals/evals.js).
function splitIngredientInput(text) {
  return String(text || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

// Reduce simple plurals so "eggs" matches "egg" and "tomatoes" matches "tomato".
function normalizeWord(word) {
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 4 && /(oes|ches|shes|xes|sses)$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

function ingredientWords(text) {
  return String(text || "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map(normalizeWord);
}

// True if `needle` appears as a run of whole words inside `haystack`.
function containsWords(haystack, needle) {
  if (!needle.length || needle.length > haystack.length) return false;
  for (let start = 0; start + needle.length <= haystack.length; start++) {
    if (needle.every((word, i) => haystack[start + i] === word)) return true;
  }
  return false;
}

// Whole-word match in either direction: "chicken" matches "chicken thighs",
// but "egg" does not match "eggplant" and "pepper" does not match "peppermint".
function ingredientsMatch(a, b) {
  const wordsA = ingredientWords(a);
  const wordsB = ingredientWords(b);
  return containsWords(wordsA, wordsB) || containsWords(wordsB, wordsA);
}

function recipeFitsDiet(recipe, diet) {
  if (!diet) return true;
  const tags = (recipe.diet || []).map((t) => String(t).toLowerCase());
  return tags.some((tag) => tag === diet || (DIET_IMPLIES[tag] || []).includes(diet));
}

function recipeFitsTime(recipe, maxMinutes) {
  if (!maxMinutes) return true;
  return typeof recipe.totalTimeMinutes === "number" && recipe.totalTimeMinutes <= maxMinutes;
}

function recipeFitsCuisine(recipe, cuisine) {
  if (!cuisine) return true;
  return String(recipe.cuisine || "").toLowerCase() === cuisine.toLowerCase();
}

// Returns matching recipes, best first, as { recipe, have, need }.
// Only recipes that use at least one of the user's typed ingredients (not just
// pantry staples) are included. Ranking prefers the recipes where the user already
// has the largest share of what's needed, then the most matched ingredients,
// then the fewest missing, then the quickest.
function findMatchingRecipes(recipes, { ingredients = [], pantry = [], diet = "", maxMinutes = 0, cuisine = "" } = {}) {
  const matches = [];

  (recipes || []).forEach((recipe) => {
    if (!recipeFitsDiet(recipe, diet) || !recipeFitsTime(recipe, maxMinutes) || !recipeFitsCuisine(recipe, cuisine)) {
      return;
    }

    const have = [];
    const need = [];
    let usesTypedIngredient = false;

    (recipe.ingredients || []).forEach((item) => {
      const fromTyped = ingredients.some((mine) => ingredientsMatch(mine, item));
      if (fromTyped) usesTypedIngredient = true;
      if (fromTyped || pantry.some((mine) => ingredientsMatch(mine, item))) {
        have.push(item);
      } else {
        need.push(item);
      }
    });

    if (usesTypedIngredient) matches.push({ recipe, have, need });
  });

  const share = (m) => m.have.length / (m.have.length + m.need.length);
  const minutes = (m) => (typeof m.recipe.totalTimeMinutes === "number" ? m.recipe.totalTimeMinutes : 9999);

  return matches.sort(
    (a, b) =>
      share(b) - share(a) ||
      b.have.length - a.have.length ||
      a.need.length - b.need.length ||
      minutes(a) - minutes(b)
  );
}
