import type { Report } from "./types";
import { brokenReadmeReport } from "./broken-readme-report";
import codeBug from "./real-reports/2f45f21a-5305-4e2f-961f-121c7102adfc.json";
import previousPassing from "./real-reports/8b53d631-4bb6-4e91-81bb-1b76b7966b2d.json";
import missingBuild from "./real-reports/a0d1cb45-20ef-47f5-bf10-71739addcdc5.json";
import serverReady from "./real-reports/b1745b8a-24b0-48a2-8341-c45391645829.json";

export const realReports: Report[] = [
  brokenReadmeReport,
  missingBuild as unknown as Report,
  serverReady as unknown as Report,
  codeBug as unknown as Report,
  previousPassing as unknown as Report,
];

export const savedReplaySlug = brokenReadmeReport.slug;

export const starterRepositories = [
  { label: "missing-build", url: missingBuild.repositoryUrl },
  { label: "server-ready", url: serverReady.repositoryUrl },
  { label: "code-bug", url: codeBug.repositoryUrl },
];

export function findRealReport(slug: string): Report | undefined {
  return realReports.find((report) => report.slug === slug);
}
