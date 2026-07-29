import { describe, expect, it } from "vitest";
import { extractCandidatesFromBlocks } from "./extract.js";

describe("extractCandidatesFromBlocks", () => {
  it("wires has_test/owned_by edges to the deliverable within one block", () => {
    const text =
      "Deliverable: Password-based login for portal users.\nAcceptance criteria: A user can log in.\nOwner: Platform Engineering.";
    const proposal = extractCandidatesFromBlocks(text, [
      { blockId: "p", startOffset: 0, endOffset: text.length },
    ]);

    const deliverable = proposal.nodes.find((n) => n.kind === "deliverable")!;
    const test = proposal.nodes.find((n) => n.kind === "acceptance_test")!;
    const owner = proposal.nodes.find((n) => n.kind === "owner")!;

    expect(proposal.edges).toContainEqual({
      relation: "has_test",
      fromRef: deliverable.ref,
      toRef: test.ref,
    });
    expect(proposal.edges).toContainEqual({
      relation: "owned_by",
      fromRef: deliverable.ref,
      toRef: owner.ref,
    });
  });

  it("does not misattribute an edge when a deliverable's label text repeats as a later dependency node", () => {
    const blockA =
      "Deliverable: Password-based login for portal users.\nAcceptance criteria: A user can log in.";
    const blockB =
      "Deliverable: Weekly usage report.\nDepends on: Password-based login for portal users.";
    const canonicalText = `${blockA}\n\n${blockB}`;
    const blocks = [
      { blockId: "p1", startOffset: 0, endOffset: blockA.length },
      { blockId: "p2", startOffset: blockA.length + 2, endOffset: canonicalText.length },
    ];

    const proposal = extractCandidatesFromBlocks(canonicalText, blocks);
    const deliverableA = proposal.nodes.find(
      (n) => n.kind === "deliverable" && n.label.includes("Password"),
    )!;
    const dependency = proposal.nodes.find((n) => n.kind === "dependency")!;
    const testA = proposal.nodes.find((n) => n.kind === "acceptance_test")!;

    expect(deliverableA.label).toBe(dependency.label);
    expect(deliverableA.ref).not.toBe(dependency.ref);
    expect(proposal.edges).toContainEqual({
      relation: "has_test",
      fromRef: deliverableA.ref,
      toRef: testA.ref,
    });
    expect(
      proposal.edges.some((e) => e.relation === "has_test" && e.fromRef === dependency.ref),
    ).toBe(false);
  });
});
