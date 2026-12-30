/**
 * Typed API service layer for the FastAPI backend.
 *
 * Uses `NEXT_PUBLIC_API_BASE_URL` from `.env.local` (or Vercel Environment Variables). All resume consolidation
 * and AI reasoning stay exclusively on the backend.
 */

import type {
  ChatApiRequest,
  ChatApiResponse,
  ConversationTurn,
  GenerateResumeResponse,
  HealthStatus,
  JobAnalysisResult,
  PortfolioData,
  ProjectItem,
  RelevantItemMatch,
  ResumeVariantComparison,
  SkillGroup,
  SourceReference,
} from "@/types/portfolio";
import { PLACEHOLDER_PORTFOLIO } from "@/lib/placeholder-data";

const DEV_API_BASE_URL = "http://localhost:8000";
const REQUEST_TIMEOUT_MS = 60_000;

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (configured && configured.length > 0) {
    return configured.replace(/\/+$/, "");
  }
  if (process.env.NODE_ENV !== "production") {
    return DEV_API_BASE_URL;
  }
  return "";
}

function buildApiUrl(path: string): string {
  const base = getApiBaseUrl();
  if (!base) {
    throw new ApiError(
      "NEXT_PUBLIC_API_BASE_URL is not configured in this environment. Set it in Vercel Environment Variables and redeploy."
    );
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new ApiError("Request timed out while waiting for the backend API.");
    }
    throw new ApiError(
      "Could not reach the backend API. Check NEXT_PUBLIC_API_BASE_URL and ensure the server is running."
    );
  } finally {
    clearTimeout(timer);
  }
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string") return data.detail;
    if (typeof data?.message === "string") return data.message;
    if (typeof data?.error === "string") return data.error;
    if (Array.isArray(data?.detail) && data.detail.length > 0) {
      const first = data.detail[0];
      if (typeof first?.msg === "string") return first.msg;
    }
  } catch {
    // Non-JSON error body; fall through to status text.
  }
  return `Request failed with status ${response.status}${response.statusText ? ` (${response.statusText})` : ""}.`;
}

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = buildApiUrl(path);
  const response = await fetchWithTimeout(url, options);
  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status);
  }
  return (await response.json()) as T;
}

/* -------------------------------------------------------------------------- */
/* Normalization helpers (defensive against minor backend schema variations)  */
/* -------------------------------------------------------------------------- */

const REQUIRED_SKILL_CATEGORIES = [
  "Frontend",
  "Backend",
  "Databases",
  "Cloud and DevOps",
  "Testing and tools",
] as const;

function normalizeSourceRefs(raw: unknown): SourceReference[] {
  if (!Array.isArray(raw)) return [];
  const refs: SourceReference[] = [];
  for (const item of raw) {
    if (typeof item === "string" && item.trim()) {
      refs.push({ source_file: item.trim() });
    } else if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      const sourceFile = String(obj.source_file ?? obj.file ?? obj.source ?? "").trim();
      if (!sourceFile) continue;
      refs.push({
        source_file: sourceFile,
        page_number: typeof obj.page_number === "number" ? obj.page_number : undefined,
        excerpt: typeof obj.excerpt === "string" ? obj.excerpt : undefined,
        claim_path: typeof obj.claim_path === "string" ? obj.claim_path : undefined,
      });
    }
  }
  return refs;
}

function formatDateRange(start?: unknown, end?: unknown): string {
  const s = typeof start === "string" ? start.trim() : "";
  const e = typeof end === "string" ? end.trim() : "";
  if (s && e) return `${s} – ${e}`;
  if (s) return `${s} – Present`;
  if (e) return e;
  return "Dates not specified";
}

function mapSkillCategory(rawCategory: string): string {
  const lower = rawCategory.toLowerCase();
  if (lower.includes("front") || lower === "ui") return "Frontend";
  if (lower.includes("back") || lower.includes("api") || lower.includes("server")) {
    return "Backend";
  }
  if (lower.includes("data") || lower.includes("sql") || lower.includes("storage")) {
    return "Databases";
  }
  if (lower.includes("cloud") || lower.includes("devops") || lower.includes("infra")) {
    return "Cloud and DevOps";
  }
  if (lower.includes("test") || lower.includes("tool") || lower.includes("qa")) {
    return "Testing and tools";
  }
  return rawCategory;
}

function normalizeResumePayload(raw: Record<string, unknown>): PortfolioData {
  const profileObj = (raw.profile ?? {}) as Record<string, unknown>;

  const experienceRaw = Array.isArray(raw.experience) ? raw.experience : [];
  const experience = experienceRaw.map((entry, idx) => {
    const obj = (entry ?? {}) as Record<string, unknown>;
    const respRaw = obj.achievements ?? obj.responsibilities ?? [];
    const achievements = Array.isArray(respRaw)
      ? respRaw
          .map((item) => {
            if (typeof item === "string") return item.trim();
            if (item && typeof item === "object") {
              return String((item as Record<string, unknown>).text ?? "").trim();
            }
            return "";
          })
          .filter(Boolean)
      : [];

    const duration =
      typeof obj.duration === "string" && obj.duration.trim()
        ? obj.duration.trim()
        : formatDateRange(obj.start_date, obj.end_date);

    return {
      id: String(obj.id ?? `exp-${idx + 1}`),
      company: String(obj.company ?? "Company unspecified"),
      role: String(obj.role ?? obj.title ?? "Role unspecified"),
      duration,
      location: typeof obj.location === "string" ? obj.location : null,
      achievements,
      technologies: Array.isArray(obj.technologies)
        ? obj.technologies.map(String).filter(Boolean)
        : [],
      source_refs: normalizeSourceRefs(obj.source_refs),
    };
  });

  // Group skills into the 5 canonical portfolio buckets.
  const bucketMap = new Map<string, string[]>();
  for (const cat of REQUIRED_SKILL_CATEGORIES) {
    bucketMap.set(cat, []);
  }
  const addSkill = (category: string, skill: string) => {
    const target = mapSkillCategory(category);
    const cleaned = skill.trim();
    if (!cleaned) return;
    const list = bucketMap.get(target) ?? [];
    if (!list.includes(cleaned)) {
      list.push(cleaned);
    }
    bucketMap.set(target, list);
  };

  if (Array.isArray(raw.skills)) {
    for (const entry of raw.skills) {
      if (entry && typeof entry === "object") {
        const obj = entry as Record<string, unknown>;
        const cat = String(obj.category ?? "Tools");
        const items = Array.isArray(obj.items)
          ? obj.items
          : Array.isArray(obj.skills)
            ? obj.skills
            : [];
        for (const item of items) {
          if (typeof item === "string") addSkill(cat, item);
          else if (item && typeof item === "object") {
            addSkill(cat, String((item as Record<string, unknown>).name ?? ""));
          }
        }
      }
    }
  } else if (raw.skills && typeof raw.skills === "object") {
    for (const [cat, items] of Object.entries(raw.skills as Record<string, unknown>)) {
      if (Array.isArray(items)) {
        for (const item of items) {
          if (typeof item === "string") addSkill(cat, item);
        }
      }
    }
  }

  const skills: SkillGroup[] = Array.from(bucketMap.entries())
    .filter(([cat, list]) =>
      (REQUIRED_SKILL_CATEGORIES as readonly string[]).includes(cat) || list.length > 0
    )
    .map(([category, list]) => ({
      category,
      skills: list,
      isPlaceholder: list.length === 0,
    }));

  const projectsRaw = Array.isArray(raw.projects) ? raw.projects : [];
  const projects: ProjectItem[] = projectsRaw.map((entry, idx) => {
    const obj = (entry ?? {}) as Record<string, unknown>;
    const highlightsRaw = Array.isArray(obj.highlights) ? obj.highlights : [];
    const highlights = highlightsRaw
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object") {
          return String((item as Record<string, unknown>).text ?? "").trim();
        }
        return "";
      })
      .filter(Boolean);

    const impact =
      typeof obj.impact === "string" && obj.impact.trim()
        ? obj.impact.trim()
        : highlights.join(" ") || "Impact details not specified in consolidated resume.";

    return {
      id: String(obj.id ?? `proj-${idx + 1}`),
      name: String(obj.name ?? "Untitled Project"),
      role: typeof obj.role === "string" ? obj.role : null,
      description: String(obj.description ?? ""),
      technologies: Array.isArray(obj.technologies)
        ? obj.technologies.map(String).filter(Boolean)
        : [],
      impact,
      url: typeof obj.url === "string" ? obj.url : null,
      source_refs: normalizeSourceRefs(obj.source_refs),
    };
  });

  const rawSources = Array.isArray(raw.raw_sources)
    ? raw.raw_sources
        .map((doc) =>
          doc && typeof doc === "object"
            ? String((doc as Record<string, unknown>).source_file ?? "").trim()
            : ""
        )
        .filter(Boolean)
    : undefined;

  const educationRaw = Array.isArray(raw.education) ? raw.education : [];
  const education = educationRaw.map((entry, idx) => {
    const obj = (entry ?? {}) as Record<string, unknown>;
    return {
      id: String(obj.id ?? `edu-${idx + 1}`),
      institution: String(obj.institution ?? "Institution unspecified"),
      degree: String(obj.degree ?? "Degree unspecified"),
      field_of_study:
        typeof obj.field_of_study === "string" ? obj.field_of_study : null,
      duration:
        typeof obj.duration === "string" && obj.duration.trim()
          ? obj.duration.trim()
          : formatDateRange(obj.start_date, obj.end_date),
      details: Array.isArray(obj.details)
        ? obj.details.map(String).filter(Boolean)
        : [],
    };
  });

  const conflictsRaw = Array.isArray(raw.conflicts) ? raw.conflicts : [];
  const conflicts = conflictsRaw
    .filter((c): c is Record<string, unknown> => !!c && typeof c === "object")
    .map((c, idx) => ({
      id: String(c.id ?? `conflict-${idx + 1}`),
      field_or_entity: String(c.field_or_entity ?? "Profile detail"),
      description: String(c.description ?? ""),
      values: Array.isArray(c.values)
        ? c.values
            .filter((v): v is Record<string, unknown> => !!v && typeof v === "object")
            .map((v) => ({
              value: String(v.value ?? ""),
              source_file: String(v.source_file ?? ""),
              page_number: typeof v.page_number === "number" ? v.page_number : 1,
            }))
        : [],
    }));

  return {
    isPlaceholder: false,
    generatedAt: typeof raw.generated_at === "string" ? raw.generated_at : null,
    sourceFiles: rawSources,
    education,
    conflicts,
    profile: {
      name:
        typeof profileObj.full_name === "string" && profileObj.full_name.trim()
          ? profileObj.full_name.trim()
          : typeof profileObj.name === "string" && profileObj.name.trim()
            ? profileObj.name.trim()
            : PLACEHOLDER_PORTFOLIO.profile.name,
      title:
        typeof profileObj.headline === "string" && profileObj.headline.trim()
          ? profileObj.headline.trim()
          : typeof profileObj.title === "string" && profileObj.title.trim()
            ? profileObj.title.trim()
            : PLACEHOLDER_PORTFOLIO.profile.title,
      introduction:
        typeof profileObj.summary === "string" && profileObj.summary.trim()
          ? profileObj.summary.trim()
          : PLACEHOLDER_PORTFOLIO.profile.introduction,
      location: typeof profileObj.location === "string" ? profileObj.location : null,
      email: typeof profileObj.email === "string" ? profileObj.email : null,
      phone: typeof profileObj.phone === "string" ? profileObj.phone : null,
      links: Array.isArray(profileObj.links)
        ? profileObj.links
            .filter((l): l is Record<string, unknown> => !!l && typeof l === "object")
            .map((l) => ({
              label: String(l.label ?? "Link"),
              url: String(l.url ?? ""),
            }))
            .filter((l) => l.url)
        : [],
    },
    experience: experience.length > 0 ? experience : PLACEHOLDER_PORTFOLIO.experience,
    skills,
    projects: projects.length > 0 ? projects : PLACEHOLDER_PORTFOLIO.projects,
  };
}

function normalizeStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === "string") return item.trim();
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        return String(obj.requirement ?? obj.skill ?? obj.text ?? obj.name ?? "").trim();
      }
      return "";
    })
    .filter(Boolean);
}

function normalizeAnalysisPayload(raw: Record<string, unknown>): JobAnalysisResult {
  const scoreValue = Number(
    raw.overall_match_score ?? raw.match_score ?? raw.score ?? 0
  );
  const clampedScore = Number.isFinite(scoreValue)
    ? Math.max(0, Math.min(100, Math.round(scoreValue)))
    : 0;

  const relevantRaw = raw.relevant_experience_and_projects ?? raw.relevant_items ?? [];
  const relevant: RelevantItemMatch[] = Array.isArray(relevantRaw)
    ? relevantRaw
        .map((item) => {
          if (typeof item === "string") {
            return { title: item, type: "experience" as const, relevance: "" };
          }
          if (item && typeof item === "object") {
            const obj = item as Record<string, unknown>;
            const typeVal = String(obj.type ?? "experience").toLowerCase();
            return {
              title: String(obj.title ?? obj.name ?? "Relevant item"),
              type: typeVal === "project" ? ("project" as const) : ("experience" as const),
              relevance: String(obj.relevance ?? obj.reason ?? obj.description ?? ""),
            };
          }
          return null;
        })
        .filter((x): x is RelevantItemMatch => x !== null)
    : [];

  const comparisonsRaw = raw.resume_comparisons ?? raw.variant_comparisons;
  const resumeComparisons: ResumeVariantComparison[] | undefined = Array.isArray(
    comparisonsRaw
  )
    ? comparisonsRaw
        .filter((c): c is Record<string, unknown> => !!c && typeof c === "object")
        .map((c) => {
          const val = Number(c.match_score ?? c.score ?? 0);
          return {
            resume_name: String(c.resume_name ?? c.name ?? "Resume"),
            match_score: Number.isFinite(val)
              ? Math.max(0, Math.min(100, Math.round(val)))
              : 0,
            strengths: normalizeStringList(c.strengths),
            gaps: normalizeStringList(c.gaps),
            notes: typeof c.notes === "string" ? c.notes : undefined,
          };
        })
    : undefined;

  return {
    overall_match_score: clampedScore,
    summary: typeof raw.summary === "string" ? raw.summary : undefined,
    matching_skills: normalizeStringList(raw.matching_skills),
    partial_matches: normalizeStringList(
      raw.partial_matches ?? raw.partially_matching_requirements
    ),
    missing_or_unverified: normalizeStringList(
      raw.missing_or_unverified ?? raw.missing_requirements
    ),
    relevant_experience_and_projects: relevant,
    improvement_suggestions: normalizeStringList(
      raw.improvement_suggestions ?? raw.suggestions
    ),
    resume_comparisons: resumeComparisons,
    source_title: typeof raw.source_title === "string" ? raw.source_title : undefined,
    analysis_id: typeof raw.analysis_id === "string" ? raw.analysis_id : null,
    suggested_role_title:
      typeof raw.suggested_role_title === "string"
        ? raw.suggested_role_title
        : null,
    auto_resume_threshold:
      typeof raw.auto_resume_threshold === "number"
        ? raw.auto_resume_threshold
        : 75,
    auto_generate_eligible: Boolean(raw.auto_generate_eligible),
  };
}

/* -------------------------------------------------------------------------- */
/* Public API methods matching the exact backend contract                     */
/* -------------------------------------------------------------------------- */

export async function checkHealth(): Promise<HealthStatus> {
  const data = await requestJson<Record<string, unknown>>("/api/v1/health", {
    method: "GET",
    cache: "no-store",
  });
  return {
    status: String(data.status ?? "ok"),
    knowledgeBaseReady:
      typeof data.knowledge_base_ready === "boolean"
        ? data.knowledge_base_ready
        : undefined,
    generatedAt: typeof data.generated_at === "string" ? data.generated_at : null,
  };
}

export async function fetchResume(): Promise<PortfolioData> {
  const data = await requestJson<Record<string, unknown>>("/api/v1/resume", {
    method: "GET",
    cache: "no-store",
  });
  return normalizeResumePayload(data);
}

export async function sendChatMessage(
  message: string,
  conversationHistory: ConversationTurn[]
): Promise<ChatApiResponse> {
  const payload: ChatApiRequest = {
    message,
    conversation_history: conversationHistory,
  };
  const data = await requestJson<Record<string, unknown>>("/api/v1/chat/message", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const sources = normalizeSourceRefs(data.sources ?? data.source_references);
  const sourcesUsed = Array.isArray(data.sources_used)
    ? data.sources_used.map(String).filter(Boolean)
    : undefined;

  return {
    reply: String(data.reply ?? data.answer ?? data.message ?? "").trim(),
    evidence: normalizeStringList(data.evidence),
    sources,
    sources_used: sourcesUsed,
    knowledge_base_generated_at:
      typeof data.knowledge_base_generated_at === "string"
        ? data.knowledge_base_generated_at
        : undefined,
    resume_role_request:
      typeof data.resume_role_request === "string" && data.resume_role_request.trim()
        ? data.resume_role_request.trim()
        : null,
  };
}

export interface StreamChatHandlers {
  onToken: (chunk: string) => void;
  onDone: (meta: {
    sources_used?: string[];
    knowledge_base_generated_at?: string;
    resume_role_request?: string | null;
  }) => void;
}

/**
 * Consume Server-Sent Events (`text/event-stream`) from `POST /api/v1/chat/stream`.
 * Throws `ApiError` if the endpoint fails or emits an error event.
 */
export async function streamChatMessage(
  message: string,
  conversationHistory: ConversationTurn[],
  handlers: StreamChatHandlers
): Promise<void> {
  const payload: ChatApiRequest = {
    message,
    conversation_history: conversationHistory,
  };
  const response = await fetchWithTimeout(
    buildApiUrl("/api/v1/chat/stream"),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(payload),
    },
    120_000
  );

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status);
  }
  if (!response.body) {
    throw new ApiError("Streaming is not supported by this browser response.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let receivedDone = false;

  const handleEventLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line.startsWith("data:")) return;
    const jsonText = line.slice(5).trim();
    if (!jsonText) return;

    let event: Record<string, unknown>;
    try {
      event = JSON.parse(jsonText) as Record<string, unknown>;
    } catch {
      return;
    }

    if (event.type === "token" && typeof event.text === "string") {
      handlers.onToken(event.text);
    } else if (event.type === "error") {
      throw new ApiError(
        typeof event.message === "string"
          ? event.message
          : "Streaming response failed."
      );
    } else if (event.type === "done") {
      receivedDone = true;
      handlers.onDone({
        sources_used: Array.isArray(event.sources_used)
          ? event.sources_used.map(String).filter(Boolean)
          : undefined,
        knowledge_base_generated_at:
          typeof event.knowledge_base_generated_at === "string"
            ? event.knowledge_base_generated_at
            : undefined,
        resume_role_request:
          typeof event.resume_role_request === "string" &&
          event.resume_role_request.trim()
            ? event.resume_role_request.trim()
            : null,
      });
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop() ?? "";
      for (const block of parts) {
        for (const line of block.split(/\r?\n/)) {
          handleEventLine(line);
        }
      }
    }

    // Flush any remaining trailing SSE line.
    if (buffer.trim()) {
      for (const line of buffer.split(/\r?\n/)) {
        handleEventLine(line);
      }
    }

    if (!receivedDone) {
      handlers.onDone({});
    }
  } finally {
    reader.releaseLock();
  }
}

export async function analyzeJobText(
  jobDescription: string,
  includeResumeComparison: boolean
): Promise<JobAnalysisResult> {
  const data = await requestJson<Record<string, unknown>>("/api/v1/analyze/text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      job_description: jobDescription,
      include_resume_comparison: includeResumeComparison,
    }),
  });
  return normalizeAnalysisPayload(data);
}

export async function analyzeJobUrl(
  url: string,
  includeResumeComparison: boolean
): Promise<JobAnalysisResult> {
  const data = await requestJson<Record<string, unknown>>("/api/v1/analyze/url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url,
      include_resume_comparison: includeResumeComparison,
    }),
  });
  return normalizeAnalysisPayload(data);
}

export async function analyzeJobPdf(
  file: File,
  includeResumeComparison: boolean
): Promise<JobAnalysisResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("include_resume_comparison", String(includeResumeComparison));

  const data = await requestJson<Record<string, unknown>>("/api/v1/analyze/pdf", {
    method: "POST",
    body: formData,
  });
  return normalizeAnalysisPayload(data);
}

export async function generateTailoredResume(params: {
  target_role: string;
  job_description?: string;
  analysis_id?: string | null;
}): Promise<GenerateResumeResponse> {
  return requestJson<GenerateResumeResponse>("/api/v1/resume/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      target_role: params.target_role,
      job_description: params.job_description || undefined,
      analysis_id: params.analysis_id || undefined,
    }),
  });
}

export function getResumeDownloadUrl(downloadPath: string): string {
  if (downloadPath.startsWith("http://") || downloadPath.startsWith("https://")) {
    return downloadPath;
  }
  const base = getApiBaseUrl();
  const normalized = downloadPath.startsWith("/") ? downloadPath : `/${downloadPath}`;
  return base ? `${base}${normalized}` : normalized;
}
