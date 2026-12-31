import type { InstallSummary } from "./install-summary";

export type Step = {
  position: number
  readmeLines: [number, number]
  command: string | null
  kind: 'COMMAND' | 'HTTP_READINESS'
  required: true
  status: 'PENDING' | 'STARTING' | 'RUNNING' | 'PASSED' | 'FAILED'
        | 'BLOCKED' | 'TIMED_OUT' | 'INCOMPLETE' | 'SKIPPED' | 'UNRUN'
  startedAt: string | null
  finishedAt: string | null
  exitCode: number | null
  readinessEndpoint: string | null
  httpStatus: number | null
  outputTruncated: boolean
  message: string | null
}

export type RuntimeProfile = {
  imageRevision: string
  nodeVersion: string
  npmVersion: string
  vcpus: number
  memoryMiB: number
  limitsId: string
  networkPolicyId: string
}

export type Run = {
  attempt: 'BASELINE' | 'VERIFICATION'
  commitSha: string
  profile: RuntimeProfile
  status: 'QUEUED' | 'RUNNING' | 'PASSED' | 'FAILED' | 'BLOCKED'
        | 'TIMED_OUT' | 'INCOMPLETE' | 'CANCELLED'
  steps: Step[]
  firstFailurePosition: number | null
  startedAt: string | null
  finishedAt: string | null
}

export type OutputChunk = {
  cursor: number
  attempt: Run['attempt']
  stepPosition: number
  text: string
}

export type ModelUsage = {
  model: 'gpt-6-luna' | 'gpt-6.2-sol'
  inputTokens: number
  cachedInputTokens: number
  cacheWriteTokens: number
  outputTokens: number
  costUsd: number
}

export type SetupOmission = "optional" | "deployment" | "credentials" | "alternative"
  | "checkout" | "example" | "outside_setup" | "no_address" | "ambiguous_address"

export type SetupSelection = {
  method: "ai" | "readme"
  picked: [number, number][]
  commands?: { lines: [number, number]; command: string }[]
  omitted: { lines: [number, number]; reason: SetupOmission; command?: string }[]
  serverLine?: number
}

type CheckEvidence = {
  setupSelection?: SetupSelection
  diagnosisStarted?: boolean
  diagnosisModel?: 'gpt-6.2-sol' | null
  certainty?: 'likely' | 'uncertain' | null
  modelUsage?: ModelUsage[]
  modelUsageIncomplete?: boolean
  elapsedMs?: number | null
}

export type Report = CheckEvidence & {
  installSummary?: InstallSummary | null
  slug: string
  repositoryUrl: string
  commitSha: string | null
  baseline: Run | null
  verification: Run | null
  diagnosis: string | null
  readmeDiff: string | null
  output: OutputChunk[]
  verdict: 'PASSED' | 'VERIFIED_FIX' | 'UNVERIFIED' | 'NOT_SUPPORTED'
  message: string | null
  createdAt: string
  expiresAt: string | null
}

export type RunProgress = CheckEvidence & {
  phase: 'PREPARING' | 'BASELINE' | 'DIAGNOSING' | 'VERIFICATION' | 'COMPLETE'
  repositoryUrl: string
  commitSha: string | null
  baseline: Run | null
  verification: Run | null
  output: OutputChunk[]
  nextCursor: number
  reportUrl: string | null
  createdAt?: string
  preparingSandbox?: boolean
  diagnosisReached?: boolean
  diagnosis?: string | null
  readmeDiff?: string | null
  message?: string | null
  verdict?: Report['verdict'] | null
}
