import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#160B3A",
        purple: { DEFAULT: "#5420B5", deep: "#3A1680" },
        indigo: "#29206E",
        gold: "#FFC928",
        teamblue: "#1476F2",
        teamred: "#E74757",
        surface: "#F7F4FF",
        ink: "#20183A",
        muted: "#6B6285",
      },
      fontFamily: {
        sans: ["Cairo", "Tajawal", "Segoe UI", "Tahoma", "sans-serif"],
      },
      borderRadius: { xl2: "1.25rem", xl3: "1.75rem" },
      boxShadow: {
        card: "0 18px 50px -18px rgba(0,0,0,.55)",
        gold: "0 10px 30px -10px rgba(255,201,40,.6)",
      },
      keyframes: {
        pop: { "0%": { transform: "scale(.94)", opacity: "0" }, "100%": { transform: "scale(1)", opacity: "1" } },
        pulseSoft: { "0%,100%": { opacity: "1" }, "50%": { opacity: ".55" } },
        float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-6px)" } },
      },
      animation: {
        pop: "pop .22s ease-out",
        pulseSoft: "pulseSoft 1.2s ease-in-out infinite",
        float: "float 3s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
