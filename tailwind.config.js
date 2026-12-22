/** Theme colours are CSS variables in app/globals.css. Use these names in components, not hex values. */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["selector", '[data-theme="dark"]'],
  content: [
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Surfaces, from furthest back to closest.
        canvas: token("canvas"), // the page
        sunken: token("sunken"), // inputs, code, wells inside a panel
        panel: token("panel"), // cards
        raised: token("raised"), // chips and hover states on a panel
        tint: { DEFAULT: token("tint"), strong: token("tint-strong") }, // accent-tinted areas and selected rows
        // Lines.
        line: { DEFAULT: token("line"), strong: token("line-strong"), accent: token("line-accent") },
        // Text, from strongest to quietest. All four are readable (4.5:1 or better) on every surface above.
        ink: token("ink"),
        body: token("body"),
        subtle: token("subtle"),
        faint: token("faint"),
        // Brand accent: `accent` for fills and icons, `accent-ink` for text on it, `accent-soft` for links and labels.
        accent: { DEFAULT: token("accent"), hover: token("accent-hover"), ink: token("accent-ink"), soft: token("accent-soft") },
        // Status colours: text, tinted background and border.
        success: { DEFAULT: token("success"), bg: token("success-bg"), line: token("success-line") },
        warn: { DEFAULT: token("warn"), bg: token("warn-bg"), line: token("warn-line") },
        danger: { DEFAULT: token("danger"), bg: token("danger-bg"), line: token("danger-line"), solid: token("danger-solid") },
        info: { DEFAULT: token("info"), bg: token("info-bg"), line: token("info-line") },
      },
      borderColor: { DEFAULT: token("line") },
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "Fira Code", "Courier New", "monospace"],
      },
    },
  },
  plugins: [
    // Layout preferences mirrored onto <html> by the inline script in app/layout.tsx (see lib/ui-prefs.ts).
    function ({ addVariant }) {
      addVariant("sidebar-collapsed", 'html[data-sidebar="collapsed"] &');
      addVariant("library-collapsed", 'html[data-dsa-library="collapsed"] &');
    },
  ],
};
