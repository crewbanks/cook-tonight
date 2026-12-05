# Cook Tonight Build Log — ENTP 4332

## Week of September 13: Prototype

**What I built:** The first working Cook Tonight: you type the ingredients you have, and the page calls Claude through the Anthropic API to write a recipe. I added named profiles with their own API keys, a Cuisine filter, Pantry staples, History, Favorites, an Import page and a Serving size filter, plus a `CLAUDE.md` file describing how the app fits together.

**What I tried that was new:** I turned History, Favorites and Import from pop-up windows into real pages that share one `shared.js` file. Since the recipe card only lives on the home page, "View recipe" now passes the recipe through browser storage.

**What broke:** Three visual bugs: the Recipe URL box didn't match the name box, nested labels had uneven spacing, and the "Remove" link showed a grey browser border.

**How I fixed it:** Each one traced back to a single missing CSS rule, and all three were fixed in one commit.

**What I learned:** Claude only acts consistently when the rules are written down. `CLAUDE.md` turned it into an agent that knows my project, so new sessions start from my notes instead of guessing. I also learned to prompt with conditions, like "When this happens, do this," which gets the same result every time.

**What's next:** Decide whether people would trust AI-written recipes.

## Week of September 30: Removing the AI

**What I built:** On a new `curated-recipes` branch I removed Claude completely. Suggestions now come only from `recipes.json`: real blog recipes that credit the chef and link to the original post. I cut the Import page and the Serving size filter, and wrote my first `prd.md`.

**What I tried that was new:** Deleting the AI from an AI-course product, because an invented recipe has no cook behind it. I compared recipe APIs first: Spoonacular worked but would bring back API keys, TheMealDB's free key isn't allowed in public apps, and Edamam has no free plan. Spoonacular is parked for v2.

**What broke:** The app needed its own matching, and plain text matching treats "egg" as a match for "eggplant." Old API keys and Import data were also left behind in users' browsers.

**How I fixed it:** A new `matching.js` compares whole words, requires at least one typed ingredient, and ranks by how much of the recipe you already have. The app now erases saved API keys on load.

**What I learned:** How APIs and keys work, and to read free-plan limits and terms before building on a service, even though I moved forward without one. Removing a feature is its own piece of work.

**What's next:** `recipes.json` shipped empty, so filling it comes next.

## Week of November 2: Real recipes

**What I built:** A redesign: one `design.css`, an "Enamel & Butter" palette, the Fraunces font for headings, and a recipe card styled like an index card. I also added 20 recipes from nine blogs, two per cuisine, and merged the branch into `main` with my first pull request.

**What I tried that was new:** Treating recipes as data I'm responsible for. Each entry's chef, time and ingredients were read from the recipe's own page, and I wrote that rule into `CLAUDE.md`.

**What broke:** Chip text was too low-contrast to read easily, and recipes saved during the AI version would have lost their steps on the new card.

**How I fixed it:** Darkening the accent color brought chip text to a 4.7:1 contrast ratio, and older saved recipes keep a steps column.

**What I learned:** A guest speaker's talk on UI design shaped this week: what grabs the eye first, and how font and text color affect readability. I applied both, using a distinctive heading font and checking contrast with a number instead of trusting my eyes.

**What's next:** Measure whether the matching gives good answers, not just answers.

## Week of November 17: Adjusting searches

**What I built:** I updated `prd.md` with the freemium model ($29.99 a year, break-even at 9 subscribers), wrote `harness.md` to map how typed ingredients become a recipe, and built 13 evals that run through the real `matching.js`.

**What I tried that was new:** Mapping my own product before changing it. The harness listed 22 weak spots, such as a wrong diet tag sending a dairy recipe to someone who chose Dairy-free.

**What broke:** The first eval score was 10 of 13 (77%). For "eggs, cheese, bread," Macaroni and Cheese ranked above Croque Monsieur because "cheese" matched both cheddar and mozzarella. Spanish ingredients like "pollo" returned nothing.

**How I fixed it:** I moved the comma-splitting rule into `matching.js` so the evals test the real code, and left the failures in place as a baseline.

**What I learned:** I learned effective pricing strategies and used them in the freemium model. My professor taught me to keep running "break it" tests, like spaces inside ingredient names. And a pass isn't always a good answer: "eggs, spinach" passed with Pork Schnitzel.

**What's next:** Fix the "cheese counts twice" ranking and re-run the evals. My professor also asked me to think about Cook Tonight as a future business:

- A package or one-time purchase instead of a subscription?
- A paid tier with more filters, unlimited suggestions and imported recipes?
- Personalized recommendations, and AI-verified blog recipes whose links always work?

## When AI was confidently wrong

**What the AI claimed:** On Sept 30, Claude described its new matching as ranking recipes "by share of the recipe already on hand." That sounded exactly right, and with no recipes until Nov 3, there was nothing to test it on.

**What was actually true:** For "eggs, cheese, bread," the top pick was Macaroni and Cheese, which uses one of the three. Croque Monsieur uses two but came second. My word "cheese" matched both cheddar and mozzarella, so the two tied, and mac and cheese won for being 7 minutes faster. The same thing happened with "ground beef, tortillas, cheese, salsa."

**How I caught it:** In the Nov 17 evals lab I wrote each test case with its good answer decided in advance. Then, I ran all 13 cases through the real `matching.js`. Cases 2 and 4 failed, and the ranked list showed "cheese" being counted twice.

**What I learned:**

- A description of what code does is a claim, not a test.
- Deciding the right answer before running the test is what exposes the problem. The harness caught a second error the same way: `prd.md` says no data goes to other companies, but the heading font loads from Google.
- Even my own evals can be too easy, which is why "break it" tests matter.
