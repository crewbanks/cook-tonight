# What Should I Cook Tonight?

A tiny static web app that suggests a real recipe based on ingredients you already have at home. No backend, no build tools, no API keys — just HTML, CSS, and JavaScript, plus a hand-curated list of blog recipes in `recipes.json`.

## How it works

1. Type in the ingredients you have (comma-separated or one at a time). Pantry staples you always have can be saved to your profile.
2. Optionally pick a dietary preference, how much time you have, and a cuisine.
3. Click "What should I cook?" — the app picks the best match from `recipes.json`, shows which ingredients you have and which you'd still need, credits the chef and blog, and links to the original post for the full recipe.

## Adding recipes

Recipes live in `recipes.json`, a list wrapped in `[ ]`. Each entry looks like this:

```json
{
  "id": "smitten-kitchen-chicken-rice",
  "title": "One-Pan Chicken and Rice",
  "chef": "Chef Name",
  "blog": "Blog Name",
  "url": "https://example.com/the-original-post",
  "ingredients": ["chicken thighs", "rice", "spinach", "lemon"],
  "totalTimeMinutes": 40,
  "diet": ["gluten-free", "dairy-free"],
  "cuisine": "Mediterranean"
}
```

- `id`: a short unique name. Favorites rely on it, so don't change it once set.
- `ingredients`: main ingredients only — leave out salt, oil, and water.
- `totalTimeMinutes`: a plain number, no quotes.
- `diet`: any of `vegetarian`, `vegan`, `gluten-free`, `dairy-free` (vegan also counts as vegetarian and dairy-free). Use `[]` for none.
- `cuisine`: one of the choices in the Cuisine dropdown (Indian, Japanese, Chinese, Korean, French, German, Spanish, Mexican, American, Mediterranean, Middle Eastern), or `""`.
- Separate entries with commas, and don't put a comma after the last one.

Don't copy instructions or photos from the post — the app links out to it instead.

## Running it locally

Serve the folder with any static file server, e.g.:

```
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. Opening `index.html` by double-clicking won't work: browsers block the page from reading `recipes.json` that way, and the app will show a message saying so.

## Deploying

This app is a static site, so it deploys as-is to Vercel, Netlify, GitHub Pages, or similar with zero configuration. Note that `recipes.json` is published along with the site, so anyone can view it.
