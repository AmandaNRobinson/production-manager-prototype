// Light and dark mode. The colors are in app/globals.css.
//
// <html> has two attributes: data-theme-choice is what the person picked, and
// data-theme is what that means right now, "light" or "dark".

const KEY = "production-manager:theme";

export type Theme = "light" | "dark" | "system";

export const THEMES: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match my device" },
];

// Runs in <head> before anything is drawn, so a dark page never flashes white.
// It also follows the device if its setting changes while the app is open.
export const THEME_SCRIPT = `(function () {
  var root = document.documentElement;
  var device = matchMedia("(prefers-color-scheme: dark)");
  var saved;
  try {
    saved = localStorage.getItem("${KEY}");
  } catch (e) {}
  root.dataset.themeChoice = saved === "light" || saved === "dark" ? saved : "system";
  function apply() {
    var choice = root.dataset.themeChoice;
    root.dataset.theme = choice === "system" ? (device.matches ? "dark" : "light") : choice;
  }
  apply();
  device.addEventListener("change", apply);
})();`;

// Only for the browser, like everything inside AuthGate.
export function readTheme() {
  return document.documentElement.dataset.themeChoice ?? "system";
}

export function chooseTheme(choice: Theme) {
  const root = document.documentElement;
  const deviceIsDark = matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.themeChoice = choice;
  root.dataset.theme = choice === "system" ? (deviceIsDark ? "dark" : "light") : choice;
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    // Storage is blocked or full. The choice still works until the page reloads.
  }
}
