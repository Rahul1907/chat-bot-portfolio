import { ArrowDownRight, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProfileSummary } from "@/types/portfolio";

interface HeroSectionProps {
  profile: ProfileSummary;
  isPlaceholder: boolean;
}

export function HeroSection({ profile, isPlaceholder }: HeroSectionProps) {
  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="mx-auto max-w-5xl px-6 pb-20 pt-20 sm:pb-24 sm:pt-28"
    >
      <div className="max-w-3xl">
        <p className="mb-5 font-mono text-xs uppercase tracking-[0.16em] text-neutral-500">
          {profile.title}
        </p>

        <h1
          id="hero-heading"
          className="text-4xl font-semibold tracking-tight text-foreground sm:text-6xl sm:leading-[1.06]"
        >
          {profile.name}
        </h1>

        <p className="mt-6 max-w-2xl text-base leading-7 text-neutral-600 sm:text-lg sm:leading-8">
          {profile.introduction}
        </p>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Button asChild size="lg">
            <a href="#chat">
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              Chat with AI
            </a>
          </Button>

          <Button asChild variant="outline" size="lg">
            <a href="#projects">
              View Projects
              <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </Button>
        </div>

        {(profile.location || profile.email || (profile.links && profile.links.length > 0)) && (
          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-6 text-sm text-neutral-500">
            {profile.location && <span>{profile.location}</span>}
            {profile.email && (
              <a
                href={`mailto:${profile.email}`}
                className="transition-colors hover:text-foreground"
              >
                {profile.email}
              </a>
            )}
            {profile.links?.map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="underline decoration-neutral-300 underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground"
              >
                {link.label}
              </a>
            ))}
          </div>
        )}

        {isPlaceholder && (
          <p className="mt-8 text-xs text-neutral-500">
            Showing placeholder sections below until the backend serves your
            consolidated resume from{" "}
            <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[11px] text-neutral-700">
              GET /api/v1/resume
            </code>
            .
          </p>
        )}
      </div>
    </section>
  );
}
