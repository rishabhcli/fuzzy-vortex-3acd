import type { NodeKind } from "@scopesignal/contracts";
import { FIXTURE_MODEL_VERSION, MODEL_PROMPT_VERSION } from "../types.js";
import type {
  ExtractionCandidateEdge,
  ExtractionCandidateNode,
  ExtractionProposal,
  TextBlock,
} from "../types.js";

/**
 * Fixture-mode extraction: deterministic marker-based parsing, documented in
 * fixtures/README.md. This is NOT general-purpose NLP - it is a labeled
 * stand-in for the schema-constrained LLM extraction adapter, built so the
 * full pipeline (ingestion -> extraction -> evidence -> graph -> baseline)
 * runs end to end without a live model key. Swapping ANTHROPIC_API_KEY in
 * activates AnthropicModelProvider, which targets the identical
 * ExtractionProposal contract.
 */
const LINE_PATTERNS: Array<{ kind: NodeKind; regex: RegExp }> = [
  { kind: "deliverable", regex: /^Deliverable:\s*.+$/gim },
  { kind: "acceptance_test", regex: /^Acceptance criteria:\s*.+$/gim },
  { kind: "owner", regex: /^Owner:\s*.+$/gim },
  { kind: "dependency", regex: /^Depends on:\s*.+$/gim },
  { kind: "exclusion", regex: /^(?:Excludes|Out of scope):\s*.+$/gim },
  { kind: "assumption", regex: /^Assumption:\s*.+$/gim },
  { kind: "definition", regex: /^Definition:\s*.+$/gim },
  { kind: "date", regex: /^(?:Deadline|Date):\s*.+$/gim },
  { kind: "constraint", regex: /^Constraint:\s*.+$/gim },
];

const PREFIX_STRIP = /^[A-Za-z ]+:\s*/;

function stripPrefix(raw: string): string {
  return raw.replace(PREFIX_STRIP, "").trim();
}

function valueForKind(kind: NodeKind, label: string): unknown {
  if (kind === "date" || kind === "constraint" || kind === "definition") {
    const eqIndex = label.indexOf(" = ");
    if (eqIndex !== -1) {
      const subject = label.slice(0, eqIndex).trim();
      const normalized = label.slice(eqIndex + 3).trim();
      return { subject, normalized, raw: label };
    }
  }
  return { raw: label };
}

export function extractCandidatesFromBlocks(
  canonicalText: string,
  blocks: TextBlock[],
): ExtractionProposal {
  const nodes: ExtractionCandidateNode[] = [];
  let refCounter = 0;

  for (const block of blocks) {
    const blockText = canonicalText.slice(block.startOffset, block.endOffset);
    for (const { kind, regex } of LINE_PATTERNS) {
      for (const match of blockText.matchAll(regex)) {
        const matchText = match[0];
        const localIndex = match.index ?? blockText.indexOf(matchText);
        const start = block.startOffset + localIndex;
        const end = start + matchText.length;
        const label = stripPrefix(matchText);
        if (label.length === 0) continue;
        refCounter += 1;
        nodes.push({
          ref: `n${refCounter}`,
          kind,
          label,
          value: valueForKind(kind, label),
          evidenceQuote: matchText,
          evidenceStart: start,
          evidenceEnd: end,
        });
      }
    }
  }

  const edges = deriveEdges(nodes);

  return {
    nodes,
    edges,
    modelVersion: FIXTURE_MODEL_VERSION,
    promptVersion: MODEL_PROMPT_VERSION,
    isFixtureMode: true,
  };
}

/**
 * Within each contiguous run of nodes that starts with a deliverable, wires
 * has_test / owned_by / depends_on edges to that deliverable (by ref, never
 * by label text - two nodes can share identical label text, e.g. a
 * deliverable name repeated in a later "depends on" line, and resolving by
 * label would silently misattribute the edge). Also wires `defines` edges
 * from any definition whose quoted term appears in another node's label
 * back to that node.
 */
function deriveEdges(nodes: ExtractionCandidateNode[]): ExtractionCandidateEdge[] {
  const edges: ExtractionCandidateEdge[] = [];
  let currentDeliverableRef: string | null = null;

  for (const node of nodes) {
    if (node.kind === "deliverable") {
      currentDeliverableRef = node.ref;
      continue;
    }
    if (!currentDeliverableRef) continue;
    if (node.kind === "acceptance_test") {
      edges.push({ relation: "has_test", fromRef: currentDeliverableRef, toRef: node.ref });
    } else if (node.kind === "owner") {
      edges.push({ relation: "owned_by", fromRef: currentDeliverableRef, toRef: node.ref });
    } else if (node.kind === "dependency") {
      edges.push({ relation: "depends_on", fromRef: currentDeliverableRef, toRef: node.ref });
    } else if (node.kind === "assumption") {
      edges.push({ relation: "assumes", fromRef: currentDeliverableRef, toRef: node.ref });
    } else if (node.kind === "exclusion") {
      edges.push({ relation: "excluded_by", fromRef: currentDeliverableRef, toRef: node.ref });
    } else if (node.kind === "constraint") {
      edges.push({ relation: "constrained_by", fromRef: currentDeliverableRef, toRef: node.ref });
    }
  }

  for (const definition of nodes.filter((n) => n.kind === "definition")) {
    const termMatch = /"([^"]+)"/.exec(definition.label);
    const term = termMatch?.[1]?.toLowerCase();
    if (!term) continue;
    for (const candidate of nodes) {
      if (candidate.ref === definition.ref) continue;
      if (candidate.label.toLowerCase().includes(term)) {
        edges.push({ relation: "defines", fromRef: definition.ref, toRef: candidate.ref });
      }
    }
  }

  return edges;
}
