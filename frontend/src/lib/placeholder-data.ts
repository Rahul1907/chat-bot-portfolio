import type { PortfolioData } from "@/types/portfolio";

/**
 * Explicitly marked placeholder portfolio data.
 *
 * No companies, projects, metrics, or achievements are fabricated here.
 * Once the backend returns live data from `GET /api/v1/resume`, the UI
 * replaces these slots automatically.
 */
export const PLACEHOLDER_PORTFOLIO: PortfolioData = {
  isPlaceholder: true,
  profile: {
    name: "Rahul Khanchandani",
    title: "Senior Software Engineer | Full Stack Developer",
    introduction:
      "Designing and building reliable, maintainable web applications across the frontend, backend, and cloud. Explore the career timeline below or ask the AI assistant directly about specific technical experience.",
    location: null,
    email: null,
    links: [],
  },
  experience: [
    {
      id: "placeholder-exp-1",
      company: "[Company Name — Placeholder]",
      role: "Senior Software Engineer",
      duration: "[Start Date – Present]",
      location: "[Location]",
      achievements: [
        "[Placeholder: Key engineering achievement and measurable outcome loaded from your consolidated resume.]",
        "[Placeholder: Architecture, distributed systems, or API reliability responsibility.]",
        "[Placeholder: Frontend performance, accessibility, or developer experience initiative.]",
      ],
      technologies: [],
    },
    {
      id: "placeholder-exp-2",
      company: "[Previous Company — Placeholder]",
      role: "Full Stack Developer",
      duration: "[Start Date – End Date]",
      location: "[Location]",
      achievements: [
        "[Placeholder: End-to-end feature ownership across UI, backend services, and data storage.]",
        "[Placeholder: Testing, CI/CD, observability, or deployment workflow improvement.]",
      ],
      technologies: [],
    },
  ],
  skills: [
    {
      category: "Frontend",
      skills: ["[Connect backend /api/v1/resume to populate Frontend skills]"],
      isPlaceholder: true,
    },
    {
      category: "Backend",
      skills: ["[Connect backend /api/v1/resume to populate Backend skills]"],
      isPlaceholder: true,
    },
    {
      category: "Databases",
      skills: ["[Connect backend /api/v1/resume to populate Database skills]"],
      isPlaceholder: true,
    },
    {
      category: "Cloud and DevOps",
      skills: ["[Connect backend /api/v1/resume to populate Cloud & DevOps skills]"],
      isPlaceholder: true,
    },
    {
      category: "Testing and tools",
      skills: ["[Connect backend /api/v1/resume to populate Testing & Tools skills]"],
      isPlaceholder: true,
    },
  ],
  projects: [
    {
      id: "placeholder-proj-1",
      name: "[Project One — Placeholder]",
      role: "[Your Role]",
      description:
        "[Placeholder project description. Replace with actual project summary once resume data is loaded from GET /api/v1/resume.]",
      technologies: ["[Tech 1]", "[Tech 2]", "[Tech 3]"],
      impact: "[Placeholder: Measurable outcome or technical impact metric.]",
      isPlaceholder: true,
    },
    {
      id: "placeholder-proj-2",
      name: "[Project Two — Placeholder]",
      role: "[Your Role]",
      description:
        "[Placeholder project description covering architecture, problem solved, and engineering trade-offs.]",
      technologies: ["[Tech 1]", "[Tech 2]", "[Tech 3]"],
      impact: "[Placeholder: Measurable outcome or technical impact metric.]",
      isPlaceholder: true,
    },
    {
      id: "placeholder-proj-3",
      name: "[Project Three — Placeholder]",
      role: "[Your Role]",
      description:
        "[Placeholder project description. No unverified claims or invented metrics are shown.]",
      technologies: ["[Tech 1]", "[Tech 2]"],
      impact: "[Placeholder: Measurable outcome or technical impact metric.]",
      isPlaceholder: true,
    },
  ],
};

export const SUGGESTED_CHAT_QUESTIONS: string[] = [
  "Has Rahul implemented idempotency?",
  "What experience does Rahul have with AWS SQS?",
  "Has Rahul worked with React and Next.js?",
  "Tell me about his performance optimization experience.",
];
