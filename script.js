// index.html only. Requires shared.js to be loaded first.

// ---- State ----
let ingredients = [];
let currentRecipe = null;
let recipeCatalog = null; // loaded from recipes.json on first use
let currentMatches = []; // ranked results of the last search
let matchIndex = 0; // which of currentMatches is showing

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
const recipeCuisine = document.getElementById("recipeCuisine");
const recipeServings = document.getElementById("recipeServings");
const recipeBlurb = document.getElementById("recipeBlurb");
const haveList = document.getElementById("haveList");
const needBlock = document.getElementById("needBlock");
const needList = document.getElementById("needList");
const basicsNote = document.getElementById("basicsNote");
const stepsBlock = document.getElementById("stepsBlock");
const stepsList = document.getElementById("stepsList");
const sourceBlock = document.getElementById("sourceBlock");
const sourceLink = document.getElementById("sourceLink");
const anotherBtn = document.getElementById("anotherBtn");
const favoriteBtn = document.getElementById("favoriteBtn");

const settingsBtn = document.getElementById("settingsBtn");
const settingsModal = document.getElementById("settingsModal");
const profileTabs = document.getElementById("profileTabs");
const profileNameInput = document.getElementById("profileNameInput");
const deleteProfileBtn = document.getElementById("deleteProfileBtn");
const saveProfileBtn = document.getElementById("saveProfileBtn");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");

const INGREDIENTS_STORAGE = "cookTonight_lastIngredients";

let editingProfileId = null; // profile currently shown in the settings editor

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

  const pending = consumePendingViewRecipe();
  if (pending) {
    currentRecipe = pending;
    resultArea.hidden = false;
    loadingState.hidden = true;
    renderRecipe(pending);
    updateFavoriteButtonState();
    resultArea.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (location.hash === "#settings") {
    openSettings();
    history.replaceState(null, "", location.pathname + location.search);
  }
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

// ---- Favorite button on the recipe card ----
function toggleCurrentFavorite() {
  if (!currentRecipe) return;
  toggleFavoriteForRecipe(currentRecipe);
  updateFavoriteButtonState();
}

function updateFavoriteButtonState() {
  const favorited = currentRecipe ? isRecipeFavorited(currentRecipe.id) : false;
  favoriteBtn.textContent = favorited ? "♥" : "♡";
  favoriteBtn.classList.toggle("favorited", favorited);
  favoriteBtn.setAttribute("aria-pressed", String(favorited));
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

// ---- Settings modal ----
function openSettings() {
  editingProfileId = activeProfileId;
  renderProfileTabs();
  loadEditorFromProfile(editingProfileId);
  settingsModal.hidden = false;
  profileNameInput.focus();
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
  deleteProfileBtn.disabled = profiles.length <= 1;
}

function addNewProfile() {
  const profile = {
    id: generateProfileId(),
    name: `Profile ${profiles.length + 1}`,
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
    renderPantryChips();
    updateFavoriteButtonState();
  }

  editingProfileId = profiles[0].id;
  renderProfileTabs();
  loadEditorFromProfile(editingProfileId);
}

function saveProfile() {
  const profile = profiles.find((p) => p.id === editingProfileId);
  if (!profile) return;

  profile.name = profileNameInput.value.trim() || profile.name || "Untitled";
  persistProfiles();
  setActiveProfile(profile.id);
  renderPantryChips();
  updateFavoriteButtonState();
  closeSettings();
}

// ---- Finding a recipe in recipes.json ----
async function loadRecipeCatalog() {
  if (recipeCatalog) return recipeCatalog;
  let response;
  try {
    response = await fetch("recipes.json", { cache: "no-cache" });
  } catch (e) {
    // Browsers block reading recipes.json when index.html is opened by double-clicking it.
    throw new Error(
      "Couldn't load the recipe list. Open the app through the local server (http://localhost:8000) instead of double-clicking index.html."
    );
  }
  if (!response.ok) throw new Error(`Couldn't load the recipe list (error ${response.status}).`);
  try {
    recipeCatalog = await response.json();
  } catch (e) {
    throw new Error("recipes.json has a typo in it, so the recipe list couldn't be read.");
  }
  if (!Array.isArray(recipeCatalog)) {
    recipeCatalog = null;
    throw new Error("recipes.json should be a list of recipes wrapped in [ ].");
  }
  return recipeCatalog;
}

async function findRecipe() {
  resultArea.hidden = false;
  loadingState.hidden = false;
  errorState.hidden = true;
  recipeCard.hidden = true;
  resultArea.scrollIntoView({ behavior: "smooth", block: "start" });

  try {
    const catalog = await loadRecipeCatalog();
    if (!catalog.length) {
      showError("The recipe list is empty. Add some recipes to recipes.json first.");
      return;
    }

    const activeProfile = getActiveProfile();
    currentMatches = findMatchingRecipes(catalog, {
      ingredients,
      pantry: (activeProfile && activeProfile.pantry) || [],
      diet: dietSelect.value,
      maxMinutes: Number(timeSelect.value) || 0,
      cuisine: cuisineSelect.value,
    });
    matchIndex = 0;

    if (!currentMatches.length) {
      showError("No recipes use those ingredients with these filters. Try adding ingredients or loosening a filter.");
      return;
    }
    showMatch(currentMatches[0]);
  } catch (err) {
    showError(err.message || "Something went wrong. Please try again.");
  } finally {
    loadingState.hidden = true;
  }
}

function showNextMatch() {
  matchIndex++;
  if (matchIndex >= currentMatches.length) {
    showError("That's every match. Try adding ingredients or loosening a filter.");
    return;
  }
  showMatch(currentMatches[matchIndex]);
  resultArea.scrollIntoView({ behavior: "smooth", block: "start" });
}

// Converts a recipes.json entry into the recipe shape that history/favorites store.
function showMatch({ recipe, have, need }) {
  const credit = [recipe.chef && `By ${recipe.chef}`, recipe.blog].filter(Boolean).join(" · ");
  currentRecipe = {
    id: recipe.id,
    name: recipe.title,
    blurb: credit,
    chef: recipe.chef || "",
    blog: recipe.blog || "",
    url: recipe.url || "",
    time: typeof recipe.totalTimeMinutes === "number" ? `${recipe.totalTimeMinutes} minutes` : "",
    cuisine: recipe.cuisine || "",
    haveIngredients: have,
    needIngredients: need,
    createdAt: Date.now(),
  };
  addToHistory(currentRecipe);
  renderRecipe(currentRecipe);
  updateFavoriteButtonState();
}

function renderRecipe(recipe) {
  recipeName.textContent = recipe.name || "Tonight's recipe";
  [
    [recipeTime, recipe.time],
    [recipeCuisine, recipe.cuisine],
    [recipeServings, recipe.servings],
  ].forEach(([pill, text]) => {
    pill.textContent = text || "";
    pill.hidden = !text;
  });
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

  // Recipes from recipes.json link out to the original post; older AI-made
  // recipes saved in history/favorites still carry their own steps.
  const steps = recipe.steps || [];
  stepsList.innerHTML = "";
  steps.forEach((step) => {
    const li = document.createElement("li");
    li.textContent = step;
    stepsList.appendChild(li);
  });
  const hasLink = /^https?:\/\//i.test(recipe.url || "");
  stepsBlock.hidden = steps.length === 0;
  sourceBlock.hidden = steps.length > 0 || !hasLink;
  basicsNote.hidden = steps.length > 0;
  if (hasLink) {
    sourceLink.href = recipe.url;
    sourceLink.textContent = `Get the full recipe on ${recipe.blog || "the original site"} →`;
  } else {
    sourceLink.removeAttribute("href");
  }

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

cookBtn.addEventListener("click", findRecipe);
anotherBtn.addEventListener("click", showNextMatch);

settingsBtn.addEventListener("click", openSettings);
closeSettingsBtn.addEventListener("click", closeSettings);
saveProfileBtn.addEventListener("click", saveProfile);
deleteProfileBtn.addEventListener("click", deleteCurrentProfile);
settingsModal.addEventListener("click", (e) => {
  if (e.target === settingsModal) closeSettings();
});

favoriteBtn.addEventListener("click", toggleCurrentFavorite);

init();
