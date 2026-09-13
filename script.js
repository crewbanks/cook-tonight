// ---- State ----
let ingredients = [];
let lastRecipeNames = [];

// ---- Elements ----
const ingredientInput = document.getElementById("ingredientInput");
const addIngredientBtn = document.getElementById("addIngredientBtn");
const chipsContainer = document.getElementById("ingredientChips");
const cookBtn = document.getElementById("cookBtn");
const emptyHint = document.getElementById("emptyHint");
const dietSelect = document.getElementById("dietSelect");
const timeSelect = document.getElementById("timeSelect");

const resultArea = document.getElementById("resultArea");
const loadingState = document.getElementById("loadingState");
const errorState = document.getElementById("errorState");
const errorMessage = document.getElementById("errorMessage");
const recipeCard = document.getElementById("recipeCard");

const recipeName = document.getElementById("recipeName");
const recipeTime = document.getElementById("recipeTime");
const recipeServings = document.getElementById("recipeServings");
const recipeBlurb = document.getElementById("recipeBlurb");
const haveList = document.getElementById("haveList");
const needBlock = document.getElementById("needBlock");
const needList = document.getElementById("needList");
const stepsList = document.getElementById("stepsList");
const anotherBtn = document.getElementById("anotherBtn");

const settingsBtn = document.getElementById("settingsBtn");
const settingsModal = document.getElementById("settingsModal");
const apiKeyInput = document.getElementById("apiKeyInput");
const saveKeyBtn = document.getElementById("saveKeyBtn");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");

const API_KEY_STORAGE = "cookTonight_apiKey";
const INGREDIENTS_STORAGE = "cookTonight_lastIngredients";
const MODEL = "claude-sonnet-5";

// ---- Init ----
function init() {
  const savedIngredients = localStorage.getItem(INGREDIENTS_STORAGE);
  if (savedIngredients) {
    try {
      ingredients = JSON.parse(savedIngredients);
    } catch (e) {
      ingredients = [];
    }
  }
  renderChips();
  updateCookButtonState();

  if (!getApiKey()) {
    openSettings();
  }
}

function getApiKey() {
  return localStorage.getItem(API_KEY_STORAGE) || "";
}

// ---- Ingredient chips ----
function addIngredientFromInput() {
  const value = ingredientInput.value.trim();
  if (!value) return;

  // allow comma-separated entries in one go
  value.split(",").forEach((part) => {
    const clean = part.trim();
    if (clean && !ingredients.some((i) => i.toLowerCase() === clean.toLowerCase())) {
      ingredients.push(clean);
    }
  });

  ingredientInput.value = "";
  persistIngredients();
  renderChips();
  updateCookButtonState();
  ingredientInput.focus();
}

function removeIngredient(index) {
  ingredients.splice(index, 1);
  persistIngredients();
  renderChips();
  updateCookButtonState();
}

function persistIngredients() {
  localStorage.setItem(INGREDIENTS_STORAGE, JSON.stringify(ingredients));
}

function renderChips() {
  chipsContainer.innerHTML = "";
  ingredients.forEach((ingredient, index) => {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.innerHTML = `${escapeHtml(ingredient)} <button type="button" aria-label="Remove ${escapeHtml(
      ingredient
    )}">&times;</button>`;
    chip.querySelector("button").addEventListener("click", () => removeIngredient(index));
    chipsContainer.appendChild(chip);
  });
}

function updateCookButtonState() {
  const hasIngredients = ingredients.length > 0;
  cookBtn.disabled = !hasIngredients;
  emptyHint.hidden = hasIngredients;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---- Settings modal ----
function openSettings() {
  apiKeyInput.value = getApiKey();
  settingsModal.hidden = false;
  apiKeyInput.focus();
}

function closeSettings() {
  settingsModal.hidden = true;
}

function saveApiKey() {
  const value = apiKeyInput.value.trim();
  if (value) {
    localStorage.setItem(API_KEY_STORAGE, value);
  }
  closeSettings();
}

// ---- Recipe generation ----
async function requestRecipe(avoidRepeat) {
  const apiKey = getApiKey();
  if (!apiKey) {
    openSettings();
    return;
  }

  resultArea.hidden = false;
  loadingState.hidden = false;
  errorState.hidden = true;
  recipeCard.hidden = true;
  resultArea.scrollIntoView({ behavior: "smooth", block: "start" });

  const diet = dietSelect.value;
  const time = timeSelect.value;

  let prompt = `I have these ingredients at home: ${ingredients.join(", ")}.\n`;
  prompt += "Suggest ONE simple recipe I can cook using mostly what I have. ";
  prompt += "It's fine if a couple of common pantry staples (salt, oil, pepper, etc.) or one or two easy-to-find extra ingredients are needed, but keep it minimal.\n";
  if (diet) prompt += `Dietary preference: ${diet}.\n`;
  if (time) prompt += `Time available: ${time}.\n`;
  if (avoidRepeat && lastRecipeNames.length) {
    prompt += `Please suggest something different from: ${lastRecipeNames.join(", ")}.\n`;
  }
  prompt += `\nRespond with ONLY valid JSON (no markdown fences, no extra text) in exactly this shape:
{
  "name": "Recipe name",
  "blurb": "One short enticing sentence about the dish",
  "time": "e.g. 25 minutes",
  "servings": "e.g. Serves 2",
  "haveIngredients": ["ingredient the user already has, as used in the recipe"],
  "needIngredients": ["any extra ingredient not in the user's list, if needed"],
  "steps": ["step 1", "step 2", "..."]
}`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1200,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(
        response.status === 401
          ? "That API key was rejected. Double-check it in settings."
          : `Request failed (${response.status}). ${errBody.slice(0, 200)}`
      );
    }

    const data = await response.json();
    const rawText = data.content && data.content[0] && data.content[0].text;
    if (!rawText) throw new Error("The response didn't include any content.");

    const recipe = parseRecipeJson(rawText);
    lastRecipeNames.push(recipe.name);
    renderRecipe(recipe);
  } catch (err) {
    showError(err.message || "Something went wrong. Please try again.");
  } finally {
    loadingState.hidden = true;
  }
}

function parseRecipeJson(rawText) {
  let cleaned = rawText.trim();
  // strip markdown code fences if the model added them anyway
  cleaned = cleaned.replace(/^```(json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    throw new Error("Couldn't understand the recipe response. Please try again.");
  }
}

function renderRecipe(recipe) {
  recipeName.textContent = recipe.name || "Tonight's recipe";
  recipeTime.textContent = recipe.time || "";
  recipeTime.hidden = !recipe.time;
  recipeServings.textContent = recipe.servings || "";
  recipeServings.hidden = !recipe.servings;
  recipeBlurb.textContent = recipe.blurb || "";

  haveList.innerHTML = "";
  (recipe.haveIngredients || []).forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    haveList.appendChild(li);
  });

  const needItems = recipe.needIngredients || [];
  needList.innerHTML = "";
  needItems.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    needList.appendChild(li);
  });
  needBlock.hidden = needItems.length === 0;

  stepsList.innerHTML = "";
  (recipe.steps || []).forEach((step) => {
    const li = document.createElement("li");
    li.textContent = step;
    stepsList.appendChild(li);
  });

  errorState.hidden = true;
  recipeCard.hidden = false;
}

function showError(message) {
  errorMessage.textContent = message;
  errorState.hidden = false;
  recipeCard.hidden = true;
}

// ---- Event listeners ----
addIngredientBtn.addEventListener("click", addIngredientFromInput);
ingredientInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addIngredientFromInput();
  }
});

cookBtn.addEventListener("click", () => {
  lastRecipeNames = [];
  requestRecipe(false);
});
anotherBtn.addEventListener("click", () => requestRecipe(true));

settingsBtn.addEventListener("click", openSettings);
closeSettingsBtn.addEventListener("click", closeSettings);
saveKeyBtn.addEventListener("click", saveApiKey);
settingsModal.addEventListener("click", (e) => {
  if (e.target === settingsModal) closeSettings();
});

init();
