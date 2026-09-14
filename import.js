// import.html only. Requires shared.js to be loaded first.

const importModeLinkBtn = document.getElementById("importModeLinkBtn");
const importModeTextBtn = document.getElementById("importModeTextBtn");
const importLinkField = document.getElementById("importLinkField");
const importTextField = document.getElementById("importTextField");
const importNameInput = document.getElementById("importNameInput");
const importUrlInput = document.getElementById("importUrlInput");
const importTextInput = document.getElementById("importTextInput");
const addImportBtn = document.getElementById("addImportBtn");
const importList = document.getElementById("importList");
const importEmpty = document.getElementById("importEmpty");
const activeProfileHint = document.getElementById("activeProfileHint");

let importMode = "link"; // "link" | "text"

function setImportMode(mode) {
  importMode = mode;
  importModeLinkBtn.classList.toggle("selected", mode === "link");
  importModeTextBtn.classList.toggle("selected", mode === "text");
  importLinkField.hidden = mode !== "link";
  importTextField.hidden = mode !== "text";
}

function guessNameFromUrl(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch (e) {
    return "Imported recipe";
  }
}

function addImportedRecipe() {
  const name = importNameInput.value.trim();
  const url = importUrlInput.value.trim();
  const text = importTextInput.value.trim();

  if (importMode === "link" && !url) return;
  if (importMode === "text" && !text) return;

  const profile = getActiveProfile();
  if (!profile) return;

  const recipe = {
    id: generateImportId(),
    name: name || (importMode === "link" ? guessNameFromUrl(url) : "Untitled recipe"),
  };
  if (importMode === "link") {
    recipe.url = url;
  } else {
    recipe.text = text;
  }

  profile.imported.unshift(recipe);
  persistProfiles();

  importNameInput.value = "";
  importUrlInput.value = "";
  importTextInput.value = "";
  renderImportList();
  importNameInput.focus();
}

function removeImportedRecipe(id) {
  const profile = getActiveProfile();
  if (!profile) return;
  profile.imported = profile.imported.filter((r) => r.id !== id);
  persistProfiles();
  renderImportList();
}

function buildImportListItem(recipe) {
  const item = document.createElement("div");
  item.className = "recipe-list-item";

  const name = document.createElement("h3");
  name.textContent = recipe.name || "Untitled recipe";
  item.appendChild(name);

  if (recipe.url) {
    const link = document.createElement("a");
    link.href = recipe.url;
    link.textContent = recipe.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "recipe-list-link";
    item.appendChild(link);
  }

  if (recipe.text) {
    const text = document.createElement("p");
    text.className = "recipe-list-blurb";
    text.textContent = recipe.text;
    item.appendChild(text);
  }

  const actions = document.createElement("div");
  actions.className = "recipe-list-actions";
  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "text-btn danger";
  removeBtn.textContent = "Remove";
  removeBtn.addEventListener("click", () => removeImportedRecipe(recipe.id));
  actions.appendChild(removeBtn);
  item.appendChild(actions);

  return item;
}

function renderImportList() {
  const profile = getActiveProfile();
  const items = (profile && profile.imported) || [];
  importList.innerHTML = "";
  importEmpty.hidden = items.length > 0;
  items.forEach((recipe) => {
    importList.appendChild(buildImportListItem(recipe));
  });
}

importModeLinkBtn.addEventListener("click", () => setImportMode("link"));
importModeTextBtn.addEventListener("click", () => setImportMode("text"));
addImportBtn.addEventListener("click", addImportedRecipe);

loadProfiles();
renderActiveProfileHint(activeProfileHint);
setImportMode(importMode);
renderImportList();
