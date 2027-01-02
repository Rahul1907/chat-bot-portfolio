import type { Metadata, Viewport } from "next";
import { Commissioner, Red_Hat_Display, Spline_Sans_Mono } from "next/font/google";

import { AppShell } from "@/components/app-shell";
import { PortfolioProvider } from "@/components/portfolio-provider";
import "./globals.css";

const redHatDisplay = Red_Hat_Display({
  variable: "--font-red-hat-display",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const commissioner = Commissioner({
  variable: "--font-commissioner",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const splineSansMono = Spline_Sans_Mono({
  variable: "--font-spline-sans-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Rahul — Software & AI Engineering Portfolio",
  description:
    "Interactive AI chat portfolio, case studies, JD analyzer, and resume builder for Rahul Khanchandani, Senior Full Stack Software Developer.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0e14" },
    { media: "(prefers-color-scheme: light)", color: "#f6f7fb" },
  ],
};

/* Default to Night Mode per design spec; apply saved Light Mode override before hydration */
const THEME_INIT_SCRIPT = `
(function() {
  try {
    var saved = localStorage.getItem('rahul-theme');
    var theme = saved === 'light' ? 'light' : 'dark';
    var root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', theme);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${redHatDisplay.variable} ${commissioner.variable} ${splineSansMono.variable} dark`}
    >
      <head>
        <meta name="color-scheme" content="dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh overflow-x-hidden bg-surface text-ink antialiased">
        <PortfolioProvider>
          <AppShell>{children}</AppShell>
        </PortfolioProvider>
      </body>
    </html>
  );
}
