import type { Config } from "tailwindcss";
export default {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ['"Noto Sans Bengali"', '"Nirmala UI"', "system-ui", "Segoe UI", "sans-serif"] },
      colors: { brand: { DEFAULT: "#0f766e", dark: "#115e59", light: "#ccfbf1" } },
    },
  },
  plugins: [],
} satisfies Config;
