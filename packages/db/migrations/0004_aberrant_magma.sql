CREATE TYPE "public"."deletion_request_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "product_deletion_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid,
	"product_title" text NOT NULL,
	"product_slug" text NOT NULL,
	"requested_by" text,
	"status" "deletion_request_status" DEFAULT 'pending' NOT NULL,
	"reviewed_by" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "product_deletion_requests" ADD CONSTRAINT "product_deletion_requests_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_deletion_requests" ADD CONSTRAINT "product_deletion_requests_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_deletion_requests" ADD CONSTRAINT "product_deletion_requests_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_deletion_requests_status" ON "product_deletion_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_deletion_requests_product" ON "product_deletion_requests" USING btree ("product_id");