const FAVORITES_STORAGE_KEY = "velyxora_favorites_v1";

const key = (user?:string) => user ? `${FAVORITES_STORAGE_KEY}:${user}` : FAVORITES_STORAGE_KEY;
const readFavorites = (user?:string): string[] => {
  try {
    const stored = localStorage.getItem(key(user));
    if (!stored) return [];

    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) &&
      parsed.every((value) => typeof value === "string")
      ? parsed
      : [];
  } catch {
    return [];
  }
};

const writeFavorites = (favorites: string[],user?:string): void => {
  try {
    localStorage.setItem(key(user), JSON.stringify(favorites));
  } catch {
    // Storage may be unavailable in private browsing or restricted environments.
  }
};

export const favoritesService = {
  getFavorites(user?:string): string[] {
    return readFavorites(user);
  },

  isFavorite(toolId: string,user?:string): boolean {
    return readFavorites(user).includes(toolId);
  },

  toggleFavorite(toolId: string,user?:string): string[] {
    const favorites = readFavorites(user);
    const nextFavorites = favorites.includes(toolId)
      ? favorites.filter((id) => id !== toolId)
      : [...favorites, toolId];

    writeFavorites(nextFavorites,user);
    return nextFavorites;
  },
};
