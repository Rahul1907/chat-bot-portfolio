import { ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ProjectItem } from "@/types/portfolio";

interface ProjectsSectionProps {
  projects: ProjectItem[];
  isLoading: boolean;
  isPlaceholder: boolean;
}

export function ProjectsSection({
  projects,
  isLoading,
  isPlaceholder,
}: ProjectsSectionProps) {
  return (
    <section
      id="projects"
      aria-labelledby="projects-heading"
      className="border-t border-border"
    >
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-10 px-6 py-20 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-4">
          <p className="font-mono text-xs text-neutral-400">03</p>
          <h2
            id="projects-heading"
            className="mt-2 text-2xl font-semibold tracking-tight text-foreground"
          >
            Projects
          </h2>
          <p className="mt-3 max-w-xs text-sm leading-6 text-neutral-500">
            Selected engineering work highlighting architecture, technology
            choices, and measurable impact.
          </p>
          {isPlaceholder && !isLoading && (
            <Badge variant="dashed" className="mt-4">
              Placeholder data
            </Badge>
          )}
        </div>

        <div className="lg:col-span-8">
          {isLoading ? (
            <div className="space-y-8" aria-label="Loading projects">
              {[0, 1].map((key) => (
                <div
                  key={key}
                  className="animate-pulse border-t border-border pt-6"
                >
                  <div className="h-5 w-48 rounded bg-neutral-200" />
                  <div className="mt-3 h-4 w-full rounded bg-neutral-100" />
                  <div className="mt-2 h-4 w-3/4 rounded bg-neutral-100" />
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-border border-t border-border">
              {projects.map((project, index) => (
                <article key={project.id} className="py-7 first:pt-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <span className="font-mono text-xs text-neutral-400 tabular-nums">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <h3 className="text-lg font-semibold tracking-tight text-foreground">
                          {project.name}
                        </h3>
                        {project.role && (
                          <span className="text-xs text-neutral-500">
                            {project.role}
                          </span>
                        )}
                      </div>
                    </div>

                    {project.url && (
                      <a
                        href={project.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-neutral-600 transition-colors hover:text-foreground"
                      >
                        View
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>

                  <p className="mt-3 text-sm leading-6 text-neutral-600">
                    {project.description}
                  </p>

                  <p className="mt-3 border-l-2 border-neutral-900 pl-3 text-sm text-foreground">
                    <span className="font-medium">Impact: </span>
                    <span className="text-neutral-700">{project.impact}</span>
                  </p>

                  {project.technologies.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {project.technologies.map((tech) => (
                        <Badge
                          key={tech}
                          variant={project.isPlaceholder ? "dashed" : "subtle"}
                        >
                          {tech}
                        </Badge>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
