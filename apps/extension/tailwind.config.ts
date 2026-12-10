import type { Config } from "tailwindcss";

// Theme colours are CSS variables holding full oklch() values; color-mix keeps
// Tailwind's opacity modifiers (bg-muted/50) working on them.
const token = (name: string) =>
  `color-mix(in oklch, var(${name}) calc(<alpha-value> * 100%), transparent)`;

// Rounded like the logo; flat (outlines instead of shadows), like the logo's drawing.
const radius = {
  none: "0px",
  sm: "8px",
  DEFAULT: "10px",
  md: "12px",
  lg: "var(--radius-control)",
  xl: "var(--radius-card)",
  "2xl": "24px",
  "3xl": "28px",
  full: "var(--radius-pill)",
};
const flat = Object.fromEntries(
  ["DEFAULT", "sm", "md", "lg", "xl", "2xl", "inner", "none"].map((k) => [k, "none"]),
);

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    borderRadius: radius,
    boxShadow: flat,
    extend: {
      fontFamily: {
        sans: ["var(--font-body)"],
        display: ["var(--font-display)"],
      },
      borderWidth: {
        bar: "var(--rule-bar)",
        box: "var(--rule-box)",
      },
      colors: {
        border: token("--border"),
        input: token("--input"),
        ring: token("--ring"),
        background: token("--background"),
        foreground: token("--foreground"),
        primary: { DEFAULT: token("--primary"), foreground: token("--primary-foreground") },
        secondary: { DEFAULT: token("--secondary"), foreground: token("--secondary-foreground") },
        destructive: { DEFAULT: token("--destructive"), foreground: token("--destructive-foreground") },
        success: { DEFAULT: token("--success"), foreground: token("--success-foreground") },
        muted: { DEFAULT: token("--muted"), foreground: token("--muted-foreground") },
        accent: { DEFAULT: token("--accent"), foreground: token("--accent-foreground") },
        popover: { DEFAULT: token("--popover"), foreground: token("--popover-foreground") },
        card: { DEFAULT: token("--card"), foreground: token("--card-foreground") },
        // One meaning each: sage = standard session, forest = Deep Focus / lock, grey-sage = paused.
        standard: { DEFAULT: token("--color-sage"), foreground: token("--color-ink") },
        deep: { DEFAULT: token("--color-accent-2-deep"), foreground: token("--color-accent-ink") },
        paused: { DEFAULT: token("--color-accent-3"), foreground: token("--color-ink") },
        rule: token("--color-rule"),
        well: token("--color-paper-3"),
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
