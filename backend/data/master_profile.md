# RAHUL KHANCHANDANI

<!--
  SINGLE SOURCE OF TRUTH created by combining all three PDF resumes currently
  in `backend/resumes/`:
    - backend_resume.pdf
    - frontend_resume.pdf
    - fullstack_resume.pdf

  Zero facts were invented. Edit this file freely whenever you want to add more
  deep-dive context, metrics, projects, or clarifications. Keep the `##`
  headings intact so the portfolio UI loads instantly without calling the LLM.
-->

## Profile
- **Name:** Rahul Khanchandani
- **Headline:** Senior Software Engineer | Full Stack Developer
- **Location:** Ahmedabad, India
- **Email:** rahul.19797@gmail.com
- **Phone:** +91 79841 37059
- **Availability:** Open to Remote, Hybrid, or On-site | Willing to Relocate Anywhere in India | Immediate Joiner

## Links
- **LinkedIn:** https://linkedin.com/in/rahul1907
- **GitHub:** https://github.com/Rahul1907
- **Portfolio:** https://therahulyoudontknow.vercel.app

## Summary
Senior full-stack engineer with 6+ years of experience building scalable, high-performance web applications and Node.js/TypeScript services across React, Next.js (SSR/SSG/ISR), MongoDB, Redis, MySQL, and AWS. Built a real-time analytics platform with under 200 ms latency, cut peak server CPU from 90% to 30% with an AWS SQS event-driven pipeline, boosted Core Web Vitals and Lighthouse scores (55 to 80+ at Lucent Innovation and 85+ on Next.js apps at AppVentory), slashed manual sales operations by 60%, and reduced production bugs by 40% through TDD. Strong in API design (REST, GraphQL, WebSockets), system design, observability, CI/CD, mentoring engineers, and daily AI-assisted development (Claude, OpenAI Codex).

## Role Variations
- Senior Full Stack Software Developer (`Node.js / TypeScript / MongoDB / AWS / React`)
- Senior Backend Engineer (Node.js) (`Node.js | TypeScript | MongoDB | Redis | AWS`)
- Senior Frontend Engineer | React | Next.js | TypeScript
- Senior Software Engineer (MERN Stack)

## Skills
- **Languages:** TypeScript, JavaScript (ES6+), Python, SQL, HTML5, CSS3, SCSS
- **Frontend:** React, Next.js (App Router, SSR, SSG, ISR), React Hooks, Redux Toolkit, React Query, React-Flow, react-window, Material-UI, Tailwind CSS, Radix UI, Lucide React, Nivo Charts, Storybook, Web Speech API (Browser Voice Input), Server-Sent Events (SSE Client), Core Web Vitals (LCP, CLS, INP), Lighthouse Optimization
- **Backend:** Node.js, Express.js, FastAPI, Uvicorn, Pydantic v2, REST APIs, GraphQL, Apollo Server, WebSockets, Socket.IO, Server-Sent Events (SSE), httpx, ReportLab (PDF Generation), PyMuPDF (PDF Extraction), Puppeteer, Cron Jobs
- **AI and LLM Engineering:** NVIDIA Integrate API (Nemotron), Groq, Google Gemini (`google-genai`), OpenAI API, Prompt Engineering (System/User Separation, XML Tag Isolation), Full-Context Grounding, Structured Outputs (JSON Schema + Pydantic Validation), Anti-Hallucination Guardrails, Conditional Prompt Chaining, Thinking-Model Handling (`<think>` stripping), Real-Time Token Streaming, Stateless Multi-Turn Memory, Google Stitch
- **API Design and Security:** Swagger / OpenAPI, Rate Limiting, Request Validation, SSRF Protection, JWT Authentication, Redis Session Management, RBAC, WCAG 2.1 AA
- **Databases:** MongoDB (Schema Design, Indexing, Query Optimization), PostgreSQL, MySQL, Redis
- **Architecture and Performance:** System Design, Frontend System Design, Event-Driven Architecture, Queue-Based Processing, Real-Time Systems, Caching Strategies, Monorepo, Micro-Frontends (Module Federation), Code Splitting, Lazy Loading, Virtual Lists, Intersection Observer, Memoization
- **Cloud and DevOps:** AWS (SQS, EC2, CloudWatch, CodeBuild, Secrets Manager), Docker, Render, Vercel, GitHub Actions, CI/CD, Git, Webpack, Vite
- **Testing and tools:** Jest, React Testing Library, pytest, TDD, Unit Testing, Integration Testing, 90%+ Coverage, Pino Structured Logging, Sentry, CloudWatch Monitoring, Chrome Extension API, Figma, Claude (Anthropic), OpenAI Codex, AI-Assisted Development, Agile, Scrum, Code Reviews, Technical Mentorship

## Experience

### Senior Software Engineer | AppVentory
- **Duration:** Sep 2023 – Aug 2026
- **Location:** Ahmedabad, India
- **Technologies:** TypeScript, Node.js, Express.js, MongoDB, GraphQL, Apollo Server, Socket.IO, WebSockets, AWS SQS, AWS EC2, AWS CloudWatch, AWS CodeBuild, AWS Secrets Manager, Puppeteer, Pino, Next.js, React Query, React-Flow, Jest, React Testing Library, GitHub Actions, Chrome Extension API, Figma, Claude, OpenAI Codex
- Re-architected synchronous Puppeteer PDF generation, a CPU-heavy step that blocked API responses, into an asynchronous AWS SQS pipeline, cutting peak CPU utilization from 90% to 30% (measured in CloudWatch), keeping the API responsive under load, and emailing reports to users automatically.
- Architected and owned the end-to-end frontend of an affiliate link tracking platform — built a real-time analytics dashboard and fraud detection UI processing high-volume daily events, directly supporting a new revenue stream.
- Engineered automated lead and deal management workflows with React-Flow visual pipelines, eliminating 60% of manual operations and reducing human error in the sales process.
- Built and optimized Next.js applications leveraging SSR, SSG, and ISR rendering strategies — achieved Lighthouse scores of 85+ and strong Core Web Vitals (LCP <2.5s, CLS <0.1) through code splitting, lazy loading, and image optimization.
- Built server-side WebSocket services with Socket.IO powering real-time notifications and live dashboard updates.
- Introduced a GraphQL API with Apollo Server so clients request only the fields they need, reducing over-fetching by 30%.
- Designed MongoDB collections for analytics data and optimized queries with indexing, reducing server load and improving query response times.
- Implemented centralized structured JSON logging with Pino across backend services, with request-level audit logs and module-level event and error logs that sped up debugging.
- Achieved 90%+ unit and integration test coverage on critical business logic using Jest, React Testing Library, and TDD, contributing to a 40% reduction in production bugs.
- Automated React and backend application builds with AWS CodeBuild, using AWS Secrets Manager to handle secret keys and build-time configuration securely.
- Set up and maintained GitHub Actions CI/CD pipelines for automated testing, linting, and deployment across multiple product verticals, reducing manual release effort significantly.
- Integrated Claude (Anthropic) and OpenAI Codex into daily engineering workflows for AI-assisted code generation, refactoring, debugging, and automated documentation — measurably reducing boilerplate authoring time across the team.
- Built a Chrome Browser Extension for tracking per-domain user time-on-site, delivering granular activity analytics and enriching the platform's user productivity monitoring features.
- Mentored 2 junior engineers through structured code reviews, pair programming, and architectural guidance, improving team velocity and code quality.

### Software Engineer | Magenta Connect Pvt Ltd
- **Duration:** Jul 2021 – Sep 2023
- **Location:** Ahmedabad, India
- **Technologies:** TypeScript, Node.js, Express.js, Redis, JWT, MySQL, React, Redux Toolkit, Nivo Charts, Sentry, Jest, react-window, react-intersection-observer, Figma
- Implemented Redis-backed JWT session authentication that validates tokens on every request, providing fast, reliable session management at scale.
- Built backend and frontend modules for Role-Based Access Control (RBAC), a Kanban-based ticketing system, and User Session Management supporting 500+ concurrent users without degradation.
- Wrote MySQL JOIN and aggregation queries to compute sales statistics and enrich records with product data for dashboard APIs.
- Modernized a legacy jQuery/JavaScript codebase to React 16+ with Hooks, Redux Toolkit, and TypeScript — improved overall frontend performance by 40% and significantly reduced bundle size.
- Designed and implemented a scalable design system of reusable atomic components in collaboration with Figma designs, cutting UI development time for new features by 35% and ensuring visual consistency.
- Fixed an unresponsive, data-heavy screen rendering thousands of DOM elements at once by implementing virtual list rendering (windowing) using react-window to display only visible DOM rows, drastically improving scroll performance and initial load times.
- Developed interactive KPI dashboards using Nivo Charts and optimized API calls with Intersection Observer-based lazy fetching so chart data loads only when entering the viewport, removing unnecessary network requests on page load.
- Integrated Sentry error monitoring with custom alerting workflows, reducing Mean Time to Detection (MTTD) for critical bugs by 50%.
- Championed Test-Driven Development (TDD) with Jest across the team, reducing regression issues by 35%.
- Served as a core code reviewer and frontend subject matter expert, improving code quality and architectural consistency across the team.

### Junior Software Engineer / Frontend Engineer | Lucent Innovation
- **Duration:** Aug 2020 – Jun 2021
- **Location:** Ahmedabad, India (Remote)
- **Technologies:** JavaScript, Node.js, Express.js, React, jQuery, SCSS, Material-UI, CSS Media Queries
- Developed RESTful CRUD APIs with Node.js and Express.js to create, track, and update e-commerce orders (from backend resume).
- Raised e-commerce Lighthouse scores from 55 to 80+ and improved Core Web Vitals through code splitting, lazy loading, and asset optimization.
- Reduced redundant network calls significantly with memoization and client-side caching strategies for API responses.
- Implemented responsive, mobile-first UIs using CSS Media Queries along with debounced search, throttled infinite scroll, and skeleton loading states — improving perceived performance and user retention.
- Improved cross-browser compatibility across Chrome, Firefox, Safari, and Edge, ensuring consistent UI rendering and performance.

## Projects

### User Productivity Chrome Extension (2024)
- **Role:** Creator / Developer
- **Technologies:** TypeScript, Chrome Extension API, React
- **Description:** Built a browser extension tracking per-domain time-on-site with granular analytics, leveraging Chrome's background service worker and storage APIs to persist session data and surface productivity insights in a React-based popup UI.
- **Impact:** Delivered granular per-domain activity analytics and enriched user productivity monitoring features.

### AI Resume Chatbot Portfolio — Rahul.AI (2025–2026)
- **Role:** Full Stack & AI Engineer
- **Link:** https://github.com/Rahul1907
- **Technologies:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Radix UI, Lucide React, Web Speech API, FastAPI, Python, Pydantic v2, Uvicorn, httpx, Server-Sent Events (SSE), ReportLab, PyMuPDF, NVIDIA Integrate API (Nemotron), Groq, Google Gemini, OpenAI API, Google Stitch, pytest, Docker, Render, Vercel
- **Description:** Built a database-free, full-stack AI resume chatbot and interactive portfolio powered by a single auto-reloading Markdown source of truth (`master_profile.md`). Features a dual-polarity (Night/Light Mode) UI designed via Google Stitch with a custom neon `R` logo and animated neural trace, real-time SSE token streaming chat with browser voice dictation, deterministic portfolio views (`/about`, `/projects`, `/skills`, `/experience`, `/contact`) requiring zero LLM calls on page load, a Job Description Analyzer supporting pasted text, public URLs (with SSRF protection), and PDF uploads (PyMuPDF), and a role-specific ATS-friendly Resume Builder generating downloadable PDFs via ReportLab. Implements full-context grounding (~3k tokens, intentionally avoiding unnecessary vector RAG overhead), XML-delimited prompt separation, strict anti-hallucination guardrails, Pydantic v2 structured JSON outputs, thinking-model `<think>` tag stripping across SSE chunk boundaries, conditional prompt chaining (auto-building a tailored PDF when JD match score >= 75%), stateless multi-turn conversation memory, configurable multi-provider LLM routing (NVIDIA via pure-Python `httpx`, plus Groq, Gemini, and OpenAI), and offline pytest unit tests.
- **Impact:** Delivers grounded, instant conversational answers, calibrated role-fit analysis, and tailored ATS PDF downloads from a single maintainable file — deployed as a non-root Docker container on Render (FastAPI) and on Vercel (Next.js).

### Portfolio Website (2025)
- **Role:** Designer & Developer
- **Link:** https://therahulyoudontknow.vercel.app
- **Technologies:** Next.js, TypeScript, Tailwind CSS, Vercel
- **Description:** Designed and built a personal portfolio website from scratch featuring bold editorial design, animated sections, and responsive layout. Deployed on Vercel with Next.js static export.
- **Impact:** Showcases full-stack engineering background cleanly across desktop and mobile.

## Achievements
- **Cut peak server CPU from 90% to 30%:** Re-architected synchronous Puppeteer PDF generation into an asynchronous AWS SQS pipeline monitored via CloudWatch.
- **Eliminated 60% of manual sales operations:** Built automated lead and deal management workflows using React-Flow visual pipelines.
- **Reduced Mean Time to Detection (MTTD) by 50%:** Integrated Sentry error monitoring with custom alerting workflows.
- **Reduced production bugs by 40% through TDD:** Achieved 90%+ unit and integration test coverage with Jest and React Testing Library.
- **Improved frontend performance by 40%:** Migrated a legacy jQuery codebase to React 16+, Hooks, Redux Toolkit, and TypeScript.
- **Reduced regression issues by 35%:** Championed TDD with Jest across Magenta Connect.
- **Cut UI development time by 35%:** Built a scalable atomic design system aligned with Figma designs.
- **Reduced GraphQL over-fetching by 30%:** Introduced Apollo Server GraphQL API.
- **Real-time analytics under 200 ms latency:** Built a real-time analytics platform (from fullstack resume summary).
- **Lighthouse 55 → 80+ and 85+ on Next.js apps:** Optimized Core Web Vitals (LCP <2.5s, CLS <0.1) across Lucent Innovation e-commerce and AppVentory Next.js apps.

## Education

### MSc (Information Technology) | DA-IICT, Gandhinagar, India
- **Duration:** Jul 2018 – May 2020

### Bachelor of Computer Applications (BCA) | Gujarat University, Ahmedabad, India
- **Duration:** Jul 2015 – May 2018

## Notes & Discrepancies Preserved From Source Resumes
- **Source PDFs combined:** `backend_resume.pdf`, `frontend_resume.pdf`, `fullstack_resume.pdf`.
- **Lucent Innovation title:** Listed as `Junior Software Engineer` in `backend_resume.pdf` and `Frontend Engineer` in `frontend_resume.pdf` / `fullstack_resume.pdf`.
- **AppVentory end date:** Listed as `Aug 2026` in all three PDFs (recorded as stated; update here if needed).
- **Lighthouse scores:** `55 to 80+` refers specifically to Lucent Innovation e-commerce optimization; `85+` (LCP <2.5s, CLS <0.1) refers to Next.js applications at AppVentory. `frontend_resume.pdf` summary summarizes across both as `55 to 85+`.
- **Phone spacing:** Appears as `+91 79841 37059` (backend/fullstack) and `+91 7984 137059` (frontend) — same number.
- **Unlisted topics:** Add notes here for anything not yet covered in your PDFs (for example, idempotency implementations, specific PostgreSQL projects, or Kubernetes experience) so the chatbot answers with complete accuracy.
