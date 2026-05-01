import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        brand: {
          50: "#fff0f5",
          100: "#ffd6e0",
          200: "#ffadc2",
          300: "#ff85a3",
          400: "#ff5c85",
          500: "#ff1a66",
          600: "#cc1552",
          700: "#99103d",
          800: "#660a29",
          900: "#330514",
        },
        accent: {
          400: "#fb923c",
          500: "#f97316",
        },
        primary: { DEFAULT: "#ff1a66", foreground: "#ffffff" },
        secondary: { DEFAULT: "rgba(255, 255, 255, 0.05)", foreground: "#ffffff" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        muted: { DEFAULT: "rgba(255, 255, 255, 0.1)", foreground: "rgba(255, 255, 255, 0.6)" },
        popover: { DEFAULT: "#0d0008", foreground: "#ffffff" },
        card: { DEFAULT: "rgba(255, 255, 255, 0.03)", foreground: "#ffffff" },
      },
      fontFamily: {
        display: ["Playfair Display", "serif"],
        body: ["DM Sans", "sans-serif"],
      },
      backgroundImage: {
        "gradient-brand": "linear-gradient(to right, #ff1a66, #f97316)",
        "gradient-dark": "linear-gradient(to bottom, #2d0014, #0d0008)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        xl: "1.5rem",
        "2xl": "2rem",
      },
      keyframes: {
        "pulse-heart": {
          "0%, 100%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.05)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
        "slide-up": {
          from: { transform: "translateY(20px)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      },
      animation: {
        "pulse-heart": "pulse-heart 2s ease-in-out infinite",
        float: "float 3s ease-in-out infinite",
        "slide-up": "slide-up 0.5s ease-out forwards",
        "fade-in": "fade-in 0.5s ease-out forwards",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
