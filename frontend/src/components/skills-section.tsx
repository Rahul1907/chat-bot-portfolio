import { Badge } from "@/components/ui/badge";
import type { SkillGroup } from "@/types/portfolio";

interface SkillsSectionProps {
  groups: SkillGroup[];
  isLoading: boolean;
}

export function SkillsSection({ groups, isLoading }: SkillsSectionProps) {
  return (
    <section
      id="skills"
      aria-labelledby="skills-heading"
      className="border-t border-border"
    >
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-10 px-6 py-20 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-4">
          <p className="font-mono text-xs text-neutral-400">02</p>
          <h2
            id="skills-heading"
            className="mt-2 text-2xl font-semibold tracking-tight text-foreground"
          >
            Technical Skills
          </h2>
          <p className="mt-3 max-w-xs text-sm leading-6 text-neutral-500">
            Normalized technologies organized across frontend, backend, data,
            infrastructure, and testing.
          </p>
        </div>

        <div className="lg:col-span-8">
          {isLoading ? (
            <div className="space-y-4" aria-label="Loading technical skills">
              {[0, 1, 2, 3, 4].map((key) => (
                <div
                  key={key}
                  className="animate-pulse border-b border-border pb-4"
                >
                  <div className="h-4 w-32 rounded bg-neutral-200" />
                  <div className="mt-3 h-6 w-2/3 rounded bg-neutral-100" />
                </div>
              ))}
            </div>
          ) : (
            <dl className="divide-y divide-border border-t border-border">
              {groups.map((group) => (
                <div
                  key={group.category}
                  className="grid grid-cols-1 gap-3 py-5 sm:grid-cols-12 sm:items-start sm:gap-4"
                >
                  <dt className="text-sm font-medium text-foreground sm:col-span-4">
                    {group.category}
                  </dt>
                  <dd className="flex flex-wrap gap-2 sm:col-span-8">
                    {group.skills.length === 0 ? (
                      <span className="text-sm text-neutral-400">
                        Not listed yet in consolidated resume.
                      </span>
                    ) : group.isPlaceholder ? (
                      <span className="text-sm italic text-neutral-400">
                        {group.skills[0]}
                      </span>
                    ) : (
                      group.skills.map((skill) => (
                        <Badge key={skill} variant="outline">
                          {skill}
                        </Badge>
                      ))
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </section>
  );
}
