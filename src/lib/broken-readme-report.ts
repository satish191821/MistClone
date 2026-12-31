import type { Report } from "./types";

// Public report snapshot, kept available as a permanent replay.
export const brokenReadmeReport: Report = {
  "slug": "0456c325-e17f-4fa5-b89f-b5f13827afcf",
  "repositoryUrl": "https://github.com/satish191821/mistclone-demo-broken",
  "commitSha": "dbb813c2446d4febd13dce0727987d9e5ad8509c",
  "installSummary": {
    "packageCount": 0,
    "installScriptCount": 0,
    "outsideRegistryCount": 0,
    "unknownSourceCount": 0
  },
  "baseline": {
    "steps": [
      {
        "kind": "COMMAND",
        "status": "PASSED",
        "command": "npm ci",
        "message": null,
        "exitCode": 0,
        "position": 1,
        "required": true,
        "startedAt": "2026-12-30T07:16:44.815+00:00",
        "finishedAt": "2026-12-30T07:16:52.19+00:00",
        "httpStatus": null,
        "readmeLines": [
          8,
          8
        ],
        "outputTruncated": false,
        "readinessEndpoint": null
      },
      {
        "kind": "COMMAND",
        "status": "FAILED",
        "command": "npm run verify-setup",
        "message": "The setup command returned a nonzero exit code.",
        "exitCode": 1,
        "position": 2,
        "required": true,
        "startedAt": "2026-12-30T07:16:58.151+00:00",
        "finishedAt": "2026-12-30T07:17:05.776+00:00",
        "httpStatus": null,
        "readmeLines": [
          9,
          9
        ],
        "outputTruncated": false,
        "readinessEndpoint": null
      },
      {
        "kind": "COMMAND",
        "status": "UNRUN",
        "command": "npm test",
        "message": null,
        "exitCode": null,
        "position": 3,
        "required": true,
        "startedAt": null,
        "finishedAt": null,
        "httpStatus": null,
        "readmeLines": [
          10,
          10
        ],
        "outputTruncated": false,
        "readinessEndpoint": null
      }
    ],
    "status": "FAILED",
    "attempt": "BASELINE",
    "profile": {
      "vcpus": 1,
      "limitsId": "v1-stage-3.4",
      "memoryMiB": 2048,
      "npmVersion": "11.21.3",
      "nodeVersion": "24.24.0",
      "imageRevision": "vercel/sandbox/universal@sha256:78064682bc28570147a4a9fb0f16cab97ae260cee2bfc94c82ed03a3f5827a3b",
      "networkPolicyId": "npm-registry-only-v1"
    },
    "commitSha": "dbb813c2446d4febd13dce0727987d9e5ad8509c",
    "startedAt": "2026-12-30T07:16:38.803+00:00",
    "finishedAt": "2026-12-30T07:17:05.776+00:00",
    "firstFailurePosition": 2
  },
  "verification": {
    "steps": [
      {
        "kind": "COMMAND",
        "status": "PASSED",
        "command": "npm ci",
        "message": null,
        "exitCode": 0,
        "position": 1,
        "required": true,
        "startedAt": "2026-12-30T07:17:49.484+00:00",
        "finishedAt": "2026-12-30T07:17:55.918+00:00",
        "httpStatus": null,
        "readmeLines": [
          8,
          8
        ],
        "outputTruncated": false,
        "readinessEndpoint": null
      },
      {
        "kind": "COMMAND",
        "status": "PASSED",
        "command": "npm run check-setup",
        "message": null,
        "exitCode": 0,
        "position": 2,
        "required": true,
        "startedAt": "2026-12-30T07:18:01.509+00:00",
        "finishedAt": "2026-12-30T07:18:08.44+00:00",
        "httpStatus": null,
        "readmeLines": [
          9,
          9
        ],
        "outputTruncated": false,
        "readinessEndpoint": null
      },
      {
        "kind": "COMMAND",
        "status": "PASSED",
        "command": "npm test",
        "message": null,
        "exitCode": 0,
        "position": 3,
        "required": true,
        "startedAt": "2026-12-30T07:18:14.36+00:00",
        "finishedAt": "2026-12-30T07:18:40.001+00:00",
        "httpStatus": null,
        "readmeLines": [
          10,
          10
        ],
        "outputTruncated": false,
        "readinessEndpoint": null
      }
    ],
    "status": "PASSED",
    "attempt": "VERIFICATION",
    "profile": {
      "vcpus": 1,
      "limitsId": "v1-stage-3.4",
      "memoryMiB": 2048,
      "npmVersion": "11.21.3",
      "nodeVersion": "24.24.0",
      "imageRevision": "vercel/sandbox/universal@sha256:78064682bc28570147a4a9fb0f16cab97ae260cee2bfc94c82ed03a3f5827a3b",
      "networkPolicyId": "npm-registry-only-v1"
    },
    "commitSha": "dbb813c2446d4febd13dce0727987d9e5ad8509c",
    "startedAt": "2026-12-30T07:17:44.074+00:00",
    "finishedAt": "2026-12-30T07:18:40.001+00:00",
    "firstFailurePosition": null
  },
  "diagnosis": "The README calls a missing npm script. The root package declares check-setup, which matches the intended setup check.",
  "diagnosisStarted": true,
  "diagnosisModel": "gpt-6.2-sol",
  "certainty": "likely",
  "readmeDiff": "--- a/README.md\n+++ b/README.md\n@@ -9 +9 @@\n-npm run verify-setup\n+npm run check-setup\n",
  "modelUsage": [
    {
      "model": "gpt-6.2-sol",
      "inputTokens": 632,
      "cachedInputTokens": 0,
      "cacheWriteTokens": 0,
      "outputTokens": 88,
      "costUsd": 0.002144
    }
  ],
  "elapsedMs": 130751,
  "output": [
    {
      "cursor": 1,
      "attempt": "BASELINE",
      "stepPosition": 1,
      "text": "\nup to date, audited 1 package in 372ms\n\nfound 0 vulnerabilities\n"
    },
    {
      "cursor": 2,
      "attempt": "BASELINE",
      "stepPosition": 2,
      "text": "npm error Missing script: \"verify-setup\"\nnpm error\nnpm error To see a list of scripts, run:\nnpm error   npm run\nnpm error A complete log of this run can be found in: /home/mistclone-runner/.npm/_logs/2026-12-30T07_16_59_256Z-debug-0.log\n"
    },
    {
      "cursor": 3,
      "attempt": "VERIFICATION",
      "stepPosition": 1,
      "text": "\nup to date, audited 1 package in 371ms\n\nfound 0 vulnerabilities\n"
    },
    {
      "cursor": 4,
      "attempt": "VERIFICATION",
      "stepPosition": 2,
      "text": "\n> mistclone-demo-broken@1.0.0 check-setup\n> node --check setup.test.js\n\n"
    },
    {
      "cursor": 5,
      "attempt": "VERIFICATION",
      "stepPosition": 3,
      "text": "\n> mistclone-demo-broken@1.0.0 test\n> node --test\n\n✔ setup fixture (0.983363ms)\nℹ tests 1\nℹ suites 0\nℹ pass 1\nℹ fail 0\nℹ cancelled 0\nℹ skipped 0\nℹ todo 0\nℹ duration_ms 76.7729\n"
    }
  ],
  "verdict": "VERIFIED_FIX",
  "message": null,
  "createdAt": "2026-12-30T07:16:29.25084+00:00",
  "expiresAt": null
};
