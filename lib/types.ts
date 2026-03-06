export type SupportedInteraction = "click" | "type" | "wait" | "none";
export type OtpMode = "demo" | "manual";
export type RunStatus =
  | "queued"
  | "discovering"
  | "running"
  | "waiting_for_input"
  | "completed"
  | "failed";

export interface ComponentDefinition {
  intent: string;
  type?: string;
  role?: string;
  interaction: string;
  context?: string;
  repeating?: boolean;
  navigationTarget?: string;
  tags: string[];
  flowHints: string[];
  priority?: number;
  page?: string;
  file?: string;
  component?: string;
  tag?: string;
  stableSelector?: string;
  fallbackSelectors?: string[];
  aiDescription?: string;
}

export interface ComponentMapFile {
  version?: string;
  generatedAt?: string;
  components: Record<string, ComponentDefinition>;
}

export interface FlowHint {
  name: string;
  steps: string[];
  description?: string;
}

export interface FlowHintsFile {
  flows: FlowHint[];
}

export interface DiscoveredFlow {
  name: string;
  steps: string[];
  rationale?: string;
}

export interface DemoRunEvent {
  id: string;
  status: "pending" | "success" | "warning" | "error";
  message: string;
  timestamp: string;
  flowName?: string;
  stepId?: string;
}

export interface OtpRequest {
  flowName: string;
  stepId: string;
  prompt: string;
}

export interface SavedDemoScript {
  id: string;
  runId: string;
  flowName: string;
  baseUrl: string;
  scriptJson: DiscoveredFlow;
  narrations: string[];
  createdAt: string;
  filePath: string;
}

export interface RunSnapshot {
  runId: string;
  status: RunStatus;
  baseUrl: string;
  startedAt: string;
  updatedAt: string;
  events: DemoRunEvent[];
  discoveredFlows: DiscoveredFlow[];
  savedScripts: SavedDemoScript[];
  error?: string;
  otpRequest?: OtpRequest;
}

export interface RunInput {
  baseUrl: string;
  componentMap: ComponentMapFile;
  flowHints?: FlowHintsFile;
  otpMode: OtpMode;
}

export interface ComponentSummary {
  id: string;
  intent: string;
  role?: string;
  interaction: string;
  tags: string[];
  flowHints: string[];
  priority?: number;
  page?: string;
  navigationTarget?: string;
  stableSelector?: string;
  aiDescription?: string;
}

export interface Agent3ExplainRequest {
  stepId: string;
  component?: ComponentDefinition;
}

export interface Agent3ExplainResponse {
  text: string;
}

export interface Agent3AnswerRequest {
  question: string;
  stepId?: string;
  component?: ComponentDefinition;
}

export interface Agent3AnswerResponse {
  text: string;
}

export interface Agent3ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
}
