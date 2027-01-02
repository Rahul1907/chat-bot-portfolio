/**
 * Verified portfolio content strictly sourced from `backend/data/master_profile.md`
 * and structured to drive the Stitch screen views (Landing categories, Key Work,
 * Editorial Chapters, Case Study, Technical Stack, Resume Builder presets, and Sample JD).
 */

export type WorkCategoryId = "all" | "backend" | "frontend" | "tooling";

export interface ProjectCategoryCard {
  id: Exclude<WorkCategoryId, "all">;
  title: string;
  count: string;
  description: string;
  prompt: string;
}

export interface FeaturedWorkItem {
  id: string;
  slug: string;
  category: Exclude<WorkCategoryId, "all">;
  categoryLabel: string;
  title: string;
  metric: string;
  stack: string;
  description: string;
  askPrompt: string;
  caseStudyHref: string;
}

export interface EditorialChapter {
  id: string;
  eyebrow: string;
  shortLabel: string;
  title: string;
  sectionEyebrow: string;
  metricBadge: string;
  headline: string;
  body: string;
  askPrompt: string;
  href: string;
}

export interface StackCategoryItem {
  id: string;
  title: string;
  subtitle: string;
  footnote: string;
  icon: "frontend" | "backend" | "ai" | "database" | "cloud" | "testing" | "languages";
  skills: string[];
  highlighted: string[];
}

export const SOCIAL_LINKS = {
  linkedin: "https://linkedin.com/in/rahul1907",
  github: "https://github.com/Rahul1907",
  portfolio: "https://therahulyoudontknow.vercel.app",
  email: "rahul.19797@gmail.com",
  phone: "+91 79841 37059",
  location: "Ahmedabad, India",
} as const;

export const LANDING_PROMPTS = [
  {
    label: "AWS SQS CPU reduction",
    prompt: "Explain how Rahul cut peak EC2 CPU from 90% to 30% using AWS SQS.",
    featured: true,
  },
  {
    label: "React-Flow & Analytics",
    prompt:
      "Tell me about Rahul's React-Flow visual pipelines and sub-200ms affiliate analytics dashboard.",
    featured: false,
  },
  {
    label: "React virtualization & RBAC",
    prompt:
      "How did Rahul implement Redis JWT auth, RBAC, and react-window virtualization at Magenta Connect?",
    featured: false,
  },
] as const;

export const PROJECT_CATEGORIES: ProjectCategoryCard[] = [
  {
    id: "backend",
    title: "Backend & AWS Cloud",
    count: "04",
    description:
      "AWS SQS event pipelines, GraphQL Apollo APIs, Socket.IO real-time services, and Redis JWT auth.",
    prompt:
      "Summarize Rahul's backend architecture, Node.js/TypeScript APIs, and AWS cloud experience.",
  },
  {
    id: "frontend",
    title: "Frontend & Next.js",
    count: "04",
    description:
      "React-Flow visual pipelines, SSR/SSG/ISR Next.js apps (85+ Lighthouse), and react-window virtualization.",
    prompt:
      "Highlight Rahul's frontend work with React, Next.js Core Web Vitals, and React-Flow.",
  },
  {
    id: "tooling",
    title: "AI & Tooling",
    count: "02",
    description:
      "Chrome productivity extensions, Claude & Codex workflows, Pino structured logging, and Jest TDD.",
    prompt:
      "What AI-assisted development, testing, observability, and tooling systems has Rahul built?",
  },
];

export const FEATURED_WORK: FeaturedWorkItem[] = [
  {
    id: "aws-sqs-pdf",
    slug: "aws-sqs-pdf-pipeline",
    category: "backend",
    categoryLabel: "Backend & AWS Cloud",
    title: "AWS SQS Async PDF Pipeline",
    metric: "90% → 30% CPU",
    stack: "Node.js · AWS SQS · Puppeteer",
    description:
      "Re-architected synchronous Puppeteer PDF generation at AppVentory into an asynchronous AWS SQS pipeline with automated email delivery.",
    askPrompt:
      "Walk me through the AWS SQS asynchronous PDF generation pipeline Rahul built at AppVentory.",
    caseStudyHref: "/projects#case-study",
  },
  {
    id: "affiliate-analytics",
    slug: "affiliate-analytics-react-flow",
    category: "frontend",
    categoryLabel: "Frontend & Next.js",
    title: "Affiliate Analytics & React-Flow",
    metric: "-60% manual ops",
    stack: "Next.js · React-Flow · GraphQL",
    description:
      "End-to-end affiliate link tracking dashboard, fraud detection UI (<200ms latency), and visual React-Flow lead pipelines at AppVentory.",
    askPrompt:
      "How did Rahul build the affiliate analytics platform and React-Flow deal workflows at AppVentory?",
    caseStudyHref: "/projects#related-wins",
  },
  {
    id: "redis-rbac",
    slug: "redis-rbac-virtualized-ui",
    category: "backend",
    categoryLabel: "Backend & AWS Cloud",
    title: "Redis RBAC & Virtualized UI",
    metric: "500+ users",
    stack: "React · Redis · MySQL · Sentry",
    description:
      "Built Redis JWT auth, RBAC ticketing, and react-window virtualized Nivo dashboards at Magenta Connect, cutting MTTD by 50%.",
    askPrompt:
      "Tell me about Rahul's Redis JWT auth, RBAC system, and virtual list optimization at Magenta Connect.",
    caseStudyHref: "/experience",
  },
  {
    id: "chrome-extension",
    slug: "user-productivity-extension",
    category: "tooling",
    categoryLabel: "AI & Tooling",
    title: "User Productivity Extension",
    metric: "Chrome MV3",
    stack: "TypeScript · Chrome API · React",
    description:
      "Browser extension tracking per-domain time-on-site via background service workers and storage APIs with a React analytics popup.",
    askPrompt:
      "Tell me about the User Productivity Chrome Extension Rahul built.",
    caseStudyHref: "/projects#all-projects",
  },
];

export const EDITORIAL_CHAPTERS: EditorialChapter[] = [
  {
    id: "sqs",
    eyebrow: "CHAPTER 01 · APPVENTORY",
    shortLabel: "01 · AWS SQS",
    title: "Decoupling the 90% CPU Bottleneck",
    sectionEyebrow: "CHAPTER 01 · SYSTEM ARCHITECTURE",
    metricBadge: "90% → 30% EC2 CPU",
    headline: "Re-architecting synchronous PDF rendering into an async AWS SQS pipeline",
    body: "At AppVentory, synchronous Puppeteer PDF exports saturated API server CPU at 90% during campaign peaks. By offloading rendering jobs to AWS SQS queues with dedicated background workers and CloudWatch alarms, peak EC2 CPU dropped to 30% with automated email report delivery.",
    askPrompt:
      "Explain the architecture tradeoffs Rahul made when moving Puppeteer PDF generation to AWS SQS.",
    href: "/projects#case-study",
  },
  {
    id: "analytics",
    eyebrow: "CHAPTER 02 · PERFORMANCE",
    shortLabel: "02 · Analytics",
    title: "Sub-200ms Affiliate Analytics",
    sectionEyebrow: "CHAPTER 02 · REAL-TIME FRONTEND",
    metricBadge: "<200ms · -60% ops",
    headline: "Real-time fraud detection UI and automated React-Flow lead pipelines",
    body: "Owned the end-to-end frontend of an affiliate link tracking platform processing high-volume daily events with sub-200ms latency. Paired it with React-Flow visual deal management workflows that eliminated 60% of manual sales operations.",
    askPrompt:
      "How did Rahul achieve sub-200ms latency and cut 60% of manual sales ops at AppVentory?",
    href: "/projects#related-wins",
  },
  {
    id: "magenta",
    eyebrow: "CHAPTER 03 · MAGENTA CONNECT",
    shortLabel: "03 · GraphQL & RBAC",
    title: "Redis RBAC & GraphQL Scale",
    sectionEyebrow: "CHAPTER 03 · RELIABILITY & SCALE",
    metricBadge: "500+ concurrent users",
    headline: "Fast Redis JWT sessions, virtualized UIs, and -30% GraphQL over-fetching",
    body: "Built Redis-backed JWT authentication, RBAC ticketing, and react-window virtualized Nivo dashboards supporting 500+ concurrent users at Magenta Connect. Integrated Sentry alerting (-50% MTTD) and later introduced Apollo Server GraphQL (-30% over-fetching) at AppVentory.",
    askPrompt:
      "What did Rahul accomplish at Magenta Connect with Redis, RBAC, react-window, and Sentry?",
    href: "/experience",
  },
];

export const VERIFIED_STACK_CATEGORIES: StackCategoryItem[] = [
  {
    id: "frontend",
    title: "Frontend",
    subtitle: "SSR/SSG/ISR · 85+ Lighthouse · Visual workflows",
    footnote: "Used in Affiliate Analytics UI, React-Flow pipelines & MV3 extension",
    icon: "frontend",
    skills: [
      "React",
      "Next.js",
      "Redux Toolkit",
      "React Query",
      "React-Flow",
      "react-window",
      "Tailwind CSS",
      "Radix UI",
      "Material-UI",
      "Nivo Charts",
      "Web Speech API",
      "SSE Streaming",
      "Storybook",
    ],
    highlighted: ["React", "Next.js"],
  },
  {
    id: "backend",
    title: "Backend",
    subtitle: "Event-driven APIs · Real-time SSE/WebSockets · PDF engines",
    footnote: "Powers async PDF rendering, FastAPI AI backend, RBAC & live streams",
    icon: "backend",
    skills: [
      "Node.js",
      "Express.js",
      "FastAPI",
      "Uvicorn",
      "Pydantic v2",
      "GraphQL",
      "Apollo Server",
      "REST APIs",
      "WebSockets",
      "Socket.IO",
      "Server-Sent Events (SSE)",
      "ReportLab",
      "PyMuPDF",
      "Puppeteer",
      "httpx",
      "Cron Jobs",
    ],
    highlighted: ["Node.js", "FastAPI", "Express.js"],
  },
  {
    id: "ai",
    title: "AI & LLM Engineering",
    subtitle: "Full-context grounding · Structured outputs · Multi-provider routing",
    footnote: "Powers Rahul.AI chat, JD fit scoring & tailored ReportLab resume builder",
    icon: "ai",
    skills: [
      "NVIDIA Integrate API",
      "Google Gemini",
      "Groq",
      "OpenAI API",
      "Prompt Engineering",
      "Structured Outputs",
      "SSE Token Streaming",
      "Prompt Chaining",
      "Anti-Hallucination Guardrails",
      "Google Stitch",
      "Claude (Anthropic)",
      "OpenAI Codex",
    ],
    highlighted: ["NVIDIA Integrate API", "Google Gemini", "Structured Outputs"],
  },
  {
    id: "database",
    title: "Database",
    subtitle: "Indexed analytics · Relational JOINs · Redis JWT sessions",
    footnote: "500+ concurrent user sessions & high-volume analytics indexing",
    icon: "database",
    skills: ["MongoDB", "PostgreSQL", "MySQL", "Redis"],
    highlighted: ["MongoDB", "PostgreSQL"],
  },
  {
    id: "cloud",
    title: "Cloud & DevOps",
    subtitle: "90% → 30% CPU · Docker containers · Automated builds",
    footnote: "Zero-downtime releases across AWS, Render & Vercel",
    icon: "cloud",
    skills: [
      "AWS SQS",
      "AWS EC2",
      "AWS CloudWatch",
      "AWS CodeBuild",
      "AWS Secrets Manager",
      "Docker",
      "Render",
      "Vercel",
      "GitHub Actions",
      "CI/CD",
      "Git",
      "Webpack",
      "Vite",
    ],
    highlighted: ["AWS SQS", "AWS EC2", "Docker"],
  },
  {
    id: "testing",
    title: "Testing & Observability Tools",
    subtitle: "90%+ Jest TDD · pytest · -50% MTTD · Structured logs",
    footnote: "40% reduction in production bugs & offline backend test suites",
    icon: "testing",
    skills: [
      "Jest (TDD)",
      "React Testing Library",
      "pytest",
      "Sentry",
      "Pino",
      "SSRF Protection",
      "Chrome Extension API",
      "Figma",
    ],
    highlighted: ["Jest (TDD)", "pytest", "Sentry"],
  },
  {
    id: "languages",
    title: "Languages",
    subtitle: "Type-safe full-stack · Python AI APIs · Relational queries",
    footnote: "End-to-end TypeScript & Python across frontend, backend & Chrome MV3",
    icon: "languages",
    skills: ["TypeScript", "JavaScript (ES6+)", "Python", "SQL", "HTML5", "CSS3", "SCSS"],
    highlighted: ["TypeScript", "Python", "JavaScript (ES6+)"],
  },
];

export const SAMPLE_JD_TEXT = `Senior Full Stack Software Engineer (React / Node.js / AWS)

Requirements:
- 5+ years building scalable web apps with React, Next.js, and TypeScript
- Strong backend experience with Node.js, Express, GraphQL, and WebSockets
- Event-driven cloud architecture using AWS SQS, EC2, and CloudWatch
- Production experience with MongoDB, PostgreSQL/MySQL, and Redis session management
- Automated testing with Jest TDD (90%+ coverage) and GitHub Actions CI/CD
- Nice to have: Kubernetes / Terraform IaC experience`;

export const RESUME_BUILDER_PROJECTS = [
  {
    id: "sqs-pdf",
    title: "AWS SQS Async PDF Pipeline",
    meta: "AppVentory · Peak EC2 CPU 90% → 30%",
    company: "AppVentory — AWS SQS Async PDF Pipeline",
    duration: "2023 – 2026",
    summary:
      "Decoupled synchronous Puppeteer PDF generation into an event-driven AWS SQS worker pipeline, cutting peak EC2 CPU utilization from 90% to 30% on CloudWatch.",
  },
  {
    id: "affiliate",
    title: "Real-Time Affiliate Analytics & React-Flow",
    meta: "AppVentory · <200ms latency, -60% manual ops",
    company: "AppVentory — Real-Time Affiliate Analytics",
    duration: "2023 – 2026",
    summary:
      "Engineered sub-200ms real-time analytics dashboards and React-Flow visual workflow builders, reducing manual campaign operations by 60%.",
  },
  {
    id: "graphql-redis",
    title: "Apollo GraphQL & Redis JWT Auth",
    meta: "Magenta Connect · -30% over-fetching, 500+ users",
    company: "Magenta Connect — Apollo GraphQL & Redis Auth",
    duration: "2021 – 2023",
    summary:
      "Built Redis-backed JWT session management for 500+ concurrent users, RBAC ticketing, react-window virtualized Nivo dashboards, and Sentry alerting (-50% MTTD).",
  },
  {
    id: "lucent-tdd",
    title: "Next.js SSR/ISR Storefront & Jest TDD",
    meta: "Lucent Innovation · 55 → 80+ Lighthouse, -40% bugs",
    company: "Lucent Innovation — Performance & REST APIs",
    duration: "2020 – 2021",
    summary:
      "Raised e-commerce Lighthouse scores from 55 to 80+ via code splitting and lazy loading while shipping Express REST APIs and responsive mobile-first UIs.",
  },
] as const;

export const RESUME_SKILL_GROUPS = [
  {
    id: "frontend",
    label: "Frontend",
    skills: ["React", "Next.js", "TypeScript", "Tailwind CSS"],
  },
  {
    id: "backend",
    label: "Backend & Databases",
    skills: ["Node.js", "Express.js", "GraphQL", "MongoDB & PostgreSQL"],
  },
  {
    id: "cloud",
    label: "Cloud & DevOps",
    skills: ["AWS SQS & EC2", "CloudWatch", "GitHub Actions", "Jest TDD"],
  },
] as const;
