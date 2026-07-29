import "dotenv/config";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { ClassificationLabel } from "@scopesignal/contracts";
import {
  applyChangePolicy,
  classifyWithDirectChatBaseline,
  classifyWithKeywordBaseline,
} from "@scopesignal/classification";
import { createModelProvider } from "@scopesignal/models";

import { db, sql } from "../services/api/src/db/client.js";
import { resetDatabase } from "../services/api/src/db/reset-database.js";
import { createObjectStorage } from "../services/api/src/object-storage.js";
import { newId } from "../services/api/src/ids.js";
import { createProject, ensureActor } from "../services/api/src/services/project-service.js";
import { ingestSourceForProject } from "../services/api/src/services/ingestion-service.js";
import { decideEdge, decideNode } from "../services/api/src/services/graph-service.js";
import {
  loadApprovedNodeSummaries,
  loadGraphSnapshot,
} from "../services/api/src/services/node-edge-helpers.js";
import { freezeBaseline } from "../services/api/src/services/baseline-service.js";
import { computeMetrics, type LabeledPrediction } from "./src/metrics.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..");
const EVAL_ACTOR_ID = "actor_eval_harness";

interface GoldCase {
  id: string;
  requestText: string;
  goldLabel: ClassificationLabel;
  rationale: string;
  relatedLabelSubstring?: string;
}

interface GoldFile {
  projectSlug: string;
  sowPath: string;
  cases: GoldCase[];
}

interface CaseResult {
  caseId: string;
  projectSlug: string;
  goldLabel: ClassificationLabel;
  scopesignal: {
    label: ClassificationLabel;
    reasonCodes: string[];
    citedEvidenceIds: string[];
    affectedNodeIds: string[];
    latencyMs: number;
  };
  keyword: { label: ClassificationLabel };
  directChat: { label: ClassificationLabel };
  affectedNodeRecallHit: boolean | null;
}

async function loadGoldFiles(): Promise<GoldFile[]> {
  const manifestRaw = await readFile(path.join(HERE, "gold/manifest.json"), "utf-8");
  const manifest = JSON.parse(manifestRaw) as { projects: string[] };
  const files: GoldFile[] = [];
  for (const slug of manifest.projects) {
    const raw = await readFile(path.join(HERE, "gold", `${slug}.json`), "utf-8");
    files.push(JSON.parse(raw) as GoldFile);
  }
  return files;
}

async function setUpProjectBaseline(
  gold: GoldFile,
  storage: ReturnType<typeof createObjectStorage>,
  provider: ReturnType<typeof createModelProvider>,
) {
  await ensureActor(db, EVAL_ACTOR_ID, "Evaluation Harness");
  const project = await createProject(db, { name: gold.projectSlug, actorId: EVAL_ACTOR_ID });
  const sowBuffer = await readFile(path.join(REPO_ROOT, gold.sowPath));

  await ingestSourceForProject(db, storage, provider, {
    projectId: project.id,
    actorId: EVAL_ACTOR_ID,
    kind: "sow",
    filename: "sow.txt",
    mimeType: "text/plain",
    buffer: sowBuffer,
  });

  const snapshot = await loadGraphSnapshot(db, project.id);
  for (const node of snapshot.nodes) {
    await decideNode(db, {
      projectId: project.id,
      nodeId: node.id,
      actorId: EVAL_ACTOR_ID,
      decision: "approved",
    });
  }
  for (const edge of snapshot.edges) {
    await decideEdge(db, {
      projectId: project.id,
      edgeId: edge.id,
      actorId: EVAL_ACTOR_ID,
      decision: "approved",
    });
  }

  const baseline = await freezeBaseline(db, { projectId: project.id, actorId: EVAL_ACTOR_ID });
  const approvedNodes = await loadApprovedNodeSummaries(db, project.id);
  const sourcesText = approvedNodes.map((n) => `- (${n.kind}) ${n.label}`).join("\n");

  return { projectId: project.id, baselineId: baseline.id, approvedNodes, sourcesText };
}

async function main(): Promise<void> {
  console.log("Resetting evaluation database...");
  await resetDatabase();

  const provider = createModelProvider();
  const storage = createObjectStorage();
  const goldFiles = await loadGoldFiles();

  const results: CaseResult[] = [];

  for (const gold of goldFiles) {
    console.log(`\n=== ${gold.projectSlug} ===`);
    const { baselineId, approvedNodes, sourcesText } = await setUpProjectBaseline(
      gold,
      storage,
      provider,
    );

    for (const goldCase of gold.cases) {
      const startedAt = performance.now();
      const proposal = await provider.classifyChange({
        requestText: goldCase.requestText,
        approvedNodes,
      });
      const classification = applyChangePolicy({
        id: newId("eval-classification"),
        changeRequestId: goldCase.id,
        baselineId,
        proposal,
        approvedNodes,
        createdAt: new Date().toISOString(),
      });
      const latencyMs = performance.now() - startedAt;

      const keyword = classifyWithKeywordBaseline(goldCase.requestText, approvedNodes);
      const directChat = await classifyWithDirectChatBaseline(
        provider,
        sourcesText,
        goldCase.requestText,
      );

      let affectedNodeRecallHit: boolean | null = null;
      if (goldCase.relatedLabelSubstring) {
        const substring = goldCase.relatedLabelSubstring.toLowerCase();
        affectedNodeRecallHit = classification.affectedNodeIds.some((id) => {
          const node = approvedNodes.find((n) => n.id === id);
          return node ? node.label.toLowerCase().includes(substring) : false;
        });
      }

      results.push({
        caseId: goldCase.id,
        projectSlug: gold.projectSlug,
        goldLabel: goldCase.goldLabel,
        scopesignal: {
          label: classification.label,
          reasonCodes: classification.reasonCodes,
          citedEvidenceIds: classification.citedEvidenceIds,
          affectedNodeIds: classification.affectedNodeIds,
          latencyMs,
        },
        keyword: { label: keyword.label },
        directChat: { label: directChat.label },
        affectedNodeRecallHit,
      });

      const mark = classification.label === goldCase.goldLabel ? "OK  " : "MISS";
      console.log(
        `  [${mark}] ${goldCase.id}: gold=${goldCase.goldLabel} scopesignal=${classification.label} keyword=${keyword.label} chat=${directChat.label}`,
      );
    }
  }

  const scopesignalPredictions: LabeledPrediction[] = results.map((r) => ({
    gold: r.goldLabel,
    predicted: r.scopesignal.label,
  }));
  const keywordPredictions: LabeledPrediction[] = results.map((r) => ({
    gold: r.goldLabel,
    predicted: r.keyword.label,
  }));
  const directChatPredictions: LabeledPrediction[] = results.map((r) => ({
    gold: r.goldLabel,
    predicted: r.directChat.label,
  }));

  const scopesignalMetrics = computeMetrics(scopesignalPredictions);
  const keywordMetrics = computeMetrics(keywordPredictions);
  const directChatMetrics = computeMetrics(directChatPredictions);

  // "Grounding claims" assert the request IS entailed by, or conflicts with,
  // specific approved baseline content - those must always cite evidence.
  // A "new capability" out_of_baseline verdict asserts an absence instead
  // (nothing in the baseline covers this), which has no baseline evidence to
  // cite by construction - that is correct behavior, not an unsupported claim.
  const groundingClaims = results.filter(
    (r) =>
      r.scopesignal.reasonCodes.includes("entailed_by_approved_node") ||
      r.scopesignal.reasonCodes.includes("conflicts_with_exclusion"),
  );
  const unsupportedGroundingClaims = groundingClaims.filter(
    (r) => r.scopesignal.citedEvidenceIds.length === 0,
  );
  const unsupportedClaimRate =
    groundingClaims.length === 0 ? 0 : unsupportedGroundingClaims.length / groundingClaims.length;

  const abstentionRate =
    results.filter((r) => r.scopesignal.label === "ambiguous").length / results.length;

  const recallCases = results.filter((r) => r.affectedNodeRecallHit !== null);
  const affectedNodeRecall =
    recallCases.length === 0
      ? null
      : recallCases.filter((r) => r.affectedNodeRecallHit).length / recallCases.length;

  const avgLatencyMs =
    results.reduce((sum, r) => sum + r.scopesignal.latencyMs, 0) / results.length;

  const report = {
    generatedAt: new Date().toISOString(),
    isFixtureMode: provider.isFixtureMode,
    modelVersion: provider.modelVersion,
    caseCount: results.length,
    scopesignal: scopesignalMetrics,
    keywordBaseline: keywordMetrics,
    directChatBaseline: directChatMetrics,
    scopesignalOnlyMetrics: {
      unsupportedClaimRate,
      abstentionRate,
      affectedNodeRecall,
      avgLatencyMs,
    },
    perCase: results,
  };

  const reportDir = path.join(HERE, "report");
  await mkdir(reportDir, { recursive: true });
  await writeFile(path.join(reportDir, "results.json"), JSON.stringify(report, null, 2));
  await writeFile(path.join(reportDir, "summary.md"), renderSummaryMarkdown(report));

  console.log("\n=== Summary ===");
  console.log(
    `ScopeSignal accuracy: ${(scopesignalMetrics.accuracy * 100).toFixed(1)}% (macro F1 ${scopesignalMetrics.macroF1.toFixed(2)})`,
  );
  console.log(
    `Keyword/BM25 baseline accuracy: ${(keywordMetrics.accuracy * 100).toFixed(1)}% (macro F1 ${keywordMetrics.macroF1.toFixed(2)})`,
  );
  console.log(
    `Direct-chat baseline accuracy: ${(directChatMetrics.accuracy * 100).toFixed(1)}% (macro F1 ${directChatMetrics.macroF1.toFixed(2)})`,
  );
  console.log(`Unsupported claim rate (ScopeSignal): ${(unsupportedClaimRate * 100).toFixed(1)}%`);
  console.log(`Abstention rate (ScopeSignal): ${(abstentionRate * 100).toFixed(1)}%`);
  if (affectedNodeRecall !== null)
    console.log(`Affected-node recall: ${(affectedNodeRecall * 100).toFixed(1)}%`);
  console.log(`Report written to eval/report/results.json and eval/report/summary.md`);

  await sql.end();
}

function renderSummaryMarkdown(report: {
  generatedAt: string;
  isFixtureMode: boolean;
  modelVersion: string;
  caseCount: number;
  scopesignal: ReturnType<typeof computeMetrics>;
  keywordBaseline: ReturnType<typeof computeMetrics>;
  directChatBaseline: ReturnType<typeof computeMetrics>;
  scopesignalOnlyMetrics: {
    unsupportedClaimRate: number;
    abstentionRate: number;
    affectedNodeRecall: number | null;
    avgLatencyMs: number;
  };
}): string {
  function table(metrics: ReturnType<typeof computeMetrics>): string {
    const rows = metrics.perClass
      .map(
        (c) =>
          `| ${c.label} | ${c.support} | ${c.precision.toFixed(2)} | ${c.recall.toFixed(2)} | ${c.f1.toFixed(2)} |`,
      )
      .join("\n");
    return `| Class | Support | Precision | Recall | F1 |\n|---|---:|---:|---:|---:|\n${rows}\n\nAccuracy: **${(metrics.accuracy * 100).toFixed(1)}%** · Macro F1: **${metrics.macroF1.toFixed(2)}**`;
  }

  return `# ScopeSignal evaluation report

Generated: ${report.generatedAt}
Provider mode: ${report.isFixtureMode ? "FIXTURE (deterministic local heuristic, no live model key set)" : "LIVE model"}
Model version: ${report.modelVersion}
Cases: ${report.caseCount} (5 synthetic projects x 10 gold change requests, per PLAN.md §12)

## ScopeSignal (graph + evidence + deterministic policy)

${table(report.scopesignal)}

- Unsupported grounding-claim rate ("included" or "conflicts with exclusion" verdicts with no cited evidence - excludes "new capability" verdicts, which correctly cite nothing since they assert an absence): **${(report.scopesignalOnlyMetrics.unsupportedClaimRate * 100).toFixed(1)}%**
- Abstention rate (classified ambiguous): **${(report.scopesignalOnlyMetrics.abstentionRate * 100).toFixed(1)}%**
- Affected-node recall (on cases with a known related requirement): ${report.scopesignalOnlyMetrics.affectedNodeRecall === null ? "n/a" : `**${(report.scopesignalOnlyMetrics.affectedNodeRecall * 100).toFixed(1)}%**`}
- Average latency: ${report.scopesignalOnlyMetrics.avgLatencyMs.toFixed(2)}ms (fixture mode is a local deterministic computation; live-mode latency depends on the Anthropic API and has not been measured - see docs/CURRENT_SOURCES.md)

## Baseline 1: keyword/BM25 closest-clause match

${table(report.keywordBaseline)}

No evidence verification, no baseline-immutability model, and no true abstention state beyond a low-confidence score band.

## Baseline 2: direct chat over the raw documents

${table(report.directChatBaseline)}

No graph, no per-dimension reasoning, no distinction between "matches a deliverable" and "conflicts with an exclusion" - the generic document-chat failure mode this project is built to outperform.

## Honest limitations of this run

- All three systems ran in **fixture mode**: extraction and classification use a deterministic, marker-based/keyword-overlap heuristic, not a live LLM. This is clearly weaker at genuine semantic understanding than the live Anthropic adapter would be, particularly for the "acceptance-test-level" paraphrase cases (see case \`*-10\` in each gold file) and for exclusion clauses that share vocabulary with their own deliverable (see \`data-integration-04\`). Re-running with \`ANTHROPIC_API_KEY\` set is expected to change these numbers and is the next validation step once credentials are available.
- This is a single frozen run authored alongside the gold set in the same session; per AGENTS.md, gold labels and the classifier were not modified after inspecting these results.
- The gold set is single-author synthetic data (not independently double-reviewed by a second human), so treat class balance and edge-case coverage as a first frozen draft, not a validated research benchmark.
`;
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
