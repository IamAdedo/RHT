ALTER TABLE "addresses" ALTER COLUMN "is_default" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "current_status" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "stock_quantity" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "is_active" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "repair_tickets" ALTER COLUMN "current_status" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "solar_projects" ALTER COLUMN "current_status" SET NOT NULL;