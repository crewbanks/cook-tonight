// favorites.html only. Requires shared.js to be loaded first.

const favoritesList = document.getElementById("favoritesList");
const favoritesEmpty = document.getElementById("favoritesEmpty");
const activeProfileHint = document.getElementById("activeProfileHint");

function renderFavoritesList() {
  const profile = getActiveProfile();
  const items = (profile && profile.favorites) || [];
  favoritesList.innerHTML = "";
  favoritesEmpty.hidden = items.length > 0;
  items.forEach((recipe) => {
    favoritesList.appendChild(
      buildRecipeListItem(recipe, {
        onView: () => viewRecipe(recipe),
        onFavoriteToggle: renderFavoritesList,
      })
    );
  });
}

loadProfiles();
renderActiveProfileHint(activeProfileHint);
renderFavoritesList();
