import type { Config } from "tailwindcss";

// Theme colours are CSS variables holding full oklch() values; color-mix keeps
// Tailwind's opacity modifiers (bg-muted/50) working on them.
const token = (name: string) =>
  `color-mix(in oklch, var(${name}) calc(<alpha-value> * 100%), transparent)`;

// Werkstatt is square and flat: every radius and shadow utility resolves to none.
const square = Object.fromEntries(
  ["none", "DEFAULT", "sm", "md", "lg", "xl", "2xl", "3xl", "full"].map((k) => [k, "0px"]),
);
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
    borderRadius: square,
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
        // Werkstatt primaries, one meaning each: standard session, Deep Focus / lock, paused.
        standard: { DEFAULT: token("--color-accent"), foreground: token("--color-accent-ink") },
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
