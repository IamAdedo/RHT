ALTER TABLE "orders" ADD COLUMN "receipt_code" varchar(24);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "receipt_hash" varchar(64);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "pickup_pin" varchar(4);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "paid_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_receipt_code_unique" UNIQUE("receipt_code");