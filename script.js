// ---- State ----
let ingredients = [];
let lastRecipeNames = [];
let currentRecipe = null;
const MAX_HISTORY = 30;

// ---- Elements ----
const ingredientInput = document.getElementById("ingredientInput");
const addIngredientBtn = document.getElementById("addIngredientBtn");
const chipsContainer = document.getElementById("ingredientChips");
const pantryInput = document.getElementById("pantryInput");
const addPantryBtn = document.getElementById("addPantryBtn");
const pantryChipsContainer = document.getElementById("pantryChips");
const pantryReadMoreBtn = document.getElementById("pantryReadMoreBtn");
const cookBtn = document.getElementById("cookBtn");
const emptyHint = document.getElementById("emptyHint");
const dietSelect = document.getElementById("dietSelect");
const timeSelect = document.getElementById("timeSelect");
const cuisineSelect = document.getElementById("cuisineSelect");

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
const favoriteBtn = document.getElementById("favoriteBtn");

const historyBtn = document.getElementById("historyBtn");
const historyModal = document.getElementById("historyModal");
const historyList = document.getElementById("historyList");
const historyEmpty = document.getElementById("historyEmpty");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const closeHistoryBtn = document.getElementById("closeHistoryBtn");

const favoritesBtn = document.getElementById("favoritesBtn");
const favoritesModal = document.getElementById("favoritesModal");
const favoritesList = document.getElementById("favoritesList");
const favoritesEmpty = document.getElementById("favoritesEmpty");
const closeFavoritesBtn = document.getElementById("closeFavoritesBtn");

const settingsBtn = document.getElementById("settingsBtn");
const settingsModal = document.getElementById("settingsModal");
const profileTabs = document.getElementById("profileTabs");
const profileNameInput = document.getElementById("profileNameInput");
const apiKeyInput = document.getElementById("apiKeyInput");
const deleteProfileBtn = document.getElementById("deleteProfileBtn");
const saveKeyBtn = document.getElementById("saveKeyBtn");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");

const API_KEY_STORAGE = "cookTonight_apiKey"; // legacy, migrated into profiles
const PROFILES_STORAGE = "cookTonight_profiles";
const ACTIVE_PROFILE_STORAGE = "cookTonight_activeProfileId";
const INGREDIENTS_STORAGE = "cookTonight_lastIngredients";
const MODEL = "claude-sonnet-5";

// ---- Profiles state ----
let profiles = [];
let activeProfileId = null; // profile whose key is used for API requests
let editingProfileId = null; // profile currently shown in the editor fields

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

  loadProfiles();
  renderPantryChips();

  if (!getApiKey()) {
    openSettings();
  }
}

function getActiveProfile() {
  return profiles.find((p) => p.id === activeProfileId);
}

function getApiKey() {
  const active = getActiveProfile();
  return (active && active.apiKey) || "";
}

// ---- Profiles ----
function generateProfileId() {
  return "p_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function generateRecipeId() {
  return "r_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function loadProfiles() {
  const saved = localStorage.getItem(PROFILES_STORAGE);
  if (saved) {
    try {
      profiles = JSON.parse(saved);
    } catch (e) {
      profiles = [];
    }
  }

  if (!Array.isArray(profiles) || profiles.length === 0) {
    // Migrate the previously single-key setup into a profile named "Camryn".
    const legacyKey = localStorage.getItem(API_KEY_STORAGE) || "";
    profiles = [{ id: generateProfileId(), name: "Camryn", apiKey: legacyKey, pantry: [], history: [], favorites: [] }];
    persistProfiles();
  }

  // Backfill fields for profiles saved before pantry/history/favorites existed.
  profiles.forEach((p) => {
    if (!Array.isArray(p.pantry)) p.pantry = [];
    if (!Array.isArray(p.history)) p.history = [];
    if (!Array.isArray(p.favorites)) p.favorites = [];
  });

  activeProfileId = localStorage.getItem(ACTIVE_PROFILE_STORAGE);
  if (!activeProfileId || !profiles.some((p) => p.id === activeProfileId)) {
    activeProfileId = profiles[0].id;
    localStorage.setItem(ACTIVE_PROFILE_STORAGE, activeProfileId);
  }
}

function persistProfiles() {
  localStorage.setItem(PROFILES_STORAGE, JSON.stringify(profiles));
}

function setActiveProfile(id) {
  activeProfileId = id;
  localStorage.setItem(ACTIVE_PROFILE_STORAGE, activeProfileId);
  renderPantryChips();
  updateFavoriteButtonState();
}

// ---- Pantry staples (per profile) ----
let pantryExpanded = false;

function addPantryFromInput() {
  const value = pantryInput.value.trim();
  if (!value) return;

  const profile = getActiveProfile();
  if (!profile) return;

  value.split(",").forEach((part) => {
    const clean = part.trim();
    if (clean && !profile.pantry.some((i) => i.toLowerCase() === clean.toLowerCase())) {
      profile.pantry.push(clean);
    }
  });

  pantryInput.value = "";
  persistProfiles();
  renderPantryChips();
  pantryInput.focus();
}

function removePantryIngredient(index) {
  const profile = getActiveProfile();
  if (!profile) return;
  profile.pantry.splice(index, 1);
  persistProfiles();
  renderPantryChips();
}

function renderPantryChips() {
  const profile = getActiveProfile();
  const pantry = (profile && profile.pantry) || [];
  pantryChipsContainer.innerHTML = "";
  pantry.forEach((ingredient, index) => {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.innerHTML = `${escapeHtml(ingredient)} <button type="button" aria-label="Remove ${escapeHtml(
      ingredient
    )}">&times;</button>`;
    chip.querySelector("button").addEventListener("click", () => removePantryIngredient(index));
    pantryChipsContainer.appendChild(chip);
  });

  updatePantryReadMore();
}

function updatePantryReadMore() {
  // Measure against the collapsed height first, since scrollHeight reflects
  // the full content regardless of the max-height clamp.
  pantryChipsContainer.classList.remove("expanded");
  const overflowing = pantryChipsContainer.scrollHeight > pantryChipsContainer.clientHeight + 1;

  if (!overflowing) pantryExpanded = false;
  pantryChipsContainer.classList.toggle("expanded", pantryExpanded && overflowing);

  pantryReadMoreBtn.hidden = !overflowing;
  pantryReadMoreBtn.textContent = pantryExpanded ? "Show less" : "Read more...";
}

function togglePantryExpanded() {
  pantryExpanded = !pantryExpanded;
  updatePantryReadMore();
}

// ---- History & Favorites (per profile) ----
function addToHistory(recipe) {
  const profile = getActiveProfile();
  if (!profile) return;
  profile.history.unshift(recipe);
  if (profile.history.length > MAX_HISTORY) {
    profile.history.length = MAX_HISTORY;
  }
  persistProfiles();
}

function isRecipeFavorited(id) {
  const profile = getActiveProfile();
  return !!(profile && profile.favorites.some((r) => r.id === id));
}

function setRecipeFavorited(recipe, shouldFavorite) {
  const profile = getActiveProfile();
  if (!profile) return;
  const idx = profile.favorites.findIndex((r) => r.id === recipe.id);
  if (shouldFavorite && idx === -1) {
    profile.favorites.unshift(recipe);
  } else if (!shouldFavorite && idx !== -1) {
    profile.favorites.splice(idx, 1);
  }
  persistProfiles();
}

function toggleFavoriteForRecipe(recipe) {
  setRecipeFavorited(recipe, !isRecipeFavorited(recipe.id));
}

function toggleCurrentFavorite() {
  if (!currentRecipe) return;
  toggleFavoriteForRecipe(currentRecipe);
  updateFavoriteButtonState();
  renderHistoryList();
  renderFavoritesList();
}

function updateFavoriteButtonState() {
  const favorited = currentRecipe ? isRecipeFavorited(currentRecipe.id) : false;
  favoriteBtn.textContent = favorited ? "♥" : "♡";
  favoriteBtn.classList.toggle("favorited", favorited);
  favoriteBtn.setAttribute("aria-pressed", String(favorited));
}

function buildRecipeListItem(recipe, onView) {
  const item = document.createElement("div");
  item.className = "recipe-list-item";

  const top = document.createElement("div");
  top.className = "recipe-list-item-top";

  const name = document.createElement("h3");
  name.textContent = recipe.name || "Untitled recipe";
  top.appendChild(name);

  const heart = document.createElement("button");
  heart.type = "button";
  const favorited = isRecipeFavorited(recipe.id);
  heart.className = "heart-btn small" + (favorited ? " favorited" : "");
  heart.textContent = favorited ? "♥" : "♡";
  heart.setAttribute("aria-label", "Toggle favorite");
  heart.addEventListener("click", () => {
    toggleFavoriteForRecipe(recipe);
    renderHistoryList();
    renderFavoritesList();
    if (currentRecipe && currentRecipe.id === recipe.id) updateFavoriteButtonState();
  });
  top.appendChild(heart);
  item.appendChild(top);

  if (recipe.time || recipe.servings) {
    const meta = document.createElement("div");
    meta.className = "recipe-meta";
    [recipe.time, recipe.servings].forEach((text) => {
      if (!text) return;
      const pill = document.createElement("span");
      pill.className = "meta-pill";
      pill.textContent = text;
      meta.appendChild(pill);
    });
    item.appendChild(meta);
  }

  if (recipe.blurb) {
    const blurb = document.createElement("p");
    blurb.className = "recipe-list-blurb";
    blurb.textContent = recipe.blurb;
    item.appendChild(blurb);
  }

  const actions = document.createElement("div");
  actions.className = "recipe-list-actions";
  const viewBtn = document.createElement("button");
  viewBtn.type = "button";
  viewBtn.className = "btn secondary";
  viewBtn.textContent = "View recipe";
  viewBtn.addEventListener("click", onView);
  actions.appendChild(viewBtn);
  item.appendChild(actions);

  return item;
}

function renderHistoryList() {
  const profile = getActiveProfile();
  const items = (profile && profile.history) || [];
  historyList.innerHTML = "";
  historyEmpty.hidden = items.length > 0;
  items.forEach((recipe) => {
    historyList.appendChild(buildRecipeListItem(recipe, () => viewRecipeFromList(recipe, historyModal)));
  });
}

function renderFavoritesList() {
  const profile = getActiveProfile();
  const items = (profile && profile.favorites) || [];
  favoritesList.innerHTML = "";
  favoritesEmpty.hidden = items.length > 0;
  items.forEach((recipe) => {
    favoritesList.appendChild(buildRecipeListItem(recipe, () => viewRecipeFromList(recipe, favoritesModal)));
  });
}

function viewRecipeFromList(recipe, modalToClose) {
  currentRecipe = recipe;
  resultArea.hidden = false;
  loadingState.hidden = true;
  renderRecipe(recipe);
  updateFavoriteButtonState();
  modalToClose.hidden = true;
  resultArea.scrollIntoView({ behavior: "smooth", block: "start" });
}

function openHistory() {
  renderHistoryList();
  historyModal.hidden = false;
}

function closeHistory() {
  historyModal.hidden = true;
}

function clearHistory() {
  const profile = getActiveProfile();
  if (!profile) return;
  profile.history = [];
  persistProfiles();
  renderHistoryList();
}

function openFavorites() {
  renderFavoritesList();
  favoritesModal.hidden = false;
}

function closeFavorites() {
  favoritesModal.hidden = true;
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
  editingProfileId = activeProfileId;
  renderProfileTabs();
  loadEditorFromProfile(editingProfileId);
  settingsModal.hidden = false;
  apiKeyInput.focus();
}

function closeSettings() {
  settingsModal.hidden = true;
}

function renderProfileTabs() {
  profileTabs.innerHTML = "";

  profiles.forEach((profile) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "profile-tab" + (profile.id === editingProfileId ? " selected" : "");
    tab.setAttribute("role", "tab");

    if (profile.id === activeProfileId) {
      const dot = document.createElement("span");
      dot.className = "tab-dot";
      dot.title = "Active profile";
      tab.appendChild(dot);
    }

    const label = document.createElement("span");
    label.textContent = profile.name || "Untitled";
    tab.appendChild(label);

    tab.addEventListener("click", () => {
      editingProfileId = profile.id;
      renderProfileTabs();
      loadEditorFromProfile(editingProfileId);
    });

    profileTabs.appendChild(tab);
  });

  const addTab = document.createElement("button");
  addTab.type = "button";
  addTab.className = "profile-tab add-tab";
  addTab.textContent = "+ New profile";
  addTab.addEventListener("click", addNewProfile);
  profileTabs.appendChild(addTab);
}

function loadEditorFromProfile(id) {
  const profile = profiles.find((p) => p.id === id);
  profileNameInput.value = profile ? profile.name : "";
  apiKeyInput.value = profile ? profile.apiKey : "";
  deleteProfileBtn.disabled = profiles.length <= 1;
}

function addNewProfile() {
  const profile = {
    id: generateProfileId(),
    name: `Profile ${profiles.length + 1}`,
    apiKey: "",
    pantry: [],
    history: [],
    favorites: [],
  };
  profiles.push(profile);
  persistProfiles();
  editingProfileId = profile.id;
  renderProfileTabs();
  loadEditorFromProfile(editingProfileId);
  profileNameInput.focus();
  profileNameInput.select();
}

function deleteCurrentProfile() {
  if (profiles.length <= 1) return;
  profiles = profiles.filter((p) => p.id !== editingProfileId);
  persistProfiles();

  if (activeProfileId === editingProfileId) {
    setActiveProfile(profiles[0].id);
  }

  editingProfileId = profiles[0].id;
  renderProfileTabs();
  loadEditorFromProfile(editingProfileId);
}

function saveApiKey() {
  const profile = profiles.find((p) => p.id === editingProfileId);
  if (!profile) return;

  profile.name = profileNameInput.value.trim() || profile.name || "Untitled";
  profile.apiKey = apiKeyInput.value.trim();
  persistProfiles();
  setActiveProfile(profile.id);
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
  const cuisine = cuisineSelect.value;
  const activeProfile = getActiveProfile();
  const pantry = (activeProfile && activeProfile.pantry) || [];

  let prompt = `I have these ingredients at home: ${ingredients.join(", ")}.\n`;
  if (pantry.length) {
    prompt += `I also always have these pantry staples on hand: ${pantry.join(", ")}.\n`;
  }
  prompt += "Suggest ONE simple recipe I can cook using mostly what I have. ";
  prompt += "It's fine if a couple of common pantry staples (salt, oil, pepper, etc.) or one or two easy-to-find extra ingredients are needed, but keep it minimal.\n";
  if (diet) prompt += `Dietary preference: ${diet}.\n`;
  if (time) prompt += `Time available: ${time}.\n`;
  if (cuisine) prompt += `Cuisine: ${cuisine}.\n`;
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
    const textBlock = Array.isArray(data.content) && data.content.find((block) => block.type === "text");
    const rawText = textBlock && textBlock.text;
    if (!rawText) throw new Error("The response didn't include any content.");

    const recipe = parseRecipeJson(rawText);
    recipe.id = generateRecipeId();
    recipe.createdAt = Date.now();
    lastRecipeNames.push(recipe.name);
    currentRecipe = recipe;
    addToHistory(recipe);
    renderRecipe(recipe);
    updateFavoriteButtonState();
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

  // Fall back to just the {...} object in case the model added any stray text around it.
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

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

addPantryBtn.addEventListener("click", addPantryFromInput);
pantryInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addPantryFromInput();
  }
});
pantryReadMoreBtn.addEventListener("click", togglePantryExpanded);

cookBtn.addEventListener("click", () => {
  lastRecipeNames = [];
  requestRecipe(false);
});
anotherBtn.addEventListener("click", () => requestRecipe(true));

settingsBtn.addEventListener("click", openSettings);
closeSettingsBtn.addEventListener("click", closeSettings);
saveKeyBtn.addEventListener("click", saveApiKey);
deleteProfileBtn.addEventListener("click", deleteCurrentProfile);
settingsModal.addEventListener("click", (e) => {
  if (e.target === settingsModal) closeSettings();
});

favoriteBtn.addEventListener("click", toggleCurrentFavorite);

historyBtn.addEventListener("click", openHistory);
closeHistoryBtn.addEventListener("click", closeHistory);
clearHistoryBtn.addEventListener("click", clearHistory);
historyModal.addEventListener("click", (e) => {
  if (e.target === historyModal) closeHistory();
});

favoritesBtn.addEventListener("click", openFavorites);
closeFavoritesBtn.addEventListener("click", closeFavorites);
favoritesModal.addEventListener("click", (e) => {
  if (e.target === favoritesModal) closeFavorites();
});

init();
