import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        card: {
          DEFAULT: "var(--card)",
          foreground: "var(--card-foreground)",
        },
        popover: {
          DEFAULT: "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--secondary-foreground)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          foreground: "var(--accent-foreground)",
        },
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--destructive-foreground)",
        },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
        chart: {
          "1": "var(--chart-1)",
          "2": "var(--chart-2)",
          "3": "var(--chart-3)",
          "4": "var(--chart-4)",
          "5": "var(--chart-5)",
        },
        sidebar: {
          DEFAULT: "var(--sidebar-background)",
          foreground: "var(--sidebar-foreground)",
          primary: "var(--sidebar-primary)",
          "primary-foreground": "var(--sidebar-primary-foreground)",
          accent: "var(--sidebar-accent)",
          "accent-foreground": "var(--sidebar-accent-foreground)",
          border: "var(--sidebar-border)",
          ring: "var(--sidebar-ring)",
        },
        "quadrant-do": "var(--quadrant-do)",
        "quadrant-schedule": "var(--quadrant-schedule)",
        "quadrant-delegate": "var(--quadrant-delegate)",
        "quadrant-eliminate": "var(--quadrant-eliminate)",
        "status-not-started": "var(--status-not-started)",
        "status-in-progress": "var(--status-in-progress)",
        "status-done": "var(--status-done)",
        success: "var(--success)",
        warning: "var(--warning)",
        info: "var(--info)",
        // EXO semantic tokens — substrate (trusted) vs executor (swappable)
        substrate: "var(--substrate)",
        "substrate-foreground": "var(--substrate-foreground)",
        executor: "var(--executor)",
        "executor-foreground": "var(--executor-foreground)",
        // Sandbox provider accents
        "provider-docker": "var(--provider-docker)",
        "provider-daytona": "var(--provider-daytona)",
        "provider-e2b": "var(--provider-e2b)",
        "provider-local": "var(--provider-local)",
      },
      borderRadius: {
        sm: "calc(var(--radius) - 4px)",
        md: "calc(var(--radius) - 2px)",
        lg: "var(--radius)",
        xl: "calc(var(--radius) + 4px)",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["ui-monospace", "SF Mono", "Menlo", "Monaco", "Consolas", "monospace"],
      },
      fontSize: {
        // High-density scale: 13px base, 12px mono
        xs: ["0.6875rem", { lineHeight: "1.25rem" }],
        sm: ["0.75rem", { lineHeight: "1.125rem" }],
        base: ["0.8125rem", { lineHeight: "1.25rem" }],
        lg: ["0.875rem", { lineHeight: "1.375rem" }],
      },
    },
  },
  plugins: [],
};

export default config;
