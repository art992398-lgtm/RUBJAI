import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        blush: {
          50: "#f2f8f5",
          100: "#dff0e7",
          200: "#c3e3d2",
          300: "#98cfb5",
          400: "#65ae8b",
          500: "#368264",
          600: "#23684e",
          700: "#133d45",
        },
        cream: "#f6f8f7",
        plum: {
          800: "#18372f",
          900: "#102820",
          950: "#0b1e18",
        },
      },
      fontFamily: {
        sans: ["var(--font-noto-thai)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 12px 35px rgba(19, 61, 45, 0.10)",
      },
    },
  },
  plugins: [],
};

export default config;
