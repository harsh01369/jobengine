// Runs before hydration so the correct theme applies on first paint — no
// flash of dark-then-light (or vice versa) when a saved preference exists.
const THEME_SCRIPT = `
(function () {
  try {
    var saved = localStorage.getItem("jobengine-theme");
    if (saved === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    } else if (saved === "system") {
      var mql = window.matchMedia("(prefers-color-scheme: light)");
      if (mql.matches) document.documentElement.setAttribute("data-theme", "light");
    }
    // Anything else (no saved value, or "dark") leaves the default: dark.
  } catch (e) {}
})();
`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
}
