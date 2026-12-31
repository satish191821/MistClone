type Theme = "light" | "dark";

const themeKey = "mistclone-theme";

export const themeBootstrap = `try {
  const theme = localStorage.getItem("${themeKey}");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
} catch {}`;

export function nextTheme(current: string | undefined, prefersDark: boolean): Theme {
  const dark = current === "dark" || (current !== "light" && prefersDark);
  return dark ? "light" : "dark";
}

export function toggleTheme() {
  const root = document.documentElement;
  const theme = nextTheme(root.dataset.theme, window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.dataset.theme = theme;
  try {
    localStorage.setItem(themeKey, theme);
  } catch {
    // The theme can still change for the current page when storage is unavailable.
  }
}
