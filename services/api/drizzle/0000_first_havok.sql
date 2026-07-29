CREATE TABLE "actors" (
	"id" text PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "artifacts" (
	"id" text PRIMARY KEY NOT NULL,
	"classification_result_id" text NOT NULL,
	"kind" text NOT NULL,
	"summary" text NOT NULL,
	"affected_deliverable_ids" jsonb NOT NULL,
	"affected_dependency_ids" jsonb NOT NULL,
	"proposed_acceptance_tests" jsonb NOT NULL,
	"open_decisions" jsonb NOT NULL,
	"rollback_note" text,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_text" text,
	"approved_by_actor_id" text,
	"approved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "audit_events" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"detail" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "baselines" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"version_number" integer NOT NULL,
	"parent_baseline_id" text,
	"approved_node_version_ids" jsonb NOT NULL,
	"approved_edge_version_ids" jsonb NOT NULL,
	"source_version_hashes" jsonb NOT NULL,
	"findings" jsonb NOT NULL,
	"acknowledged_warning_ids" jsonb NOT NULL,
	"diff_summary" jsonb NOT NULL,
	"frozen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"frozen_by_actor_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "change_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"baseline_id" text NOT NULL,
	"request_text" text NOT NULL,
	"request_source_version_id" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_by_actor_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "classification_results" (
	"id" text PRIMARY KEY NOT NULL,
	"change_request_id" text NOT NULL,
	"baseline_id" text NOT NULL,
	"label" text NOT NULL,
	"material_dimensions" jsonb NOT NULL,
	"affected_node_ids" jsonb NOT NULL,
	"cited_evidence_ids" jsonb NOT NULL,
	"reason_codes" jsonb NOT NULL,
	"missing_facts" jsonb NOT NULL,
	"top_clarification" text,
	"model_version" text NOT NULL,
	"prompt_version" text NOT NULL,
	"schema_version" text NOT NULL,
	"ruleset_version" text NOT NULL,
	"is_fixture_mode" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evidence_spans" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"source_version_id" text NOT NULL,
	"canonical_start" integer NOT NULL,
	"canonical_end" integer NOT NULL,
	"quote" text NOT NULL,
	"quote_sha256" text NOT NULL,
	"locator" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "finding_acknowledgments" (
	"project_id" text NOT NULL,
	"finding_id" text NOT NULL,
	"acknowledged_by_actor_id" text NOT NULL,
	"acknowledged_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "finding_acknowledgments_project_id_finding_id_pk" PRIMARY KEY("project_id","finding_id")
);
--> statement-breakpoint
CREATE TABLE "project_members" (
	"project_id" text NOT NULL,
	"actor_id" text NOT NULL,
	CONSTRAINT "project_members_project_id_actor_id_pk" PRIMARY KEY("project_id","actor_id")
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "requirement_edges" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"from_node_id" text NOT NULL,
	"relation" text NOT NULL,
	"to_node_id" text NOT NULL,
	"status" text NOT NULL,
	"evidence_ids" jsonb NOT NULL,
	"version" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_actor_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "requirement_nodes" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"kind" text NOT NULL,
	"label" text NOT NULL,
	"value" jsonb,
	"status" text NOT NULL,
	"evidence_ids" jsonb NOT NULL,
	"source" text NOT NULL,
	"version" integer NOT NULL,
	"supersedes_node_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_actor_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"source_id" text NOT NULL,
	"version_number" integer NOT NULL,
	"parent_version_id" text,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"original_filename" text NOT NULL,
	"mime_type" text NOT NULL,
	"byte_size" integer NOT NULL,
	"sha256" text NOT NULL,
	"parser_name" text NOT NULL,
	"parser_version" text NOT NULL,
	"imported_at" timestamp with time zone NOT NULL,
	"imported_by_actor_id" text NOT NULL,
	"object_storage_key" text NOT NULL,
	"block_map" jsonb NOT NULL,
	"quality_warnings" jsonb NOT NULL,
	"canonical_text" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "artifacts" ADD CONSTRAINT "artifacts_classification_result_id_classification_results_id_fk" FOREIGN KEY ("classification_result_id") REFERENCES "public"."classification_results"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "baselines" ADD CONSTRAINT "baselines_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "baselines" ADD CONSTRAINT "baselines_frozen_by_actor_id_actors_id_fk" FOREIGN KEY ("frozen_by_actor_id") REFERENCES "public"."actors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_baseline_id_baselines_id_fk" FOREIGN KEY ("baseline_id") REFERENCES "public"."baselines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_submitted_by_actor_id_actors_id_fk" FOREIGN KEY ("submitted_by_actor_id") REFERENCES "public"."actors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classification_results" ADD CONSTRAINT "classification_results_change_request_id_change_requests_id_fk" FOREIGN KEY ("change_request_id") REFERENCES "public"."change_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classification_results" ADD CONSTRAINT "classification_results_baseline_id_baselines_id_fk" FOREIGN KEY ("baseline_id") REFERENCES "public"."baselines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_spans" ADD CONSTRAINT "evidence_spans_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_spans" ADD CONSTRAINT "evidence_spans_source_version_id_source_versions_id_fk" FOREIGN KEY ("source_version_id") REFERENCES "public"."source_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finding_acknowledgments" ADD CONSTRAINT "finding_acknowledgments_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "finding_acknowledgments" ADD CONSTRAINT "finding_acknowledgments_acknowledged_by_actor_id_actors_id_fk" FOREIGN KEY ("acknowledged_by_actor_id") REFERENCES "public"."actors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_actor_id_actors_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."actors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requirement_edges" ADD CONSTRAINT "requirement_edges_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requirement_edges" ADD CONSTRAINT "requirement_edges_created_by_actor_id_actors_id_fk" FOREIGN KEY ("created_by_actor_id") REFERENCES "public"."actors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requirement_nodes" ADD CONSTRAINT "requirement_nodes_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requirement_nodes" ADD CONSTRAINT "requirement_nodes_created_by_actor_id_actors_id_fk" FOREIGN KEY ("created_by_actor_id") REFERENCES "public"."actors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_versions" ADD CONSTRAINT "source_versions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_versions" ADD CONSTRAINT "source_versions_imported_by_actor_id_actors_id_fk" FOREIGN KEY ("imported_by_actor_id") REFERENCES "public"."actors"("id") ON DELETE no action ON UPDATE no action;