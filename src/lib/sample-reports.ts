import type { OutputChunk, Report, Run, RuntimeProfile, Step } from './types'

const createdAt = '2026-01-15T12:00:00.000Z'

const profile: RuntimeProfile = {
  imageRevision: 'mistclone-node-22-2026-01',
  nodeVersion: 'v22.13.1',
  npmVersion: '10.9.2',
  vcpus: 2,
  memoryMiB: 4096,
  limitsId: 'sample-limits-v1',
  networkPolicyId: 'sample-public-egress-v1',
}

function step(
  position: number,
  readmeLines: [number, number],
  command: string | null,
  status: Step['status'],
  startedAt: string | null,
  finishedAt: string | null,
  options: Partial<Pick<Step, 'exitCode' | 'kind' | 'readinessEndpoint' | 'httpStatus' | 'message'>> = {},
): Step {
  return {
    position,
    readmeLines,
    command,
    kind: options.kind ?? 'COMMAND',
    required: true,
    status,
    startedAt,
    finishedAt,
    exitCode: options.exitCode ?? null,
    readinessEndpoint: options.readinessEndpoint ?? null,
    httpStatus: options.httpStatus ?? null,
    outputTruncated: false,
    message: options.message ?? null,
  }
}

function run(
  attempt: Run['attempt'],
  commitSha: string,
  status: Run['status'],
  steps: Step[],
  firstFailurePosition: number | null,
  startedAt: string,
  finishedAt: string,
): Run {
  return { attempt, commitSha, profile, status, steps, firstFailurePosition, startedAt, finishedAt }
}

function output(attempt: Run['attempt'], stepPosition: number, text: string): OutputChunk {
  return { cursor: 0, attempt, stepPosition, text }
}

const healthySha = '7ce915bd043f6a8ce92dd2801abd6753fa18e9c4'
const verifiedSha = 'c4b83fe9d12a70658f3d4e1b84ab2907e6f5a731'
const unverifiedSha = '9f306adb24e5c781b67c007ca3be25df9a18d462'
const readinessSha = '3da62be79f04c1a8d598eb698524fd1e0743bc6a'
const noResponseSha = 'e61b9c40af5830492b7dd9756c5f2a1be8f4c360'

function withCursors(chunks: OutputChunk[]): OutputChunk[] {
  return chunks.map((chunk, index) => ({ ...chunk, cursor: index + 1 }))
}

export const sampleReports: Report[] = [
  {
    slug: 'healthy-setup',
    repositoryUrl: 'https://github.com/sample-labs/healthy-setup',
    commitSha: healthySha,
    baseline: run('BASELINE', healthySha, 'PASSED', [
      step(1, [8, 8], 'npm ci', 'PASSED', '2026-01-15T12:01:00.000Z', '2026-01-15T12:01:12.000Z', { exitCode: 0 }),
      step(2, [12, 12], 'npm run build', 'PASSED', '2026-01-15T12:01:13.000Z', '2026-01-15T12:01:21.000Z', { exitCode: 0 }),
    ], null, '2026-01-15T12:01:00.000Z', '2026-01-15T12:01:21.000Z'),
    verification: null,
    diagnosis: null,
    readmeDiff: null,
    output: withCursors([
      output('BASELINE', 1, '$ npm ci\nadded 42 packages in 2s'),
      output('BASELINE', 2, '$ npm run build\nBuild completed successfully.'),
    ]),
    verdict: 'PASSED',
    message: 'All required README setup commands passed.',
    createdAt,
    expiresAt: null,
  },
  {
    slug: 'verified-setup',
    repositoryUrl: 'https://github.com/sample-labs/verified-setup',
    commitSha: verifiedSha,
    baseline: run('BASELINE', verifiedSha, 'FAILED', [
      step(1, [7, 7], 'npm ci', 'PASSED', '2026-01-15T12:10:00.000Z', '2026-01-15T12:10:10.000Z', { exitCode: 0 }),
      step(2, [11, 11], 'npm run compile', 'FAILED', '2026-01-15T12:10:11.000Z', '2026-01-15T12:10:13.000Z', { exitCode: 1, message: 'Missing script: compile' }),
      step(3, [15, 16], 'npm run start', 'UNRUN', null, null, { kind: 'HTTP_READINESS', readinessEndpoint: 'http://127.0.0.1:3000/', message: 'Stopped after the first failure.' }),
    ], 2, '2026-01-15T12:10:00.000Z', '2026-01-15T12:10:13.000Z'),
    verification: run('VERIFICATION', verifiedSha, 'PASSED', [
      step(1, [7, 7], 'npm ci', 'PASSED', '2026-01-15T12:20:00.000Z', '2026-01-15T12:20:10.000Z', { exitCode: 0 }),
      step(2, [11, 11], 'npm run build', 'PASSED', '2026-01-15T12:20:11.000Z', '2026-01-15T12:20:19.000Z', { exitCode: 0 }),
      step(3, [15, 16], 'npm run start', 'PASSED', '2026-01-15T12:20:20.000Z', '2026-01-15T12:20:25.000Z', { kind: 'HTTP_READINESS', readinessEndpoint: 'http://127.0.0.1:3000/', httpStatus: 200 }),
    ], null, '2026-01-15T12:20:00.000Z', '2026-01-15T12:20:25.000Z'),
    diagnosis: 'The README names a compile script that is absent from the package scripts. The existing build script is the matching setup command.',
    readmeDiff: '--- a/README.md\n+++ b/README.md\n@@ -10,3 +10,3 @@\n ```sh\n-npm run compile\n+npm run build\n ```\n',
    output: withCursors([
      output('BASELINE', 1, '$ npm ci\nadded 58 packages in 3s'),
      output('BASELINE', 2, '$ npm run compile\nnpm error Missing script: "compile"\nProcess exited with code 1.'),
      output('VERIFICATION', 1, '$ npm ci\nadded 58 packages in 3s'),
      output('VERIFICATION', 2, '$ npm run build\nBuild completed successfully.'),
      output('VERIFICATION', 3, '$ npm run start\nServer listening on 127.0.0.1:3000\nGET / → HTTP 200'),
    ]),
    verdict: 'VERIFIED_FIX',
    message: 'The exact README-only diff applied cleanly and every required step passed in the fresh verification run.',
    createdAt,
    expiresAt: null,
  },
  {
    slug: 'unverified-setup',
    repositoryUrl: 'https://github.com/sample-labs/unverified-setup',
    commitSha: unverifiedSha,
    baseline: run('BASELINE', unverifiedSha, 'FAILED', [
      step(1, [6, 6], 'npm ci', 'PASSED', '2026-01-15T12:30:00.000Z', '2026-01-15T12:30:09.000Z', { exitCode: 0 }),
      step(2, [10, 10], 'npm run compile', 'FAILED', '2026-01-15T12:30:10.000Z', '2026-01-15T12:30:14.000Z', { exitCode: 1, message: 'Missing script: compile' }),
      step(3, [14, 14], 'npm run start', 'UNRUN', null, null, { message: 'Stopped after the first failure.' }),
    ], 2, '2026-01-15T12:30:00.000Z', '2026-01-15T12:30:14.000Z'),
    verification: run('VERIFICATION', unverifiedSha, 'FAILED', [
      step(1, [6, 6], 'npm ci', 'PASSED', '2026-01-15T12:40:00.000Z', '2026-01-15T12:40:09.000Z', { exitCode: 0 }),
      step(2, [10, 10], 'npm run build', 'FAILED', '2026-01-15T12:40:10.000Z', '2026-01-15T12:40:13.000Z', { exitCode: 1, message: 'TypeScript compilation still fails.' }),
      step(3, [14, 14], 'npm run start', 'UNRUN', null, null, { message: 'Stopped after the first failure.' }),
    ], 2, '2026-01-15T12:40:00.000Z', '2026-01-15T12:40:13.000Z'),
    diagnosis: 'The README references a missing compile script. The edit points to the existing build script, which fails with a source type error during verification.',
    readmeDiff: '--- a/README.md\n+++ b/README.md\n@@ -9,3 +9,3 @@\n ```sh\n-npm run compile\n+npm run build\n ```\n',
    output: withCursors([
      output('BASELINE', 1, '$ npm ci\nadded 31 packages in 2s'),
      output('BASELINE', 2, '$ npm run compile\nnpm error Missing script: "compile"\nProcess exited with code 1.'),
      output('VERIFICATION', 1, '$ npm ci\nadded 31 packages in 2s'),
      output('VERIFICATION', 2, '$ npm run build\nTypeScript error in src/index.ts.\nProcess exited with code 1.'),
    ]),
    verdict: 'UNVERIFIED',
    message: 'Verification failed at required step 2; the fix is unverified.',
    createdAt,
    expiresAt: null,
  },
  {
    slug: 'readiness-404',
    repositoryUrl: 'https://github.com/sample-labs/readiness-404',
    commitSha: readinessSha,
    baseline: run('BASELINE', readinessSha, 'PASSED', [
      step(1, [8, 8], 'npm ci', 'PASSED', '2026-01-15T12:50:00.000Z', '2026-01-15T12:50:08.000Z', { exitCode: 0 }),
      step(2, [12, 16], 'npm run start', 'PASSED', '2026-01-15T12:50:09.000Z', '2026-01-15T12:50:13.000Z', { kind: 'HTTP_READINESS', readinessEndpoint: 'http://127.0.0.1:3000/health', httpStatus: 404 }),
    ], null, '2026-01-15T12:50:00.000Z', '2026-01-15T12:50:13.000Z'),
    verification: null,
    diagnosis: null,
    readmeDiff: null,
    output: withCursors([
      output('BASELINE', 1, '$ npm ci\nadded 24 packages in 2s'),
      output('BASELINE', 2, '$ npm run start\nServer listening on 127.0.0.1:3000\nGET /health → HTTP 404'),
    ]),
    verdict: 'PASSED',
    message: 'The readiness endpoint returned HTTP 404, which counts as a passing response below 500.',
    createdAt,
    expiresAt: null,
  },
  {
    slug: 'no-http-response',
    repositoryUrl: 'https://github.com/sample-labs/no-http-response',
    commitSha: noResponseSha,
    baseline: run('BASELINE', noResponseSha, 'FAILED', [
      step(1, [8, 8], 'npm ci', 'PASSED', '2026-01-15T13:00:00.000Z', '2026-01-15T13:00:08.000Z', { exitCode: 0 }),
      step(2, [12, 16], 'npm run start', 'FAILED', '2026-01-15T13:00:09.000Z', '2026-01-15T13:00:12.000Z', { kind: 'HTTP_READINESS', readinessEndpoint: 'http://127.0.0.1:3000/health', exitCode: 0, message: 'No HTTP response' }),
    ], 2, '2026-01-15T13:00:00.000Z', '2026-01-15T13:00:12.000Z'),
    verification: null,
    diagnosis: 'The process exited without serving the documented readiness endpoint. The cause is not established.',
    readmeDiff: null,
    output: withCursors([
      output('BASELINE', 1, '$ npm ci\nadded 19 packages in 2s'),
      output('BASELINE', 2, '$ npm run start\nProcess exited with code 0 before an HTTP response.'),
    ]),
    verdict: 'UNVERIFIED',
    message: 'The required readiness probe received no HTTP response; no fix was verified.',
    createdAt,
    expiresAt: null,
  },
]
