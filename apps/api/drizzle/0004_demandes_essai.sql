CREATE TABLE "demandes_essai" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"numero" varchar(40) NOT NULL,
	"produit" varchar(40) NOT NULL,
	"formule" varchar(20) DEFAULT 'PRO' NOT NULL,
	"etablissement" varchar(160) NOT NULL,
	"slug" varchar(63) NOT NULL,
	"type_structure" varchar(40),
	"ville" varchar(120),
	"nom" varchar(160) NOT NULL,
	"email" varchar(255) NOT NULL,
	"telephone" varchar(32) NOT NULL,
	"message" text,
	"statut" varchar(20) DEFAULT 'EN_ATTENTE' NOT NULL,
	"motif" text,
	"traite_par" varchar(160),
	"traite_le" timestamp with time zone,
	"compte_ibkeys" varchar(64),
	"abonnement_id" uuid,
	"erreur" text,
	"ip" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "demandes_essai" ADD CONSTRAINT "demandes_essai_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "demandes_essai_statut_idx" ON "demandes_essai" USING btree ("organisation_id","statut","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "demandes_essai_adresse_uq" ON "demandes_essai" USING btree ("produit","slug") WHERE statut <> 'REFUSEE';