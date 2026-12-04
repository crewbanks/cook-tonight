// Recipe-matching evals. Loaded by evals/runner.html after ../matching.js.
// Runs every case in cases.json through the app's real matching code and
// writes a Markdown report into <pre id="report">. Run it with evals/run-evals.ps1.

// ---- Loading files ----
// Synchronous on purpose: the report must be finished before the page's "load" event,
// because that's when the headless browser saves the page for run-evals.ps1.
function loadJson(path) {
  const xhr = new XMLHttpRequest();
  xhr.open("GET", path, false);
  xhr.send();
  // Status 0 is what browsers report for a file read straight from disk.
  if (xhr.status !== 200 && xhr.status !== 0) throw new Error(`Couldn't load ${path} (error ${xhr.status}).`);
  if (!xhr.responseText) throw new Error(`Couldn't load ${path}.`);
  try {
    return JSON.parse(xhr.responseText);
  } catch (e) {
    throw new Error(`${path} has a typo in it and couldn't be read.`);
  }
}

// ---- Turning a case's input into what the app would search with ----
function typedIngredients(input) {
  if (typeof input.typedText === "string") return splitIngredientInput(input.typedText);
  return input.ingredients || [];
}

// ---- Our own definitions of the rules (deliberately not reusing matching.js's filters) ----
const DIET_ALSO_SATISFIED_BY = { vegetarian: ["vegan"], "dairy-free": ["vegan"] };

function tagsSatisfyDiet(recipe, diet) {
  const tags = (recipe.diet || []).map((t) => String(t).toLowerCase());
  return tags.includes(diet) || (DIET_ALSO_SATISFIED_BY[diet] || []).some((t) => tags.includes(t));
}

function recipeUses(recipe, ingredient) {
  return (recipe.ingredients || []).some((item) => ingredientsMatch(ingredient, item));
}

function typedUsedBy(recipe, typed) {
  return typed.filter((mine) => recipeUses(recipe, mine));
}

function title(recipe) {
  return recipe ? recipe.title || recipe.id || "(untitled)" : "(none)";
}

function listTitles(recipes) {
  const names = recipes.slice(0, 3).map((r) => `"${title(r)}"`);
  return names.join(", ") + (recipes.length > 3 ? ` and ${recipes.length - 3} more` : "");
}

const ok = (reason) => ({ pass: true, reason });
const fail = (reason) => ({ pass: false, reason });

// ---- The checks. Each gets the search result and returns pass/fail with a reason. ----
const CHECKS = {
  returns_recipe(ctx) {
    return ctx.recipes.length
      ? ok(`Returned ${ctx.recipes.length} recipe(s); first is "${title(ctx.top)}"`)
      : fail("No recipe returned (the app would show its no-match message)");
  },

  returns_no_match(ctx) {
    return ctx.recipes.length
      ? fail(`Expected no match, but got ${ctx.recipes.length}: ${listTitles(ctx.recipes)}`)
      : ok("No recipe returned, so the app shows its no-match message");
  },

  uses_typed_ingredient(ctx) {
    const bad = ctx.recipes.filter((r) => typedUsedBy(r, ctx.typed).length === 0);
    return bad.length
      ? fail(`These use none of the typed ingredients: ${listTitles(bad)}`)
      : ok(ctx.recipes.length ? "Every recipe uses a typed ingredient" : "Nothing returned to check");
  },

  respects_diet(ctx) {
    const diet = ctx.input.diet;
    if (!diet) return ok("No diet picked");
    const bad = ctx.recipes.filter((r) => !tagsSatisfyDiet(r, diet));
    return bad.length
      ? fail(`Not tagged ${diet}: ${listTitles(bad)}`)
      : ok(ctx.recipes.length ? `Every recipe is ${diet}` : "Nothing returned to check");
  },

  fits_time(ctx) {
    const limit = ctx.input.maxMinutes;
    if (!limit) return ok("No time limit picked");
    const bad = ctx.recipes.filter((r) => !(typeof r.totalTimeMinutes === "number" && r.totalTimeMinutes <= limit));
    return bad.length
      ? fail(`Over ${limit} minutes: ${listTitles(bad)}`)
      : ok(ctx.recipes.length ? `Every recipe takes ${limit} minutes or less` : "Nothing returned to check");
  },

  has_credit_and_link(ctx) {
    const bad = ctx.recipes.filter((r) => {
      if (!String(r.chef || "").trim() || !String(r.blog || "").trim()) return true;
      try {
        const url = new URL(r.url);
        return url.protocol !== "https:" || !url.hostname.includes(".");
      } catch (e) {
        return true;
      }
    });
    return bad.length
      ? fail(`Missing chef, blog or a proper https:// link: ${listTitles(bad)}`)
      : ok(ctx.recipes.length ? "Every recipe credits a chef and blog and has an https:// link" : "Nothing returned to check");
  },

  top_uses_at_least(ctx, check) {
    if (!ctx.top) return fail("No recipe returned");
    const used = typedUsedBy(ctx.top, ctx.typed);
    const summary = used.length ? used.join(", ") : "none";
    return used.length >= check.count
      ? ok(`"${title(ctx.top)}" uses ${used.length} typed ingredients (${summary})`)
      : fail(`"${title(ctx.top)}" uses only ${used.length} typed ingredient(s) (${summary}); wanted at least ${check.count}`);
  },

  top_includes_ingredient(ctx, check) {
    if (!ctx.top) return fail(`No recipe returned, so no ${check.ingredient}`);
    return recipeUses(ctx.top, check.ingredient)
      ? ok(`"${title(ctx.top)}" uses ${check.ingredient}`)
      : fail(`"${title(ctx.top)}" doesn't use ${check.ingredient}`);
  },

  excludes_ingredient(ctx, check) {
    const bad = ctx.recipes.filter((r) => recipeUses(r, check.ingredient));
    return bad.length
      ? fail(`These contain ${check.ingredient}: ${listTitles(bad)}`)
      : ok(`No recipe contains ${check.ingredient}`);
  },

  result_excludes_text(ctx, check) {
    const text = String(check.text).toLowerCase();
    return JSON.stringify(ctx.matches).toLowerCase().includes(text)
      ? fail(`"${check.text}" appears in the result`)
      : ok(`"${check.text}" doesn't appear in the result`);
  },
};

// ---- Running one case ----
function runCase(testCase, catalog) {
  const input = testCase.input || {};
  const typed = typedIngredients(input);
  const matches = findMatchingRecipes(catalog, {
    ingredients: typed,
    pantry: input.pantry || [],
    diet: input.diet || "",
    maxMinutes: input.maxMinutes || 0,
    cuisine: input.cuisine || "",
  });
  const recipes = matches.map((m) => m.recipe);
  const ctx = { input, typed, matches, recipes, top: recipes[0] };

  const results = (testCase.checks || []).map((check) => {
    const fn = CHECKS[check.type];
    const result = fn ? fn(ctx, check) : fail(`Unknown check type "${check.type}"`);
    return { type: check.type, ...result };
  });

  return { testCase, ctx, results, pass: results.length > 0 && results.every((r) => r.pass) };
}

// ---- Writing the report ----
function cell(text) {
  return String(text).replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function describeInput(input, typed) {
  const parts = [];
  if (typeof input.typedText === "string") parts.push(`typed "${input.typedText}"`);
  else parts.push(typed.length ? typed.join(", ") : "(empty)");
  if (input.diet) parts.push(`diet: ${input.diet}`);
  if (input.maxMinutes) parts.push(`≤ ${input.maxMinutes} min`);
  if (input.cuisine) parts.push(`cuisine: ${input.cuisine}`);
  return parts.join("; ");
}

function buildReport(runs, date) {
  const passed = runs.filter((r) => r.pass).length;
  const allChecks = runs.flatMap((r) => r.results);
  const checksPassed = allChecks.filter((c) => c.pass).length;
  const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);

  const lines = [
    `# Eval results: ${date}`,
    "",
    "Every case was run through the app's real matching code (`matching.js`) against `recipes.json`.",
    "Checks about diet, time, credit, links and typed ingredients look at every recipe in the ranked list (everything “Suggest something else” could show), not just the first one.",
    "",
    "| Case | Pass/Fail | First recipe | Reason |",
    "|---|---|---|---|",
  ];

  runs.forEach((run) => {
    const failed = run.results.filter((c) => !c.pass);
    const reason = failed.length
      ? failed.map((c) => c.reason).join("; ")
      : run.results.length === 1 ? "The 1 check passed" : `All ${run.results.length} checks passed`;
    const first = run.ctx.top ? title(run.ctx.top) : "No match";
    lines.push(`| ${cell(run.testCase.id)} | ${run.pass ? "✅ Pass" : "❌ Fail"} | ${cell(first)} | ${cell(reason)} |`);
  });

  lines.push(
    "",
    `**Pass rate: ${passed} of ${runs.length} cases (${pct(passed, runs.length)}%).** ` +
      `Individual checks: ${checksPassed} of ${allChecks.length} (${pct(checksPassed, allChecks.length)}%).`,
    "",
    "## Notes",
    "",
    "- No pantry staples are used in any case.",
    "- The link check only confirms each link is written as a proper `https://` address. It doesn't go online to see if the page still exists.",
    "- The no-match message itself is shown by the page (`script.js`), which the eval doesn't open. A case with no recipe means the app would show that message."
  );
  runs.forEach((run) => {
    if (run.testCase.note) lines.push(`- **${run.testCase.id}:** ${run.testCase.note}`);
  });

  lines.push("", "## Details", "");
  runs.forEach((run) => {
    lines.push(`### ${run.testCase.id}: ${run.pass ? "Pass" : "Fail"}`, "");
    lines.push(`- **Input:** ${describeInput(run.testCase.input || {}, run.ctx.typed)}`);
    if (run.testCase.goodAnswer) lines.push(`- **Good answer:** ${run.testCase.goodAnswer}`);
    lines.push(`- **Ranked results:** ${run.ctx.recipes.length ? run.ctx.recipes.map(title).join(" → ") : "none"}`);
    run.results.forEach((c) => lines.push(`- ${c.pass ? "✅" : "❌"} \`${c.type}\`: ${c.reason}`));
    lines.push("");
  });

  return lines.join("\n");
}

// ---- Main ----
(function main() {
  const report = document.getElementById("report");
  const date = new URLSearchParams(location.search).get("date") || new Date().toISOString().slice(0, 10);
  try {
    const catalog = loadJson("../recipes.json");
    const cases = loadJson("cases.json");
    if (!Array.isArray(catalog)) throw new Error("recipes.json should be a list wrapped in [ ].");
    if (!Array.isArray(cases)) throw new Error("cases.json should be a list wrapped in [ ].");
    report.textContent = buildReport(cases.map((c) => runCase(c, catalog)), date);
    report.dataset.status = "done";
  } catch (err) {
    report.textContent = `EVAL ERROR: ${err.message}`;
    report.dataset.status = "error";
  }
})();
