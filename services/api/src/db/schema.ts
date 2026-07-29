import { boolean, integer, jsonb, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

export const actors = pgTable("actors", {
  id: text("id").primaryKey(),
  displayName: text("display_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const projects = pgTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Tenant/project authorization boundary: an actor may only act on a project it is a member of. */
export const projectMembers = pgTable(
  "project_members",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id),
    actorId: text("actor_id")
      .notNull()
      .references(() => actors.id),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.actorId] })],
);

export const sourceVersions = pgTable("source_versions", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  sourceId: text("source_id").notNull(),
  versionNumber: integer("version_number").notNull(),
  parentVersionId: text("parent_version_id"),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  originalFilename: text("original_filename").notNull(),
  mimeType: text("mime_type").notNull(),
  byteSize: integer("byte_size").notNull(),
  sha256: text("sha256").notNull(),
  parserName: text("parser_name").notNull(),
  parserVersion: text("parser_version").notNull(),
  importedAt: timestamp("imported_at", { withTimezone: true }).notNull(),
  importedByActorId: text("imported_by_actor_id")
    .notNull()
    .references(() => actors.id),
  objectStorageKey: text("object_storage_key").notNull(),
  blockMap: jsonb("block_map").notNull(),
  qualityWarnings: jsonb("quality_warnings").notNull(),
  canonicalText: text("canonical_text").notNull(),
});

export const evidenceSpans = pgTable("evidence_spans", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  sourceVersionId: text("source_version_id")
    .notNull()
    .references(() => sourceVersions.id),
  canonicalStart: integer("canonical_start").notNull(),
  canonicalEnd: integer("canonical_end").notNull(),
  quote: text("quote").notNull(),
  quoteSha256: text("quote_sha256").notNull(),
  locator: jsonb("locator").notNull(),
});

export const requirementNodes = pgTable("requirement_nodes", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  kind: text("kind").notNull(),
  label: text("label").notNull(),
  value: jsonb("value"),
  status: text("status").notNull(),
  evidenceIds: jsonb("evidence_ids").notNull().$type<string[]>(),
  source: text("source").notNull(),
  version: integer("version").notNull(),
  supersedesNodeId: text("supersedes_node_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdByActorId: text("created_by_actor_id")
    .notNull()
    .references(() => actors.id),
});

export const requirementEdges = pgTable("requirement_edges", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  fromNodeId: text("from_node_id").notNull(),
  relation: text("relation").notNull(),
  toNodeId: text("to_node_id").notNull(),
  status: text("status").notNull(),
  evidenceIds: jsonb("evidence_ids").notNull().$type<string[]>(),
  version: integer("version").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  createdByActorId: text("created_by_actor_id")
    .notNull()
    .references(() => actors.id),
});

/** Persisted independently of baseline freeze so the review UI can show acknowledgment state beforehand. */
export const findingAcknowledgments = pgTable(
  "finding_acknowledgments",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id),
    findingId: text("finding_id").notNull(),
    acknowledgedByActorId: text("acknowledged_by_actor_id")
      .notNull()
      .references(() => actors.id),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.findingId] })],
);

export const baselines = pgTable("baselines", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  versionNumber: integer("version_number").notNull(),
  parentBaselineId: text("parent_baseline_id"),
  approvedNodeVersionIds: jsonb("approved_node_version_ids").notNull().$type<string[]>(),
  approvedEdgeVersionIds: jsonb("approved_edge_version_ids").notNull().$type<string[]>(),
  sourceVersionHashes: jsonb("source_version_hashes").notNull().$type<Record<string, string>>(),
  findings: jsonb("findings").notNull(),
  acknowledgedWarningIds: jsonb("acknowledged_warning_ids").notNull().$type<string[]>(),
  diffSummary: jsonb("diff_summary").notNull(),
  frozenAt: timestamp("frozen_at", { withTimezone: true }).notNull().defaultNow(),
  frozenByActorId: text("frozen_by_actor_id")
    .notNull()
    .references(() => actors.id),
});

export const changeRequests = pgTable("change_requests", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  baselineId: text("baseline_id")
    .notNull()
    .references(() => baselines.id),
  requestText: text("request_text").notNull(),
  requestSourceVersionId: text("request_source_version_id"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  submittedByActorId: text("submitted_by_actor_id")
    .notNull()
    .references(() => actors.id),
});

export const classificationResults = pgTable("classification_results", {
  id: text("id").primaryKey(),
  changeRequestId: text("change_request_id")
    .notNull()
    .references(() => changeRequests.id),
  baselineId: text("baseline_id")
    .notNull()
    .references(() => baselines.id),
  label: text("label").notNull(),
  materialDimensions: jsonb("material_dimensions").notNull(),
  affectedNodeIds: jsonb("affected_node_ids").notNull().$type<string[]>(),
  citedEvidenceIds: jsonb("cited_evidence_ids").notNull().$type<string[]>(),
  reasonCodes: jsonb("reason_codes").notNull(),
  missingFacts: jsonb("missing_facts").notNull().$type<string[]>(),
  topClarification: text("top_clarification"),
  modelVersion: text("model_version").notNull(),
  promptVersion: text("prompt_version").notNull(),
  schemaVersion: text("schema_version").notNull(),
  rulesetVersion: text("ruleset_version").notNull(),
  isFixtureMode: boolean("is_fixture_mode").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const artifacts = pgTable("artifacts", {
  id: text("id").primaryKey(),
  classificationResultId: text("classification_result_id")
    .notNull()
    .references(() => classificationResults.id),
  kind: text("kind").notNull(),
  summary: text("summary").notNull(),
  affectedDeliverableIds: jsonb("affected_deliverable_ids").notNull().$type<string[]>(),
  affectedDependencyIds: jsonb("affected_dependency_ids").notNull().$type<string[]>(),
  proposedAcceptanceTests: jsonb("proposed_acceptance_tests").notNull().$type<string[]>(),
  openDecisions: jsonb("open_decisions").notNull().$type<string[]>(),
  rollbackNote: text("rollback_note"),
  status: text("status").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  editedText: text("edited_text"),
  approvedByActorId: text("approved_by_actor_id"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
});

/** Append-only: every mutation is recorded, never overwritten. */
export const auditEvents = pgTable("audit_events", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  actorId: text("actor_id").notNull(),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  detail: jsonb("detail"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
