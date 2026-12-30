import type { Metadata } from "next";
import { DM_Mono, Syne } from "next/font/google";

import { AppShell } from "@/components/app-shell";
import { PortfolioProvider } from "@/components/portfolio-provider";
import "./globals.css";

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const dmMono = DM_Mono({
  variable: "--font-dm-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "rk. — Rahul Khanchandani | AI Resume Assistant",
  description:
    "Interactive AI resume chatbot and portfolio for Rahul Khanchandani, Senior Software Engineer | Full Stack Developer.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${syne.variable} ${dmMono.variable} dark h-full antialiased`}
    >
      <body className="h-full overflow-hidden bg-[#080c10] text-[#e6edf3]">
        <PortfolioProvider>
          <AppShell>{children}</AppShell>
        </PortfolioProvider>
      </body>
    </html>
  );
}
