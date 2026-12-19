CREATE TABLE "article" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_by" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"titre" varchar(255) NOT NULL,
	"produit_id" uuid,
	"categorie" varchar(40) NOT NULL,
	"resume" varchar(255),
	"contenu" text NOT NULL,
	"mots_cles" varchar(255),
	"publie" boolean DEFAULT false,
	"ordre" integer
);
--> statement-breakpoint
ALTER TABLE "ticket_messages" ADD COLUMN "genre" varchar(20) DEFAULT 'MESSAGE' NOT NULL;--> statement-breakpoint
ALTER TABLE "ticket_messages" ADD COLUMN "lien" text;--> statement-breakpoint
ALTER TABLE "article" ADD CONSTRAINT "article_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article" ADD CONSTRAINT "article_produit_id_produit_id_fk" FOREIGN KEY ("produit_id") REFERENCES "public"."produit"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "article_organisation_id_created_at_index" ON "article" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE INDEX "article_produit_id_index" ON "article" USING btree ("produit_id");