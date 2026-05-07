/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: "#0d1117",
        panel:   "#161b22",
        border:  "#21262d",
        muted:   "#8b949e",
        accent:  "#f59e0b",
        bull:    "#10b981",
        bear:    "#ef4444",
        signal:  "#6366f1",
      },
      fontFamily: {
        display: ["Inter", "system-ui", "sans-serif"],
        mono:    ["'JetBrains Mono'", "'Fira Code'", "monospace"],
      },
    },
  },
  plugins: [],
};
