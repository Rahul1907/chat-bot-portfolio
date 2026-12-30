import { Badge } from "@/components/ui/badge";
import type { ExperienceItem } from "@/types/portfolio";

interface ExperienceSectionProps {
  items: ExperienceItem[];
  isLoading: boolean;
  isPlaceholder: boolean;
}

export function ExperienceSection({
  items,
  isLoading,
  isPlaceholder,
}: ExperienceSectionProps) {
  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      className="border-t border-border"
    >
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-10 px-6 py-20 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-4">
          <p className="font-mono text-xs text-neutral-400">01</p>
          <h2
            id="experience-heading"
            className="mt-2 text-2xl font-semibold tracking-tight text-foreground"
          >
            Experience
          </h2>
          <p className="mt-3 max-w-xs text-sm leading-6 text-neutral-500">
            Career timeline consolidated from Rahul&apos;s verified resume
            records.
          </p>
          {isPlaceholder && !isLoading && (
            <Badge variant="dashed" className="mt-4">
              Placeholder data
            </Badge>
          )}
        </div>

        <div className="lg:col-span-8">
          {isLoading ? (
            <div className="space-y-8" aria-label="Loading experience">
              {[0, 1].map((key) => (
                <div key={key} className="animate-pulse space-y-3 border-l border-border pl-6">
                  <div className="h-3 w-28 rounded bg-neutral-200" />
                  <div className="h-5 w-56 rounded bg-neutral-200" />
                  <div className="h-4 w-full rounded bg-neutral-100" />
                  <div className="h-4 w-4/5 rounded bg-neutral-100" />
                </div>
              ))}
            </div>
          ) : (
            <ol className="relative space-y-12 border-l border-border pl-6 sm:pl-8">
              {items.map((item) => (
                <li key={item.id} className="relative">
                  <span
                    className="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-foreground bg-background sm:-left-[37px]"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                    <h3 className="text-lg font-semibold tracking-tight text-foreground">
                      {item.role}
                    </h3>
                    <span className="shrink-0 font-mono text-xs text-neutral-500 tabular-nums">
                      {item.duration}
                    </span>
                  </div>

                  <p className="mt-1 text-sm font-medium text-neutral-600">
                    {item.company}
                    {item.location ? (
                      <span className="font-normal text-neutral-400">
                        {" "}
                        · {item.location}
                      </span>
                    ) : null}
                  </p>

                  {item.achievements.length > 0 && (
                    <ul className="mt-4 space-y-2.5 text-sm leading-6 text-neutral-600">
                      {item.achievements.map((achievement, idx) => (
                        <li key={idx} className="flex gap-3">
                          <span
                            className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-neutral-400"
                            aria-hidden="true"
                          />
                          <span>{achievement}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {item.technologies && item.technologies.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {item.technologies.map((tech) => (
                        <Badge key={tech} variant="subtle">
                          {tech}
                        </Badge>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
