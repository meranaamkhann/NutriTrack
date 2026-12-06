CREATE TABLE "water_logs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"logged_date" date NOT NULL,
	"ml" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "water_logs_ml_range" CHECK ("water_logs"."ml" >= 0 AND "water_logs"."ml" <= 20000)
);
--> statement-breakpoint
ALTER TABLE "foods" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "recipe_logs" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
ALTER TABLE "water_logs" ADD CONSTRAINT "water_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "water_logs_user_date_unique" ON "water_logs" USING btree ("user_id","logged_date");--> statement-breakpoint
CREATE UNIQUE INDEX "foods_external_id_unique" ON "foods" USING btree ("external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "recipe_logs_user_idempotency_unique" ON "recipe_logs" USING btree ("user_id","idempotency_key");