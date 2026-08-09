CREATE TYPE "public"."prop_account_status" AS ENUM('ACTIVE', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."import_file_kind" AS ENUM('PERFORMANCE', 'FILLS');--> statement-breakpoint
CREATE TYPE "public"."import_status" AS ENUM('PREVIEWED', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'DUPLICATE', 'EXPIRED');--> statement-breakpoint
CREATE TYPE "public"."fill_action" AS ENUM('BUY', 'SELL');--> statement-breakpoint
CREATE TYPE "public"."trade_direction" AS ENUM('LONG', 'SHORT');--> statement-breakpoint
CREATE TYPE "public"."performance_fill_role" AS ENUM('BUY', 'SELL');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"impersonated_by" text,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"role" text,
	"banned" boolean DEFAULT false,
	"ban_reason" text,
	"ban_expires" timestamp,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prop_firms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "prop_firms_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "prop_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prop_firm_id" uuid NOT NULL,
	"external_account_id" text NOT NULL,
	"source_label" text NOT NULL,
	"alias" text,
	"status" "prop_account_status" DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"import_id" uuid NOT NULL,
	"kind" "import_file_kind" NOT NULL,
	"object_key" text NOT NULL,
	"source_display_name" text NOT NULL,
	"byte_size" bigint NOT NULL,
	"sha256" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "import_files_object_key_unique" UNIQUE("object_key")
);
--> statement-breakpoint
CREATE TABLE "imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prop_firm_id" uuid NOT NULL,
	"prop_account_id" uuid,
	"status" "import_status" DEFAULT 'PREVIEWED' NOT NULL,
	"authoritative_from" date,
	"authoritative_to" date,
	"performance_file_hash" text,
	"fills_file_hash" text,
	"performance_row_count" integer,
	"fill_row_count" integer,
	"result_counts" jsonb,
	"warnings" jsonb,
	"gross_pnl" numeric(24, 8),
	"total_commission" numeric(24, 8),
	"net_pnl" numeric(24, 8),
	"failure_code" text,
	"correlation_id" text NOT NULL,
	"duplicate_of_import_id" uuid,
	"created_by_user_id" text,
	"preview_expires_at" timestamp with time zone,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prop_account_id" uuid NOT NULL,
	"fill_id" text NOT NULL,
	"order_id" text,
	"contract_id" text,
	"timestamp_utc" timestamp with time zone NOT NULL,
	"source_trade_date" date NOT NULL,
	"action" "fill_action" NOT NULL,
	"quantity" numeric(24, 8) NOT NULL,
	"price" numeric(24, 8) NOT NULL,
	"contract" text NOT NULL,
	"product" text NOT NULL,
	"symbol" text NOT NULL,
	"commission" numeric(24, 8) NOT NULL,
	"source_row_number" integer NOT NULL,
	"source_hash" text NOT NULL,
	"first_import_id" uuid NOT NULL,
	"latest_import_id" uuid NOT NULL,
	"superseded_by_import_id" uuid,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "performance_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prop_account_id" uuid NOT NULL,
	"buy_fill_id" text NOT NULL,
	"sell_fill_id" text NOT NULL,
	"symbol" text NOT NULL,
	"price_format" text,
	"price_format_type" text,
	"tick_size" numeric(24, 8),
	"quantity" numeric(24, 8) NOT NULL,
	"buy_price" numeric(24, 8) NOT NULL,
	"sell_price" numeric(24, 8) NOT NULL,
	"gross_pnl" numeric(24, 8) NOT NULL,
	"bought_at_utc" timestamp with time zone NOT NULL,
	"sold_at_utc" timestamp with time zone NOT NULL,
	"entry_at_utc" timestamp with time zone NOT NULL,
	"exit_at_utc" timestamp with time zone NOT NULL,
	"source_trade_date" date NOT NULL,
	"direction" "trade_direction" NOT NULL,
	"duration_ms" bigint,
	"source_row_number" integer NOT NULL,
	"source_hash" text NOT NULL,
	"first_import_id" uuid NOT NULL,
	"latest_import_id" uuid NOT NULL,
	"superseded_by_import_id" uuid,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "performance_fill_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"performance_record_id" uuid NOT NULL,
	"fill_id" uuid NOT NULL,
	"role" "performance_fill_role" NOT NULL,
	"matched_quantity" numeric(24, 8) NOT NULL,
	"allocated_commission" numeric(24, 8) NOT NULL,
	"import_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "filter_presets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"filter" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prop_accounts" ADD CONSTRAINT "prop_accounts_prop_firm_id_prop_firms_id_fk" FOREIGN KEY ("prop_firm_id") REFERENCES "public"."prop_firms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_files" ADD CONSTRAINT "import_files_import_id_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."imports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "imports" ADD CONSTRAINT "imports_prop_firm_id_prop_firms_id_fk" FOREIGN KEY ("prop_firm_id") REFERENCES "public"."prop_firms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "imports" ADD CONSTRAINT "imports_prop_account_id_prop_accounts_id_fk" FOREIGN KEY ("prop_account_id") REFERENCES "public"."prop_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "imports" ADD CONSTRAINT "imports_duplicate_of_import_id_imports_id_fk" FOREIGN KEY ("duplicate_of_import_id") REFERENCES "public"."imports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "imports" ADD CONSTRAINT "imports_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fills" ADD CONSTRAINT "fills_prop_account_id_prop_accounts_id_fk" FOREIGN KEY ("prop_account_id") REFERENCES "public"."prop_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fills" ADD CONSTRAINT "fills_first_import_id_imports_id_fk" FOREIGN KEY ("first_import_id") REFERENCES "public"."imports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fills" ADD CONSTRAINT "fills_latest_import_id_imports_id_fk" FOREIGN KEY ("latest_import_id") REFERENCES "public"."imports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fills" ADD CONSTRAINT "fills_superseded_by_import_id_imports_id_fk" FOREIGN KEY ("superseded_by_import_id") REFERENCES "public"."imports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_records" ADD CONSTRAINT "performance_records_prop_account_id_prop_accounts_id_fk" FOREIGN KEY ("prop_account_id") REFERENCES "public"."prop_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_records" ADD CONSTRAINT "performance_records_first_import_id_imports_id_fk" FOREIGN KEY ("first_import_id") REFERENCES "public"."imports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_records" ADD CONSTRAINT "performance_records_latest_import_id_imports_id_fk" FOREIGN KEY ("latest_import_id") REFERENCES "public"."imports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_records" ADD CONSTRAINT "performance_records_superseded_by_import_id_imports_id_fk" FOREIGN KEY ("superseded_by_import_id") REFERENCES "public"."imports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_fill_links" ADD CONSTRAINT "performance_fill_links_performance_record_id_performance_records_id_fk" FOREIGN KEY ("performance_record_id") REFERENCES "public"."performance_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_fill_links" ADD CONSTRAINT "performance_fill_links_fill_id_fills_id_fk" FOREIGN KEY ("fill_id") REFERENCES "public"."fills"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_fill_links" ADD CONSTRAINT "performance_fill_links_import_id_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."imports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "filter_presets" ADD CONSTRAINT "filter_presets_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE UNIQUE INDEX "prop_accounts_firm_external_uidx" ON "prop_accounts" USING btree ("prop_firm_id","external_account_id");--> statement-breakpoint
CREATE INDEX "prop_accounts_status_idx" ON "prop_accounts" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "import_files_import_kind_uidx" ON "import_files" USING btree ("import_id","kind");--> statement-breakpoint
CREATE INDEX "import_files_hash_idx" ON "import_files" USING btree ("sha256");--> statement-breakpoint
CREATE UNIQUE INDEX "imports_correlation_uidx" ON "imports" USING btree ("correlation_id");--> statement-breakpoint
CREATE INDEX "imports_account_created_idx" ON "imports" USING btree ("prop_account_id","created_at");--> statement-breakpoint
CREATE INDEX "imports_status_idx" ON "imports" USING btree ("status");--> statement-breakpoint
CREATE INDEX "imports_duplicate_hash_idx" ON "imports" USING btree ("prop_account_id","performance_file_hash","fills_file_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "fills_account_source_uidx" ON "fills" USING btree ("prop_account_id","fill_id");--> statement-breakpoint
CREATE INDEX "fills_active_account_date_idx" ON "fills" USING btree ("is_active","prop_account_id","source_trade_date");--> statement-breakpoint
CREATE INDEX "fills_account_timestamp_idx" ON "fills" USING btree ("prop_account_id","timestamp_utc");--> statement-breakpoint
CREATE INDEX "fills_symbol_idx" ON "fills" USING btree ("symbol");--> statement-breakpoint
CREATE INDEX "fills_latest_import_idx" ON "fills" USING btree ("latest_import_id");--> statement-breakpoint
CREATE UNIQUE INDEX "performance_records_account_source_uidx" ON "performance_records" USING btree ("prop_account_id","buy_fill_id","sell_fill_id");--> statement-breakpoint
CREATE INDEX "performance_records_active_account_date_idx" ON "performance_records" USING btree ("is_active","prop_account_id","source_trade_date");--> statement-breakpoint
CREATE INDEX "performance_records_active_account_exit_idx" ON "performance_records" USING btree ("is_active","prop_account_id","exit_at_utc");--> statement-breakpoint
CREATE INDEX "performance_records_symbol_idx" ON "performance_records" USING btree ("symbol");--> statement-breakpoint
CREATE INDEX "performance_records_direction_idx" ON "performance_records" USING btree ("direction");--> statement-breakpoint
CREATE INDEX "performance_records_latest_import_idx" ON "performance_records" USING btree ("latest_import_id");--> statement-breakpoint
CREATE UNIQUE INDEX "performance_fill_links_source_uidx" ON "performance_fill_links" USING btree ("performance_record_id","fill_id","role");--> statement-breakpoint
CREATE INDEX "performance_fill_links_fill_idx" ON "performance_fill_links" USING btree ("fill_id");--> statement-breakpoint
CREATE INDEX "performance_fill_links_import_idx" ON "performance_fill_links" USING btree ("import_id");--> statement-breakpoint
CREATE UNIQUE INDEX "filter_presets_user_name_uidx" ON "filter_presets" USING btree ("user_id","name");