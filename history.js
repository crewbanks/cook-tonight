// history.html only. Requires shared.js to be loaded first.

const historyList = document.getElementById("historyList");
const historyEmpty = document.getElementById("historyEmpty");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const activeProfileHint = document.getElementById("activeProfileHint");

function renderHistoryList() {
  const profile = getActiveProfile();
  const items = (profile && profile.history) || [];
  historyList.innerHTML = "";
  historyEmpty.hidden = items.length > 0;
  items.forEach((recipe) => {
    historyList.appendChild(
      buildRecipeListItem(recipe, {
        onView: () => viewRecipe(recipe),
        onFavoriteToggle: renderHistoryList,
      })
    );
  });
}

function clearHistory() {
  const profile = getActiveProfile();
  if (!profile) return;
  profile.history = [];
  persistProfiles();
  renderHistoryList();
}

clearHistoryBtn.addEventListener("click", clearHistory);

loadProfiles();
renderActiveProfileHint(activeProfileHint);
renderHistoryList();
