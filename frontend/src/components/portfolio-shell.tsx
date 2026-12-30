"use client";

import * as React from "react";

import { ChatSection } from "@/components/chat-section";
import { ExperienceSection } from "@/components/experience-section";
import { HeroSection } from "@/components/hero-section";
import { JobAnalyzerSection } from "@/components/job-analyzer-section";
import { ProjectsSection } from "@/components/projects-section";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SkillsSection } from "@/components/skills-section";
import { checkHealth, fetchResume } from "@/lib/api";
import { PLACEHOLDER_PORTFOLIO } from "@/lib/placeholder-data";
import type { PortfolioData } from "@/types/portfolio";

export function PortfolioShell() {
  const [apiOnline, setApiOnline] = React.useState<boolean | null>(null);
  const [portfolio, setPortfolio] = React.useState<PortfolioData>(
    PLACEHOLDER_PORTFOLIO
  );
  const [isLoadingResume, setIsLoadingResume] = React.useState(true);

  React.useEffect(() => {
    let active = true;

    async function loadBackendState() {
      const [healthResult, resumeResult] = await Promise.allSettled([
        checkHealth(),
        fetchResume(),
      ]);

      if (!active) return;

      setApiOnline(healthResult.status === "fulfilled");

      if (resumeResult.status === "fulfilled") {
        setPortfolio(resumeResult.value);
      } else {
        setPortfolio(PLACEHOLDER_PORTFOLIO);
      }
      setIsLoadingResume(false);
    }

    void loadBackendState();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader apiOnline={apiOnline} />

      <main className="flex-1">
        <HeroSection
          profile={portfolio.profile}
          isPlaceholder={portfolio.isPlaceholder}
        />

        <ExperienceSection
          items={portfolio.experience}
          isLoading={isLoadingResume}
          isPlaceholder={portfolio.isPlaceholder}
        />

        <SkillsSection
          groups={portfolio.skills}
          isLoading={isLoadingResume}
        />

        <ProjectsSection
          projects={portfolio.projects}
          isLoading={isLoadingResume}
          isPlaceholder={portfolio.isPlaceholder}
        />

        <ChatSection apiOnline={apiOnline} />

        <JobAnalyzerSection />
      </main>

      <SiteFooter
        sourceFiles={portfolio.sourceFiles}
        generatedAt={portfolio.generatedAt}
      />
    </div>
  );
}
