import type { Config } from "tailwindcss";
import forms from "@tailwindcss/forms";

const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--canvas)",
        surface: "var(--surface)",
        ink: "var(--ink)",
        plum: { DEFAULT: "rgb(var(--plum-rgb) / <alpha-value>)", dark: "var(--plum-dark)", light: "var(--plum-light)" },
        forest: { DEFAULT: "var(--forest)", light: "var(--forest-light)" },
        teal: { DEFAULT: "var(--teal)", light: "var(--teal-light)" },
        amber: { DEFAULT: "var(--amber)", light: "var(--amber-light)" },
        danger: { DEFAULT: "var(--danger)", light: "var(--danger-light)" },
        neutral: { DEFAULT: "var(--neutral)", light: "var(--neutral-light)" },
        line: "var(--line)",
        muted: "var(--muted)",
        "button-primary": "var(--button-primary-text)",
        middy: "var(--palette-middy)",
        composer: "var(--palette-composer)",
        mulberry: "var(--palette-mulberry)",
        "stone-violet": "var(--palette-stone)",
        jaguar: "var(--palette-jaguar)",
        "river-styx": "var(--palette-river)",
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"] },
      boxShadow: {
        card: "var(--shadow-card)",
        soft: "var(--shadow-soft)",
      },
      borderRadius: { "2xl": "1.125rem" },
    },
  },
  plugins: [forms],
};

export default config;
