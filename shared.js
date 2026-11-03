// Shared across index.html, history.html, and favorites.html.
// Must be loaded (via <script src="shared.js">) before any page-specific script.

// ---- Storage keys ----
const LEGACY_API_KEY_STORAGE = "cookTonight_apiKey"; // old Anthropic key; erased on load
const PROFILES_STORAGE = "cookTonight_profiles";
const ACTIVE_PROFILE_STORAGE = "cookTonight_activeProfileId";
const VIEW_RECIPE_STORAGE = "cookTonight_viewRecipe";
const MAX_HISTORY = 30;

// ---- Profiles state ----
let profiles = [];
let activeProfileId = null; // profile whose data is currently in use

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
    profiles = [{ id: generateProfileId(), name: "Camryn", pantry: [], history: [], favorites: [] }];
    persistProfiles();
  }

  // Recipes no longer come from Claude, so erase any Anthropic API keys saved by older versions.
  localStorage.removeItem(LEGACY_API_KEY_STORAGE);
  let erasedKey = false;

  // Backfill fields for profiles saved before pantry/history/favorites existed.
  // (Older profiles may also hold an `imported` list from the removed Import page; it's left untouched.)
  profiles.forEach((p) => {
    if (!Array.isArray(p.pantry)) p.pantry = [];
    if (!Array.isArray(p.history)) p.history = [];
    if (!Array.isArray(p.favorites)) p.favorites = [];
    if ("apiKey" in p) {
      delete p.apiKey;
      erasedKey = true;
    }
  });
  if (erasedKey) persistProfiles();

  activeProfileId = localStorage.getItem(ACTIVE_PROFILE_STORAGE);
  if (!activeProfileId || !profiles.some((p) => p.id === activeProfileId)) {
    activeProfileId = profiles[0].id;
    localStorage.setItem(ACTIVE_PROFILE_STORAGE, activeProfileId);
  }
}

function persistProfiles() {
  localStorage.setItem(PROFILES_STORAGE, JSON.stringify(profiles));
}

function getActiveProfile() {
  return profiles.find((p) => p.id === activeProfileId);
}

function setActiveProfile(id) {
  activeProfileId = id;
  localStorage.setItem(ACTIVE_PROFILE_STORAGE, activeProfileId);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---- History ----
function addToHistory(recipe) {
  const profile = getActiveProfile();
  if (!profile) return;
  profile.history.unshift(recipe);
  if (profile.history.length > MAX_HISTORY) {
    profile.history.length = MAX_HISTORY;
  }
  persistProfiles();
}

// ---- Favorites ----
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

// ---- Shared recipe list item (used by history.html and favorites.html) ----
function buildRecipeListItem(recipe, { onView, onFavoriteToggle }) {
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
    if (onFavoriteToggle) onFavoriteToggle();
  });
  top.appendChild(heart);
  item.appendChild(top);

  if (recipe.time || recipe.cuisine || recipe.servings) {
    const meta = document.createElement("div");
    meta.className = "recipe-meta";
    [recipe.time, recipe.cuisine, recipe.servings].forEach((text) => {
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

// ---- Handing a recipe off to index.html for full viewing ----
function viewRecipe(recipe) {
  try {
    localStorage.setItem(VIEW_RECIPE_STORAGE, JSON.stringify(recipe));
  } catch (e) {
    // ignore storage errors; index.html will just have nothing queued to view
  }
  window.location.href = "index.html";
}

function consumePendingViewRecipe() {
  let stored;
  try {
    stored = localStorage.getItem(VIEW_RECIPE_STORAGE);
  } catch (e) {
    stored = null;
  }
  if (!stored) return null;
  try {
    localStorage.removeItem(VIEW_RECIPE_STORAGE);
  } catch (e) {
    // ignore
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return null;
  }
}

// ---- Small "showing data for: <profile>" hint used on history/favorites pages ----
function renderActiveProfileHint(el) {
  if (!el) return;
  const profile = getActiveProfile();
  el.textContent = profile ? `Showing data for profile: ${profile.name}` : "";
}
