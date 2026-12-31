import { attemptLabel, failureReason, firstFailure, lineRange, stepText, type CheckStage } from "../../../lib/check-display";
import { normalizeRepositoryUrl, repositoryName } from "../../../lib/presentation";
import { proposedReadmeEdit, type ReadmeEdit } from "../../../lib/report-evidence";
import type { RunProgress } from "../../../lib/types";
import { CheckTotals, RunTechnicalFacts, StepTechnicalFacts, TechnicalDetails } from "../../check-timeline";
import { Command } from "../../command-text";
import { SetupProof } from "../../setup-proof";

const purpose: Record<string, string> = {
  repo: "Pin one version so both attempts test the same code.",
  readme: "Find the required setup commands in the order a new contributor would run them.",
  "sandbox-1": "See whether the original instructions work in a clean environment.",
  "ai-fix": "Use the first failure to check whether a README edit can fix setup.",
  "sandbox-2": "Test the exact edit from step one in a fresh environment.",
  report: "Keep the outcome and its evidence together in one shareable place.",
};

export function CheckStepEvidence({ stage, progress, sample, active, verified, onLog }: {
  stage: CheckStage;
  progress: RunProgress;
  sample: boolean;
  active: boolean;
  verified: ReadmeEdit | null;
  onLog: (id: string) => void;
}) {
  const { baseline, verification, repositoryUrl, commitSha, readmeDiff, diagnosis, certainty } = progress;
  const attempt = stage.id === "sandbox-1" ? baseline : stage.id === "sandbox-2" ? verification : null;
  const failure = firstFailure(baseline);
  const edit = readmeDiff && failure ? proposedReadmeEdit(readmeDiff, failure) : null;
  const repository = normalizeRepositoryUrl(repositoryUrl);
  const fixUsage = progress.modelUsage?.find(({ model }) => model === "gpt-6.2-sol");
  const readmeUsage = progress.modelUsage?.find(({ model }) => model === "gpt-6-luna");
  const model = stage.id === "ai-fix" ? progress.diagnosisModel : null;
  const usage = stage.id === "ai-fix" ? fixUsage : stage.id === "readme" ? readmeUsage : null;

  return (
    <div className="check-step-scroll" tabIndex={0} role="region" aria-labelledby="setup-plan-title">
      <div className="check-step-intro">
        <p className="check-step-fact">{stage.detail}</p>
        <p className="check-step-purpose">{purpose[stage.id]}</p>
        {stage.id === "repo" && (
          <>
            <p>{repository && !sample ? <a href={repository}>{repositoryName(repository)}</a> : repositoryName(repositoryUrl)}</p>
            {commitSha && <TechnicalDetails><p>Commit <code>{commitSha}</code></p></TechnicalDetails>}
          </>
        )}
        {attempt && <p>{attemptLabel(attempt)}</p>}
        {stage.id === "ai-fix" && failure && baseline && (
          <dl className="check-fix-facts">
            <div><dt>Error on README line {lineRange(failure.readmeLines)}</dt>
              <dd>{failure.command ? <Command command={failure.command} /> : stepText(failure)}<p>{failureReason(failure, baseline, progress.output, diagnosis, progress.phase === "DIAGNOSING")}</p></dd>
            </div>
            {diagnosis && <div><dt>{certainty === "likely" ? "Likely cause" : certainty === "uncertain" ? "Uncertain cause" : "Diagnosis"}</dt><dd>{diagnosis}</dd></div>}
            {edit && (
              <div><dt>{edit.kind === "insert" ? "Added before" : "Changed"} line {edit.line} in {edit.file}</dt>
                <dd className="check-fix-lines">
                  {edit.kind === "replace" && <del><Command command={edit.original} change="removed" /></del>}
                  <ins><Command command={edit.added} change="added" /></ins>
                </dd>
              </div>
            )}
          </dl>
        )}
        {stage.id === "ai-fix" && readmeDiff && !edit && <pre className="terminal-output" aria-label="Exact README diff">{readmeDiff}</pre>}
        {stage.id === "report" && (
          <>
            {verified && <p><strong>Fix tested.</strong> All {verification?.steps.length} steps passed from the start.</p>}
            {!baseline && !active && <p>No README setup steps were recorded.</p>}
            <CheckTotals evidence={progress} sample={sample} originalMessage={progress.message ?? null} />
          </>
        )}
      </div>
      {stage.id === "readme" && baseline && <SetupProof baseline={baseline} verification={null} view="plan" />}
      {attempt && <SetupProof baseline={attempt} verification={null} view="attempt" onStep={onLog} />}
      {attempt && (
        <div className="check-step-technical">
          <TechnicalDetails>
            <RunTechnicalFacts run={attempt} />
            {attempt.steps.filter((step) => step.startedAt || step.finishedAt || step.readinessEndpoint || step.message
              || step.exitCode !== null || step.httpStatus !== null || step.outputTruncated).map((step) => (
              <div key={step.position}>
                <p className="timeline-message"><strong>README line {lineRange(step.readmeLines)}</strong></p>
                <StepTechnicalFacts step={step} />
                {step.message && <p>{step.message}</p>}
              </div>
            ))}
          </TechnicalDetails>
        </div>
      )}
      {((stage.id === "ai-fix" && edit) || model || usage) && (
        <div className="check-step-technical">
          <TechnicalDetails>
            {model && !usage && <p className="timeline-message">Model {model} · usage unavailable.</p>}
            {usage && (
              <p className="timeline-message">{usage.cachedInputTokens} cached input tokens · {usage.cacheWriteTokens} cache write tokens.
                Cost is estimated from the reported tokens.</p>
            )}
            {stage.id === "ai-fix" && edit && <pre className="terminal-output" aria-label="Exact README diff">{readmeDiff}</pre>}
          </TechnicalDetails>
        </div>
      )}
    </div>
  );
}
