CREATE TYPE "public"."order_status" AS ENUM('pending_payment', 'payment_verified', 'processing', 'out_for_delivery', 'ready_for_pickup', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."product_condition" AS ENUM('NEW', 'UK_USED_GRADE_A', 'UK_USED_GRADE_B', 'SECOND_HAND');--> statement-breakpoint
CREATE TYPE "public"."repair_status" AS ENUM('submitted', 'received', 'diagnosing', 'awaiting_approval', 'repairing', 'ready_for_pickup', 'completed');--> statement-breakpoint
CREATE TYPE "public"."solar_status" AS ENUM('lead_received', 'site_survey_scheduled', 'quote_sent', 'deposit_paid', 'installation_in_progress', 'commissioned');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('super_admin', 'sales_manager', 'repair_tech', 'solar_manager', 'customer');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "addresses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" text NOT NULL,
	"label" text,
	"recipient_name" text NOT NULL,
	"phone_number" text NOT NULL,
	"street" text NOT NULL,
	"city" text NOT NULL,
	"state" text,
	"is_default" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tracking_number" varchar(16) NOT NULL,
	"customer_id" text,
	"guest_info" jsonb,
	"total_amount" numeric(12, 2) NOT NULL,
	"payment_gateway" text NOT NULL,
	"payment_reference" text,
	"fulfillment_type" text NOT NULL,
	"current_status" "order_status" DEFAULT 'pending_payment',
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "orders_tracking_number_unique" UNIQUE("tracking_number"),
	CONSTRAINT "orders_payment_reference_unique" UNIQUE("payment_reference")
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"category" text NOT NULL,
	"condition" "product_condition" NOT NULL,
	"price" numeric(12, 2) NOT NULL,
	"stock_quantity" integer DEFAULT 0,
	"specs" jsonb,
	"testing_checklist" jsonb,
	"images" text[] NOT NULL,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "products_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "repair_tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ticket_number" varchar(16) NOT NULL,
	"customer_id" text,
	"guest_info" jsonb,
	"device_model" text NOT NULL,
	"fault_description" text NOT NULL,
	"estimated_cost" numeric(12, 2),
	"assigned_tech_id" text,
	"current_status" "repair_status" DEFAULT 'submitted',
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "repair_tickets_ticket_number_unique" UNIQUE("ticket_number")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "solar_projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_number" varchar(16) NOT NULL,
	"customer_id" text,
	"guest_info" jsonb,
	"property_type" text NOT NULL,
	"power_load_appliances" jsonb NOT NULL,
	"recommended_kva" text,
	"current_status" "solar_status" DEFAULT 'lead_received',
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "solar_projects_project_number_unique" UNIQUE("project_number")
);
--> statement-breakpoint
CREATE TABLE "status_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_id" uuid NOT NULL,
	"entity_type" text NOT NULL,
	"status" text NOT NULL,
	"notes" text,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"role" "user_role" DEFAULT 'customer' NOT NULL,
	"phone_number" text,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "addresses" ADD CONSTRAINT "addresses_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repair_tickets" ADD CONSTRAINT "repair_tickets_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repair_tickets" ADD CONSTRAINT "repair_tickets_assigned_tech_id_user_id_fk" FOREIGN KEY ("assigned_tech_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "solar_projects" ADD CONSTRAINT "solar_projects_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "status_audit_logs" ADD CONSTRAINT "status_audit_logs_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_account_user_id" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_addresses_customer_id" ON "addresses" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "idx_orders_customer_id" ON "orders" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "idx_products_category_condition" ON "products" USING btree ("category","condition");--> statement-breakpoint
CREATE INDEX "idx_repair_tickets_customer_id" ON "repair_tickets" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "idx_repair_tickets_assigned_tech" ON "repair_tickets" USING btree ("assigned_tech_id");--> statement-breakpoint
CREATE INDEX "idx_session_user_id" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_solar_projects_customer_id" ON "solar_projects" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "idx_status_audit_logs_entity" ON "status_audit_logs" USING btree ("entity_id","entity_type");