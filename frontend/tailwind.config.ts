import type { Config } from "tailwindcss";

/**
 * TailwindCSS config — SMBC Digital Banking.
 *
 * Filosofi: token desain (warna, radius, shadow, dst.) TETAP didefinisikan sekali
 * di :root globals.css sebagai CSS variable. Config ini hanya MEREFERENSI-nya via
 * var(--…). Konsekuensi: satu sumber kebenaran; utility Tailwind & komponen shadcn
 * otomatis ikut brand SMBC (hijau #12a150) tanpa duplikasi nilai.
 *
 * shadcn semantic names (background/foreground/primary/card/...) dipetakan ke var
 * SMBC, sisanya (primary-hover, primary-soft, faint, amber, coral, ...) diekspos
 * apa adanya supaya siap dipakai utility di fase UI/UX.
 */
const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // — shadcn semantic layer (dipakai komponen ui/*) —
        border: "var(--border)",
        input: "var(--border-input)",
        ring: "var(--primary)",
        background: "var(--bg)",
        foreground: "var(--ink)",
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "#ffffff",
        },
        secondary: {
          DEFAULT: "var(--surface-soft)",
          foreground: "var(--ink)",
        },
        destructive: {
          DEFAULT: "var(--danger)",
          foreground: "#ffffff",
        },
        muted: {
          DEFAULT: "var(--surface-soft)",
          foreground: "var(--muted-2)",
        },
        accent: {
          DEFAULT: "var(--primary-soft)",
          foreground: "var(--primary-dark)",
        },
        popover: {
          DEFAULT: "var(--surface)",
          foreground: "var(--ink)",
        },
        card: {
          DEFAULT: "var(--surface)",
          foreground: "var(--ink)",
        },

        // — token SMBC mentah (dipakai utility ad-hoc & fase UI/UX) —
        ink: "var(--ink)",
        surface: {
          DEFAULT: "var(--surface)",
          soft: "var(--surface-soft)",
          softer: "var(--surface-softer)",
        },
        "primary-hover": "var(--primary-hover)",
        "primary-dark": "var(--primary-dark)",
        "primary-soft": "var(--primary-soft)",
        "primary-soft-border": "var(--primary-soft-border)",
        muted2: "var(--muted-2)", // "muted" sudah dipakai shadcn di atas
        faint: "var(--faint)",
        line: "var(--line)",
        danger: {
          DEFAULT: "var(--danger)",
          soft: "var(--danger-soft)",
        },
        amber: "var(--amber)",
        coral: "var(--coral)",
        dark: "var(--dark)",
      },
      borderRadius: {
        xl: "var(--radius-xl)",
        lg: "var(--radius-lg)",
        DEFAULT: "var(--radius)",
        sm: "var(--radius-sm)",
      },
      boxShadow: {
        card: "var(--shadow-card)",
        btn: "var(--shadow-btn)",
      },
      fontFamily: {
        sans: [
          "Hanken Grotesk",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        symbols: ["Material Symbols Rounded"],
      },
      backgroundImage: {
        hero: "var(--hero)",
        "hero-radial": "var(--hero-radial)",
      },
      keyframes: {
        fadeUp: {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "none" },
        },
        pop: {
          "0%": { transform: "scale(.7)", opacity: "0" },
          "60%": { transform: "scale(1.08)" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        spin: { to: { transform: "rotate(360deg)" } },
        bellPulse: {
          "0%": {
            boxShadow:
              "0 0 0 0 rgba(232,101,79,.55), 0 2px 6px -1px rgba(232,101,79,.55)",
          },
          "70%": {
            boxShadow:
              "0 0 0 8px rgba(232,101,79,0), 0 2px 6px -1px rgba(232,101,79,.55)",
          },
          "100%": {
            boxShadow:
              "0 0 0 0 rgba(232,101,79,0), 0 2px 6px -1px rgba(232,101,79,.55)",
          },
        },
      },
      animation: {
        "fade-up": "fadeUp .4s ease both",
        pop: "pop .35s ease both",
        shimmer: "shimmer 1.3s infinite",
        spin: "spin .7s linear infinite",
        "bell-pulse": "bellPulse 2s ease-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
