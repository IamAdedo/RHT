CREATE TYPE "public"."trade_in_status" AS ENUM('pending', 'offered', 'accepted', 'rejected');--> statement-breakpoint
CREATE TABLE "trade_in_quotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" varchar(16) NOT NULL,
	"customer_id" text,
	"contact_name" text,
	"contact_phone" text,
	"contact_email" text,
	"device_model_id" text NOT NULL,
	"device_model_name" text NOT NULL,
	"storage_gb" integer NOT NULL,
	"battery_health" integer,
	"biometric_works" boolean NOT NULL,
	"screen_condition" text NOT NULL,
	"body_condition" text NOT NULL,
	"account_removed" boolean NOT NULL,
	"repaired" boolean NOT NULL,
	"has_box" boolean NOT NULL,
	"target_product_id" uuid,
	"clean_value" numeric(12, 2) NOT NULL,
	"trade_in_value" numeric(12, 2) NOT NULL,
	"cash_offer" numeric(12, 2),
	"status" "trade_in_status" DEFAULT 'pending' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trade_in_quotes_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
ALTER TABLE "trade_in_quotes" ADD CONSTRAINT "trade_in_quotes_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trade_in_quotes" ADD CONSTRAINT "trade_in_quotes_target_product_id_products_id_fk" FOREIGN KEY ("target_product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_trade_in_quotes_customer" ON "trade_in_quotes" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "idx_trade_in_quotes_status" ON "trade_in_quotes" USING btree ("status");