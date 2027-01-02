"use client";

import { ArrowUpRight, Globe, Mail, MapPin, Phone } from "lucide-react";

import { usePortfolio } from "@/components/portfolio-provider";
import { GitHubIcon, LinkedInIcon } from "@/components/social-icons";
import { SOCIAL_LINKS } from "@/lib/portfolio-content";

export default function ContactPage() {
  const { portfolio } = usePortfolio();
  const { profile } = portfolio;

  const email = profile.email ?? SOCIAL_LINKS.email;
  const phone = profile.phone ?? SOCIAL_LINKS.phone;
  const location = profile.location ?? SOCIAL_LINKS.location;

  const rows = [
    {
      label: "Email",
      value: email,
      href: `mailto:${email}`,
      icon: Mail,
      external: false,
    },
    {
      label: "Phone",
      value: phone,
      href: `tel:${phone.replace(/\s+/g, "")}`,
      icon: Phone,
      external: false,
    },
    {
      label: "LinkedIn",
      value: SOCIAL_LINKS.linkedin,
      href: SOCIAL_LINKS.linkedin,
      icon: LinkedInIcon,
      external: true,
    },
    {
      label: "GitHub",
      value: SOCIAL_LINKS.github,
      href: SOCIAL_LINKS.github,
      icon: GitHubIcon,
      external: true,
    },
    {
      label: "Portfolio",
      value: SOCIAL_LINKS.portfolio,
      href: SOCIAL_LINKS.portfolio,
      icon: Globe,
      external: true,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--primary-border)] bg-[var(--primary-soft)] px-3 py-1 text-xs font-medium text-primary">
        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
        {location} · Open to Remote &amp; Hybrid
      </div>

      <h1 className="mt-4 font-display text-[clamp(2rem,4.5vw,2.75rem)] font-bold leading-[1.12] tracking-[-0.025em] text-ink">
        Get in touch
      </h1>
      <p className="mt-2.5 text-sm leading-relaxed text-ink-variant sm:text-[15px]">
        Direct contact details sourced from Rahul&apos;s consolidated resume
        knowledge base. Immediate joiner · willing to relocate anywhere in India.
      </p>

      <div className="mt-8 space-y-3">
        {rows.map((row) => {
          const Icon = row.icon;
          return (
            <a
              key={row.label}
              href={row.href}
              target={row.external ? "_blank" : undefined}
              rel={row.external ? "noreferrer" : undefined}
              className="group flex items-center justify-between gap-4 rounded-xl border border-[var(--hairline)] bg-[var(--surface-container)] px-5 py-4 transition-colors duration-150 hover:border-[var(--primary-border)] hover:bg-[var(--surface-high)]/60"
            >
              <div className="flex min-w-0 items-center gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--surface-low)] text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                    {row.label}
                  </p>
                  <p className="truncate text-sm font-medium text-ink transition-colors group-hover:text-primary">
                    {row.value}
                  </p>
                </div>
              </div>
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-ink-muted transition-colors group-hover:text-primary"
                aria-hidden="true"
              />
            </a>
          );
        })}
      </div>
    </div>
  );
}
