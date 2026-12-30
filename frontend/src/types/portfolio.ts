/** Shared TypeScript contracts for Rahul Khanchandani's portfolio & backend API. */

export interface SourceReference {
  source_file: string;
  page_number?: number;
  excerpt?: string;
  claim_path?: string;
}

export interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  duration: string;
  location?: string | null;
  achievements: string[];
  technologies?: string[];
  source_refs?: SourceReference[];
}

export interface SkillGroup {
  category:
    | "Frontend"
    | "Backend"
    | "Databases"
    | "Cloud and DevOps"
    | "Testing and tools"
    | string;
  skills: string[];
  isPlaceholder?: boolean;
}

export interface ProjectItem {
  id: string;
  name: string;
  role?: string | null;
  description: string;
  technologies: string[];
  impact: string;
  url?: string | null;
  source_refs?: SourceReference[];
  isPlaceholder?: boolean;
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  field_of_study?: string | null;
  duration: string;
  details?: string[];
}

export interface ProfileConflict {
  id: string;
  field_or_entity: string;
  description: string;
  values: Array<{
    value: string;
    source_file: string;
    page_number: number;
  }>;
}

export interface ProfileSummary {
  name: string;
  title: string;
  introduction: string;
  location?: string | null;
  email?: string | null;
  phone?: string | null;
  links?: Array<{ label: string; url: string }>;
}

export interface PortfolioData {
  profile: ProfileSummary;
  experience: ExperienceItem[];
  skills: SkillGroup[];
  projects: ProjectItem[];
  education?: EducationItem[];
  conflicts?: ProfileConflict[];
  sourceFiles?: string[];
  generatedAt?: string | null;
  isPlaceholder: boolean;
}

export interface HealthStatus {
  status: string;
  knowledgeBaseReady?: boolean;
  generatedAt?: string | null;
}

/* -------------------------------------------------------------------------- */
/* AI Resume Chatbot (always uses the single consolidated knowledge base)     */
/* -------------------------------------------------------------------------- */

export interface ConversationTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatMessageItem extends ConversationTurn {
  id: string;
  timestamp: string;
  evidence?: string[];
  sources?: SourceReference[];
  resumeRoleRequest?: string | null;
  isStreaming?: boolean;
  error?: boolean;
}

export interface ChatApiRequest {
  message: string;
  conversation_history: ConversationTurn[];
}

export interface ChatApiResponse {
  reply: string;
  evidence?: string[];
  sources?: SourceReference[];
  sources_used?: string[];
  knowledge_base_generated_at?: string;
  resume_role_request?: string | null;
}

/* -------------------------------------------------------------------------- */
/* Job Description Analyzer                                                   */
/* -------------------------------------------------------------------------- */

export interface ResumeVariantComparison {
  resume_name: string;
  match_score: number;
  strengths: string[];
  gaps: string[];
  notes?: string;
}

export interface RelevantItemMatch {
  title: string;
  type: "experience" | "project";
  relevance: string;
}

export interface JobAnalysisResult {
  overall_match_score: number;
  summary?: string;
  matching_skills: string[];
  partial_matches: string[];
  missing_or_unverified: string[];
  relevant_experience_and_projects: RelevantItemMatch[];
  improvement_suggestions: string[];
  resume_comparisons?: ResumeVariantComparison[];
  source_title?: string;
  analysis_id?: string | null;
  suggested_role_title?: string | null;
  auto_resume_threshold?: number;
  auto_generate_eligible?: boolean;
}

export interface TailoredResume {
  full_name: string;
  headline: string;
  location?: string | null;
  email?: string | null;
  phone?: string | null;
  links: Array<{ label: string; url: string }>;
  summary: string;
  skills: Array<{ category: string; items: string[] }>;
  experience: Array<{
    title: string;
    company: string;
    location?: string | null;
    duration: string;
    bullets: string[];
    technologies: string[];
  }>;
  projects: Array<{
    name: string;
    role?: string | null;
    url?: string | null;
    description: string;
    impact: string;
    technologies: string[];
  }>;
  achievements: string[];
  education: Array<{
    degree: string;
    institution: string;
    duration: string;
    details: string[];
  }>;
  omitted_requirements: string[];
}

export interface GenerateResumeResponse {
  resume_id: string;
  filename: string;
  download_url: string;
  target_role: string;
  tailored_resume: TailoredResume;
  source_mode: string;
}

export type AnalyzeInputMode = "text" | "url" | "pdf";
