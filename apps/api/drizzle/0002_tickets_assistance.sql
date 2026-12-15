CREATE TABLE "ticket_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"ticket_id" uuid NOT NULL,
	"de_ibtech" boolean DEFAULT false NOT NULL,
	"interne" boolean DEFAULT false NOT NULL,
	"auteur" varchar(160) NOT NULL,
	"texte" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ticket" ALTER COLUMN "client_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "ticket" ADD COLUMN "etablissement" varchar(255);--> statement-breakpoint
ALTER TABLE "ticket" ADD COLUMN "etablissement_slug" varchar(255);--> statement-breakpoint
ALTER TABLE "ticket" ADD COLUMN "abonnement_id" uuid;--> statement-breakpoint
ALTER TABLE "ticket" ADD COLUMN "origine" varchar(40);--> statement-breakpoint
ALTER TABLE "ticket" ADD COLUMN "auteur_email" varchar(255);--> statement-breakpoint
ALTER TABLE "ticket" ADD COLUMN "a_repondre" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "ticket" ADD COLUMN "dernier_message" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ticket_messages" ADD CONSTRAINT "ticket_messages_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_messages" ADD CONSTRAINT "ticket_messages_ticket_id_ticket_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."ticket"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ticket_messages_ticket_idx" ON "ticket_messages" USING btree ("ticket_id","created_at");--> statement-breakpoint
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_abonnement_id_abonnement_id_fk" FOREIGN KEY ("abonnement_id") REFERENCES "public"."abonnement"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ticket_abonnement_id_index" ON "ticket" USING btree ("abonnement_id");