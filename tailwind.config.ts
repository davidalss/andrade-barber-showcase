import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#050507",
        charcoal: "#0E0E12",
        graphite: "#18181F",
        ash: "#272732",
        silver: "#A1A1AA",
        chalk: "#FAFAFA",
      },
      fontFamily: {
        display: ["var(--font-anton)", "Impact", "sans-serif"],
        graffiti: ["var(--font-marker)", "cursive"],
        sans: ["var(--font-space)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      backgroundImage: {
        "manga-halftone":
          "radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px)",
        "manga-halftone-dark":
          "radial-gradient(rgba(0, 0, 0, 0.35) 1.5px, transparent 1.5px)",
      },
      backgroundSize: {
        halftone: "14px 14px",
      },
    },
  },
  plugins: [],
};

export default config;
