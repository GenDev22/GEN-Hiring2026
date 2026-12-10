import type { Config } from "tailwindcss";
import forms from "@tailwindcss/forms";

const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F7F4ED",
        ink: "#292B29",
        plum: { DEFAULT: "#6E4D7D", dark: "#593B68", light: "#EFE8F2" },
        forest: { DEFAULT: "#296653", light: "#E6F1EC" },
        teal: { DEFAULT: "#337D73", light: "#E8F2F0" },
        amber: { DEFAULT: "#AD6E29", light: "#FAF0E3" },
        line: "#EAE6DE",
        muted: "#777A75",
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"] },
      boxShadow: {
        card: "0 1px 2px rgba(41, 43, 41, .03), 0 5px 18px rgba(41, 43, 41, .035)",
        soft: "0 8px 28px rgba(41, 43, 41, .08)",
      },
      borderRadius: { "2xl": "1.125rem" },
    },
  },
  plugins: [forms],
};

export default config;
