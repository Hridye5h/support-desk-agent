ALTER TABLE "eval_results" ADD COLUMN "draft_body" text;--> statement-breakpoint
ALTER TABLE "eval_results" ADD COLUMN "coverage" real;--> statement-breakpoint
ALTER TABLE "eval_results" ADD COLUMN "confidence" real;--> statement-breakpoint
ALTER TABLE "eval_results" ADD COLUMN "missing_keywords" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "eval_results" ADD COLUMN "gate_reason" text;