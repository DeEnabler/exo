export type Importance = "important" | "not-important";
export type Urgency = "urgent" | "not-urgent";
export type KanbanStatus = "not-started" | "in-progress" | "done";
export type GoalType = "long-term" | "medium-term";
export type GoalStatus = "not-started" | "in-progress" | "completed";
export type ProjectStatus = "active" | "paused" | "completed" | "archived";
// AgentRole is now a string validated against the agent registry at runtime.
// Built-in roles are kept as a type for backward compatibility.
export type BuiltInAgentRole = "me" | "researcher" | "developer" | "marketer" | "business-analyst";
export type AgentRole = string;

// Legacy constant kept for backward compat — UI should prefer dynamic agents from API.
export const AGENT_ROLES: { id: BuiltInAgentRole; label: string; icon: string; description: string }[] = [
  { id: "me", label: "Me", icon: "User", description: "Tasks I do myself" },
  { id: "researcher", label: "Researcher", icon: "Search", description: "Market research, analysis, evaluation" },
  { id: "developer", label: "Developer", icon: "Code", description: "Implementation, bug fixes, testing" },
  { id: "marketer", label: "Marketer", icon: "Megaphone", description: "Copy, growth strategy, content" },
  { id: "business-analyst", label: "Business Analyst", icon: "BarChart3", description: "Strategy, planning, prioritization" },
];

// ─── Agent Definition (dynamic registry) ──────────────────────────────────────

export type AgentStatus = "active" | "inactive";
export type ExoHarnessKind = "Basic" | "Rlm" | "TypeScript" | "Exo";

export interface AgentDefinition {
  id: string;
  name: string;
  icon: string;
  description: string;
  instructions: string;
  capabilities: string[];
  skillIds: string[];
  status: AgentStatus;
  // EXO executor config — mirrors AgentConfig in crates/exoharness config/executor.json.
  // When exoAgentId is set, these fields are synced to the real substrate via put_agent_config.
  exoAgentId?: string;
  harness?: ExoHarnessKind;
  typescriptModulePath?: string;
  model?: string;
  maxToolRoundTrips?: number;
  memoryInstruction?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentsFile {
  agents: AgentDefinition[];
}

// ─── Skill Definition (skills library) ────────────────────────────────────────

export interface SkillDefinition {
  id: string;
  name: string;
  description: string;
  content: string;
  agentIds: string[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SkillsLibraryFile {
  skills: SkillDefinition[];
}

// ─── AI Skills (slash commands) ───────────────────────────────────────────────

export interface SkillInfo {
  command: string;
  label: string;
  description: string;
  longDescription: string;
}

export const SKILLS: SkillInfo[] = [
  {
    command: "/standup",
    label: "Daily Standup",
    description: "Daily standup summary",
    longDescription: "Generates a standup report from git commits, in-progress tasks, inbox messages, and goal progress.",
  },
  {
    command: "/daily-plan",
    label: "Daily Plan",
    description: "Create daily plan",
    longDescription: "Creates a focused daily plan with top priorities, brain dump triage, pending decisions, and time blocks.",
  },
  {
    command: "/weekly-review",
    label: "Weekly Review",
    description: "Weekly review",
    longDescription: "Analyzes the week: tasks completed, goal progress, Eisenhower health, stale items, and next-week recommendations.",
  },
  {
    command: "/brainstorm",
    label: "Brainstorm",
    description: "Brainstorm ideas",
    longDescription: "Generates 10-15 creative ideas from multiple angles: technical, marketing, UX, business model, and partnerships.",
  },
  {
    command: "/research",
    label: "Research",
    description: "Research a topic",
    longDescription: "Researches a topic with web search, then saves structured findings to research/ with key insights and recommendations.",
  },
  {
    command: "/plan-feature",
    label: "Plan Feature",
    description: "Plan a feature",
    longDescription: "Breaks a feature into tasks with subtasks, estimates, dependencies, and creates a milestone with linked tasks.",
  },
  {
    command: "/ship-feature",
    label: "Ship Feature",
    description: "Ship a feature",
    longDescription: "Tests, lints, commits, updates task status, posts completion report to inbox, and logs activity.",
  },
  {
    command: "/pick-up-work",
    label: "Pick Up Work",
    description: "Check for new assignments",
    longDescription: "Checks inbox for new delegations, reviews pending tasks, and picks up the highest-priority unblocked work.",
  },
  {
    command: "/report",
    label: "Report",
    description: "Post a status report",
    longDescription: "Posts a status update or completion report to the inbox and logs the activity for the user to review.",
  },
  {
    command: "/orchestrate",
    label: "Orchestrate",
    description: "Run all agents",
    longDescription: "Meta-command that reads pending tasks, groups them by agent, and spawns sub-agents to execute work using their full personas and skills.",
  },
];

// ─── Daily Actions ────────────────────────────────────────────────────────────

export interface DailyAction {
  id: string;
  title: string;
  done: boolean;
  date: string;
}

// ─── Subtasks ─────────────────────────────────────────────────────────────────

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

// ─── Task Comments ───────────────────────────────────────────────────────────

export interface TaskComment {
  id: string;
  author: AgentRole | "system";
  content: string;
  createdAt: string;
}

// ─── Tasks ────────────────────────────────────────────────────────────────────

export interface Task {
  id: string;
  title: string;
  description: string;
  importance: Importance;
  urgency: Urgency;
  kanban: KanbanStatus;
  projectId: string | null;
  milestoneId: string | null;
  assignedTo: AgentRole | null;
  collaborators: string[];
  dailyActions: DailyAction[];
  subtasks: Subtask[];
  blockedBy: string[];
  estimatedMinutes: number | null;
  actualMinutes: number | null;
  acceptanceCriteria: string[];
  fieldTaskIds?: string[];
  comments: TaskComment[];
  tags: string[];
  notes: string;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  deletedAt: string | null;
}

export interface TasksFile {
  tasks: Task[];
}

// ─── Goals ────────────────────────────────────────────────────────────────────

export interface Goal {
  id: string;
  title: string;
  type: GoalType;
  timeframe: string;
  parentGoalId: string | null;
  projectId: string | null;
  status: GoalStatus;
  milestones: string[];
  tasks: string[];
  createdAt: string;
  deletedAt: string | null;
}

export interface GoalsFile {
  goals: Goal[];
}

// ─── Projects ─────────────────────────────────────────────────────────────────

export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  color: string;
  teamMembers: string[];
  createdAt: string;
  tags: string[];
  deletedAt: string | null;
}

export interface ProjectsFile {
  projects: Project[];
}

// ─── Brain Dump ───────────────────────────────────────────────────────────────

export interface BrainDumpEntry {
  id: string;
  content: string;
  capturedAt: string;
  processed: boolean;
  convertedTo: string | null;
  tags: string[];
}

export interface BrainDumpFile {
  entries: BrainDumpEntry[];
}

// ─── Activity Log ─────────────────────────────────────────────────────────────

export type EventType =
  | "task_created"
  | "task_updated"
  | "task_completed"
  | "task_delegated"
  | "task_failed"
  | "message_sent"
  | "decision_requested"
  | "decision_answered"
  | "brain_dump_triaged"
  | "milestone_completed"
  | "agent_checkin"
  | "field_task_completed"
  | "field_task_failed"
  | "field_task_approved"
  | "field_task_rejected";

export interface ActivityEvent {
  id: string;
  type: EventType;
  actor: AgentRole | "system";
  taskId: string | null;
  summary: string;
  details: string;
  timestamp: string;
}

export interface ActivityLogFile {
  events: ActivityEvent[];
}

// ─── Inbox ────────────────────────────────────────────────────────────────────

export type MessageType = "delegation" | "report" | "question" | "update" | "approval";
export type MessageStatus = "unread" | "read" | "archived";

export interface InboxMessage {
  id: string;
  from: AgentRole | "system";
  to: AgentRole;
  type: MessageType;
  taskId: string | null;
  subject: string;
  body: string;
  status: MessageStatus;
  createdAt: string;
  readAt: string | null;
}

export interface InboxFile {
  messages: InboxMessage[];
}

// ─── Decisions ────────────────────────────────────────────────────────────────

export type DecisionStatus = "pending" | "answered";

export interface DecisionItem {
  id: string;
  requestedBy: AgentRole | "system";
  taskId: string | null;
  question: string;
  options: string[];
  context: string;
  status: DecisionStatus;
  answer: string | null;
  answeredAt: string | null;
  createdAt: string;
}

export interface DecisionsFile {
  decisions: DecisionItem[];
}

// ─── Active Runs (task execution tracking) ───────────────────────────────────

export type RunStatus = "running" | "completed" | "failed" | "timeout" | "stopped";

export interface ActiveRun {
  id: string;
  taskId: string;
  agentId: string;
  projectId: string | null;
  missionId: string | null;
  pid: number;
  status: RunStatus;
  startedAt: string;
  completedAt: string | null;
  exitCode: number | null;
  error: string | null;
  costUsd: number | null;
  numTurns: number | null;
  continuationIndex: number;
}

export interface ActiveRunsFile {
  runs: ActiveRun[];
}

// ─── Project Runs (continuous project execution) ────────────────────────────

export type ProjectRunStatus = "running" | "completed" | "stopped" | "stalled";

export interface ProjectRunTaskEntry {
  taskId: string;
  taskTitle: string;
  agentId: string;
  status: "completed" | "failed" | "timeout" | "stopped";
  startedAt: string;
  completedAt: string;
  summary: string;
  attempt: number;
}

export interface LoopDetectionState {
  taskAttempts: Record<string, number>;
  taskErrors: Record<string, string[]>;
}

export interface ProjectRun {
  id: string;
  projectId: string;
  status: ProjectRunStatus;
  startedAt: string;
  stoppedAt: string | null;
  completedAt: string | null;
  lastTaskCompletedAt: string | null;
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  skippedTasks: number;
  taskHistory: ProjectRunTaskEntry[];
  loopDetection: LoopDetectionState;
}

export interface ProjectRunsFile {
  missions: ProjectRun[];
}

// ─── Eisenhower quadrant helpers ──────────────────────────────────────────────

export type EisenhowerQuadrant =
  | "do"        // important + urgent
  | "schedule"  // important + not-urgent
  | "delegate"  // not-important + urgent
  | "eliminate"; // not-important + not-urgent

export function getQuadrant(task: Task): EisenhowerQuadrant {
  if (task.importance === "important" && task.urgency === "urgent") return "do";
  if (task.importance === "important" && task.urgency === "not-urgent") return "schedule";
  if (task.importance === "not-important" && task.urgency === "urgent") return "delegate";
  return "eliminate";
}

export function quadrantFromValues(importance: Importance, urgency: Urgency): EisenhowerQuadrant {
  if (importance === "important" && urgency === "urgent") return "do";
  if (importance === "important" && urgency === "not-urgent") return "schedule";
  if (importance === "not-important" && urgency === "urgent") return "delegate";
  return "eliminate";
}

export function valuesFromQuadrant(quadrant: EisenhowerQuadrant): { importance: Importance; urgency: Urgency } {
  switch (quadrant) {
    case "do": return { importance: "important", urgency: "urgent" };
    case "schedule": return { importance: "important", urgency: "not-urgent" };
    case "delegate": return { importance: "not-important", urgency: "urgent" };
    case "eliminate": return { importance: "not-important", urgency: "not-urgent" };
  }
}

// ─── Field Ops Types ─────────────────────────────────────────────────────────

export type AutonomyLevel = "approve-all" | "approve-high-risk" | "full-autonomy";
export type FieldMissionStatus = "active" | "paused" | "completed";
export type FieldTaskStatus = "draft" | "pending-approval" | "approved" | "executing" | "awaiting-signature" | "completed" | "failed" | "rejected";
export type FieldTaskType = "social-post" | "email-campaign" | "ad-campaign" | "payment" | "publish" | "design" | "crypto-transfer" | "custom";
export type ServiceRiskLevel = "high" | "medium" | "low";
export type ServiceAuthType = "oauth2" | "api-key" | "none";
export type ServiceStatus = "saved" | "connected" | "disconnected" | "error";

export interface FieldMission {
  id: string;
  title: string;
  description: string;
  status: FieldMissionStatus;
  autonomyLevel: AutonomyLevel;
  linkedProjectId: string | null;
  tasks: string[];
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface FieldMissionsFile {
  missions: FieldMission[];
}

export interface FieldTaskAttachment {
  id: string;
  filename: string;
  path: string;
  mimeType: string;
  size: number;
}

export interface FieldTask {
  id: string;
  missionId: string | null;
  title: string;
  description: string;
  type: FieldTaskType;
  serviceId: string | null;
  assignedTo: AgentRole | null;
  status: FieldTaskStatus;
  approvalRequired: boolean;
  payload: Record<string, unknown>;
  result: Record<string, unknown>;
  attachments: FieldTaskAttachment[];
  linkedTaskId: string | null;
  blockedBy: string[];
  rejectionFeedback: string | null;
  approvedBy: string | null;
  rejectedBy: string | null;
  scheduledFor?: string | null;
  createdAt: string;
  updatedAt: string;
  executedAt: string | null;
  completedAt: string | null;
}

export interface FieldTasksFile {
  tasks: FieldTask[];
}

export interface FieldTaskTemplate {
  id: string;
  name: string;
  description: string;
  type: FieldTaskType;
  serviceId: string | null;
  payload: Record<string, unknown>;  // Supports {{variable}} slots
  tags: string[];
  createdBy: string;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FieldTaskTemplatesFile {
  templates: FieldTaskTemplate[];
}

export interface FieldOpsService {
  id: string;
  name: string;
  mcpPackage: string;
  status: ServiceStatus;
  authType: ServiceAuthType;
  credentialId: string | null;
  riskLevel: ServiceRiskLevel;
  capabilities: string[];
  allowedAgents: string[];
  config: Record<string, unknown>;
  catalogId: string | null;
  installedAt: string;
  lastUsed: string | null;
}

export interface FieldOpsServicesFile {
  services: FieldOpsService[];
}

export interface FieldOpsCredential {
  id: string;
  serviceId: string;
  encryptedData: string;  // AES-256-GCM ciphertext (hex)
  iv: string;             // 12-byte IV (hex)
  authTag: string;        // 16-byte GCM auth tag (hex) — tamper detection
  createdAt: string;
  expiresAt: string | null;
}

export interface FieldOpsCredentialsFile {
  masterKeyHash: string | null;   // "scrypt:<salt_hex>:<hash_hex>" or legacy SHA-256
  masterKeySalt: string | null;   // hex 32-byte salt for encryption key derivation
  credentials: FieldOpsCredential[];
}

export type FieldOpsEventType =
  | "field_task_created"
  | "field_task_approved"
  | "field_task_rejected"
  | "field_task_executing"
  | "field_task_completed"
  | "field_task_failed"
  | "service_connected"
  | "service_disconnected"
  | "credential_added"
  | "credential_rotated"
  | "credential_accessed"
  | "credential_access_denied"
  | "vault_migrated"
  | "autonomy_changed"
  | "service_saved"
  | "service_activated"
  | "field_task_deleted"
  | "circuit_breaker_tripped"
  | "mission_created"
  | "mission_status_changed"
  | "mission_deleted"
  | "approval_config_changed";

export interface FieldOpsActivityEvent {
  id: string;
  type: FieldOpsEventType;
  actor: AgentRole | "system";
  taskId: string | null;
  serviceId: string | null;
  missionId: string | null;
  credentialId: string | null;
  metadata: Record<string, unknown> | null;
  summary: string;
  details: string;
  timestamp: string;
}

export interface FieldOpsActivityLogFile {
  events: FieldOpsActivityEvent[];
}

export interface ApprovalConfig {
  mode: AutonomyLevel;
  overrides: Record<string, AutonomyLevel>;
}

export interface ApprovalConfigFile {
  config: ApprovalConfig;
}

// ─── Safety Limits Types ────────────────────────────────────────────────────

export interface GlobalBudget {
  enabled: boolean;
  dailyBudgetUsd: number;
  weeklyBudgetUsd: number;
  monthlyBudgetUsd: number;
  pauseOnBreach: boolean;
}

export interface ServiceSpendLimit {
  maxPerTxUsd: number;
  dailyLimitUsd: number;
  approvedRecipients: string[];
  enabled: boolean;
}

export interface SpendLogEntry {
  serviceId: string;
  amountUsd: number;
  operation: string;
  taskId: string;
  timestamp: string;
}

export interface SafetyLimitsFile {
  global: GlobalBudget;
  services: Record<string, ServiceSpendLimit>;
  spendLog: SpendLogEntry[];
  updatedAt: string;
  updatedBy: string;
}

// ─── Service Catalog Types ──────────────────────────────────────────────────

export type ServiceCategory =
  | "social-media"
  | "email-communication"
  | "content-publishing"
  | "design-creative"
  | "ecommerce-payments"
  | "analytics-seo"
  | "crm-sales"
  | "project-management"
  | "cloud-hosting"
  | "file-storage"
  | "advertising"
  | "customer-support"
  | "scheduling"
  | "web-research"
  | "document-processing"
  | "ai-automation";

export interface ServiceConfigField {
  key: string;
  label: string;
  type: "text" | "password" | "url" | "select";
  required: boolean;
  placeholder?: string;
  helpText?: string;
  options?: string[];
}

export interface CatalogService {
  id: string;
  name: string;
  description: string;
  category: ServiceCategory;
  mcpPackage: string;
  authType: ServiceAuthType;
  riskLevel: ServiceRiskLevel;
  capabilities: string[];
  configFields: ServiceConfigField[];
  setupGuide: {
    steps: string[];
    docsUrl: string;
    estimatedMinutes: number;
    pricing: string;
  };
  icon: string;
  tags: string[];
}

export interface ServiceCatalogFile {
  version: string;
  lastUpdated: string;
  services: CatalogService[];
}

// Re-export financial types from adapter layer for convenience
export type { FinancialMetric, FinancialSnapshot } from "@/lib/adapters/types";

// ─── EXO Substrate Types ────────────────────────────────────────────────────
// Mirror crates/exoharness/src/types.rs and crates/executor/src/executor_types.rs.
// The UI is a control plane: these shapes match the wire protocol so a live
// exoharness process (EXO_HTTP_URL set) and the local mirror (data/exo/) are
// interchangeable.

export type Uuid7 = string; // timestamp-ordered, lex-sortable

export interface ExoAgentRecord {
  id: Uuid7;
  slug: string;
  name: string;
  createdAt: string;
}

export interface ExoAgentConfig {
  // self-mod target — put_agent_config writes this to config/executor.json
  instructions: string;
  harness: ExoHarnessKind;
  typescript?: { modulePath: string };
  model: string;
  maxToolRoundTrips: number;
  memoryInstruction?: string;
}

export type SandboxProvider =
  | "Daytona"
  | "E2b"
  | "Sprites"
  | "Vercel"
  | "AwsAgentCore"
  | "AppleContainer"
  | "Docker"
  | "External"
  | "LocalProcess";

export type SandboxScope = "Agent" | "Conversation" | "Turn";

export interface StoredSandbox {
  id: Uuid7;
  provider: SandboxProvider;
  image: string;
  effectiveImage?: string;
  scope: SandboxScope;
  ownerId: Uuid7;
  latestSnapshotId?: Uuid7;
  runningHandle?: string;
  createdAt: string;
}

export type SnapshotKind =
  | "DockerImageTar"
  | "DaytonaSnapshot"
  | "E2bSnapshot"
  | "SpritesSnapshot";

export interface StoredSnapshot {
  id: Uuid7;
  sandboxId: Uuid7;
  kind: SnapshotKind;
  createdAt: string;
  bytesSize?: number;
}

export interface ExoMessage {
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  toolCallId?: string;
  toolCalls?: Array<{ id: string; name: string; args: unknown }>;
}

export interface UsageRecord {
  inputTokens: number;
  outputTokens: number;
  cacheReadInputTokens?: number;
  cacheCreationInputTokens?: number;
}

export interface ToolRequest {
  name: string;
  args: unknown;
}

export interface ToolResult {
  ok: boolean;
  output: unknown;
  error?: string;
}

export type EventData =
  | { type: "conversation_created"; slug: string; name: string }
  | { type: "conversation_forked"; sourceConversationId: Uuid7; upToInclusive: Uuid7 | null }
  | { type: "session_started" }
  | { type: "session_ended" }
  | { type: "turn_started" }
  | { type: "turn_ended" }
  | { type: "messages"; messages: ExoMessage[]; responseId?: string; usage?: UsageRecord }
  | { type: "tool_requested"; toolCallId: string; responseId?: string; request: ToolRequest }
  | { type: "tool_result"; toolCallId: string; result: ToolResult }
  | { type: "artifact_written"; artifactId: string; path: string; version: number }
  | { type: "sandbox_created"; sandboxId: Uuid7; provider: SandboxProvider; image: string; scope: SandboxScope; ownerId: Uuid7 }
  | { type: "sandbox_started"; sandboxId: Uuid7; snapshotId?: Uuid7 }
  | { type: "sandbox_snapshotted"; sandboxId: Uuid7; snapshotId: Uuid7 }
  | { type: "sandbox_process_started"; sandboxId: Uuid7; pid: number }
  | { type: "sandbox_process_state_updated"; sandboxId: Uuid7; pid: number; status: string }
  | { type: "sandbox_process_event"; sandboxId: Uuid7; pid: number; kind: string; data: unknown }
  | { type: "error"; message: string }
  | { type: "custom"; eventType: string; payload: unknown };

export interface ExoEvent {
  id: Uuid7;
  conversationId: Uuid7;
  sessionId?: Uuid7;
  turnId?: Uuid7;
  createdAt: string;
  data: EventData;
}

export interface ConversationRecord {
  id: Uuid7;
  agentId: Uuid7;
  slug: string;
  name: string;
  latestEventId?: Uuid7;
  createdAt: string;
}

export type AdapterSourceKind =
  | "exochat"
  | "irc"
  | "whatsapp"
  | "signal"
  | "discord"
  | "slack"
  | "agent-cli"
  | "custom";

export interface AdapterRecord {
  id: string;
  agentId: Uuid7;
  conversationId: Uuid7;
  name: string;
  source: { kind: AdapterSourceKind; config: unknown };
  enabled: boolean;
  config: {
    adapterType: string;
    workerCommand: string[];
    initialization: unknown;
    secretEnv: Array<{ envVar: string; secretId: string }>;
  };
  lastConnectedAtMs?: number;
  lastError?: string;
}

export type ScheduledTaskSandboxMode = "Agent" | "Conversation" | "TaskFresh";

export interface ScheduledTaskLease {
  holder: string;
  expiresAtMs: number;
}

export interface ScheduledTaskRecord {
  id: string;
  agentId: Uuid7;
  conversationId: Uuid7;
  name: string;
  schedule: string; // "@every 10m" or "*/30 * * * *"
  sandboxMode: ScheduledTaskSandboxMode;
  setupCommand?: string[];
  command: string[];
  reportPrompt: string;
  maxOutputBytes: number;
  enabled: boolean;
  nextRunAtMs: number;
  lastRunAtMs?: number;
  lease?: ScheduledTaskLease;
}

export interface SecretMetadata {
  id: string;
  name: string;
  kind: "Key" | "Oauth";
  createdAt: string;
}

export type Binding =
  | { kind: "Env"; name: string; envVar: string; secretId?: string }
  | { kind: "Mcp"; name: string; serverUrl: string; secretId?: string }
  | { kind: "Llm"; name: string; model: string; baseUrl: string; secretId?: string }
  | { kind: "Sandbox"; name: string; config: unknown };

// ─── Lineage (derived from ConversationForked events) ────────────────────────

export type LineageNodeKind = "agent" | "conversation" | "fork";

export interface LineageNode {
  id: string;
  kind: LineageNodeKind;
  label: string;
  refId: string; // agent id / conversation id
  createdAt: string;
}

export interface LineageEdge {
  id: string;
  source: string;
  target: string;
  kind: "created" | "forked_from";
  upToInclusive?: Uuid7 | null;
}

export interface LineageGraph {
  nodes: LineageNode[];
  edges: LineageEdge[];
}

// ─── Event query helpers ────────────────────────────────────────────────────

export type EventKind =
  | "conversation_created"
  | "conversation_forked"
  | "session_started"
  | "session_ended"
  | "turn_started"
  | "turn_ended"
  | "messages"
  | "tool_requested"
  | "tool_result"
  | "artifact_written"
  | "sandbox_created"
  | "sandbox_started"
  | "sandbox_snapshotted"
  | "sandbox_process_started"
  | "sandbox_process_state_updated"
  | "sandbox_process_event"
  | "error"
  | "custom";

export interface EventQuery {
  afterExclusive?: Uuid7 | null;
  beforeExclusive?: Uuid7 | null;
  types?: EventKind[];
  limit?: number;
}

export interface GetEventsResult {
  events: ExoEvent[];
  hasMore: boolean;
}
