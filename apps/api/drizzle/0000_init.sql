CREATE TABLE "abonnement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_by" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"numero" varchar(255),
	"client_id" uuid NOT NULL,
	"produit_id" uuid NOT NULL,
	"formule_id" uuid NOT NULL,
	"etablissement" varchar(255) NOT NULL,
	"slug" varchar(255) NOT NULL,
	"statut" varchar(40) NOT NULL,
	"cycle" varchar(40) NOT NULL,
	"debut" date NOT NULL,
	"fin" date NOT NULL,
	"montant" integer,
	"synchro_le" timestamp with time zone,
	"synchro_erreur" text
);
--> statement-breakpoint
CREATE TABLE "client" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_by" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"nom" varchar(255) NOT NULL,
	"type" varchar(40),
	"contact" varchar(255),
	"telephone" varchar(32),
	"email" varchar(255),
	"ville" varchar(255),
	"niu" varchar(255),
	"source" varchar(40),
	"proprietaire_id" varchar(255),
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "communication" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_by" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"objet" varchar(255) NOT NULL,
	"canal" varchar(40) NOT NULL,
	"cible" varchar(40) NOT NULL,
	"client_id" uuid,
	"produit_id" uuid,
	"corps" text NOT NULL,
	"automatique" varchar(40),
	"statut" varchar(40) NOT NULL,
	"envoye_le" timestamp with time zone,
	"destinataires" integer,
	"auteur" varchar(255)
);
--> statement-breakpoint
CREATE TABLE "demande" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_by" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"numero" varchar(255),
	"type" varchar(40) NOT NULL,
	"produit_id" uuid,
	"nom" varchar(255) NOT NULL,
	"organisation" varchar(255),
	"telephone" varchar(32) NOT NULL,
	"email" varchar(255),
	"ville" varchar(255),
	"message" text,
	"statut" varchar(40) NOT NULL,
	"client_id" uuid,
	"assigne_a" varchar(255),
	"rdv" timestamp with time zone,
	"montant_devis" integer,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "facture" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_by" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"numero" varchar(255),
	"client_id" uuid NOT NULL,
	"abonnement_id" uuid,
	"licence_id" uuid,
	"objet" varchar(255) NOT NULL,
	"montant" integer NOT NULL,
	"periode_mois" integer,
	"statut" varchar(40) NOT NULL,
	"echeance" date,
	"payee_le" date
);
--> statement-breakpoint
CREATE TABLE "formule" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_by" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"produit_id" uuid NOT NULL,
	"code" varchar(40) NOT NULL,
	"nom" varchar(255) NOT NULL,
	"prix_mensuel" integer NOT NULL,
	"prix_annuel" integer NOT NULL,
	"utilisateurs_max" integer,
	"details" text,
	"actif" boolean DEFAULT false
);
--> statement-breakpoint
CREATE TABLE "licence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_by" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"numero" varchar(255),
	"client_id" uuid NOT NULL,
	"produit_id" uuid NOT NULL,
	"cle" varchar(255),
	"version" varchar(255),
	"installation" varchar(255),
	"achat_le" date NOT NULL,
	"montant" integer NOT NULL,
	"maintenance_jusquau" date,
	"statut" varchar(40) NOT NULL,
	"personnalisations" text
);
--> statement-breakpoint
CREATE TABLE "paiement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_by" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"numero" varchar(255),
	"facture_id" uuid NOT NULL,
	"montant" integer NOT NULL,
	"methode" varchar(40) NOT NULL,
	"telephone" varchar(32),
	"reference" varchar(255),
	"reference_externe" varchar(255),
	"statut" varchar(40) NOT NULL,
	"date" timestamp with time zone,
	"auteur" varchar(255)
);
--> statement-breakpoint
CREATE TABLE "produit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_by" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"code" varchar(255) NOT NULL,
	"nom" varchar(255) NOT NULL,
	"secteur" varchar(255),
	"accroche" varchar(255),
	"adresse" varchar(255),
	"api_url" varchar(255),
	"statut" varchar(40) NOT NULL,
	"multi_structure" boolean DEFAULT false,
	"prix_licence" integer,
	"maintenance_annuelle" integer,
	"ordre" integer
);
--> statement-breakpoint
CREATE TABLE "ticket" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"created_by" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"numero" varchar(255),
	"client_id" uuid NOT NULL,
	"produit_id" uuid,
	"objet" varchar(255) NOT NULL,
	"description" text NOT NULL,
	"priorite" varchar(40) NOT NULL,
	"statut" varchar(40) NOT NULL,
	"auteur" varchar(255),
	"reponse" text
);
--> statement-breakpoint
CREATE TABLE "compteurs" (
	"organisation_id" uuid NOT NULL,
	"cle" varchar(120) NOT NULL,
	"valeur" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "compteurs_organisation_id_cle_pk" PRIMARY KEY("organisation_id","cle")
);
--> statement-breakpoint
CREATE TABLE "journal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"user_id" varchar(64) NOT NULL,
	"action" varchar(20) NOT NULL,
	"entite" varchar(60) NOT NULL,
	"entite_id" uuid,
	"details" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "membres" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"user_id" varchar(64),
	"email" varchar(255) NOT NULL,
	"nom" varchar(160),
	"role" varchar(40) NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organisations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(63) NOT NULL,
	"nom" varchar(160) NOT NULL,
	"ville" varchar(120),
	"telephone" varchar(32),
	"devise" varchar(3) DEFAULT 'XAF' NOT NULL,
	"langue" varchar(2) DEFAULT 'fr' NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"abonnement_statut" varchar(20),
	"abonnement_fin" date,
	"abonnement_formule" varchar(40),
	"utilisateurs_max" integer,
	CONSTRAINT "organisations_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "paiements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"montant" integer NOT NULL,
	"methode" varchar(20) NOT NULL,
	"statut" varchar(20) DEFAULT 'EN_ATTENTE' NOT NULL,
	"telephone" varchar(32),
	"reference" varchar(120),
	"reference_externe" varchar(120),
	"objet_type" varchar(60),
	"objet_id" uuid,
	"donnees" jsonb,
	"created_by" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "abonnement" ADD CONSTRAINT "abonnement_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "abonnement" ADD CONSTRAINT "abonnement_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "abonnement" ADD CONSTRAINT "abonnement_produit_id_produit_id_fk" FOREIGN KEY ("produit_id") REFERENCES "public"."produit"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "abonnement" ADD CONSTRAINT "abonnement_formule_id_formule_id_fk" FOREIGN KEY ("formule_id") REFERENCES "public"."formule"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client" ADD CONSTRAINT "client_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "communication" ADD CONSTRAINT "communication_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "communication" ADD CONSTRAINT "communication_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "communication" ADD CONSTRAINT "communication_produit_id_produit_id_fk" FOREIGN KEY ("produit_id") REFERENCES "public"."produit"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demande" ADD CONSTRAINT "demande_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demande" ADD CONSTRAINT "demande_produit_id_produit_id_fk" FOREIGN KEY ("produit_id") REFERENCES "public"."produit"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demande" ADD CONSTRAINT "demande_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facture" ADD CONSTRAINT "facture_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facture" ADD CONSTRAINT "facture_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facture" ADD CONSTRAINT "facture_abonnement_id_abonnement_id_fk" FOREIGN KEY ("abonnement_id") REFERENCES "public"."abonnement"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facture" ADD CONSTRAINT "facture_licence_id_licence_id_fk" FOREIGN KEY ("licence_id") REFERENCES "public"."licence"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formule" ADD CONSTRAINT "formule_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formule" ADD CONSTRAINT "formule_produit_id_produit_id_fk" FOREIGN KEY ("produit_id") REFERENCES "public"."produit"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "licence" ADD CONSTRAINT "licence_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "licence" ADD CONSTRAINT "licence_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "licence" ADD CONSTRAINT "licence_produit_id_produit_id_fk" FOREIGN KEY ("produit_id") REFERENCES "public"."produit"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiement" ADD CONSTRAINT "paiement_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiement" ADD CONSTRAINT "paiement_facture_id_facture_id_fk" FOREIGN KEY ("facture_id") REFERENCES "public"."facture"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produit" ADD CONSTRAINT "produit_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket" ADD CONSTRAINT "ticket_produit_id_produit_id_fk" FOREIGN KEY ("produit_id") REFERENCES "public"."produit"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compteurs" ADD CONSTRAINT "compteurs_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal" ADD CONSTRAINT "journal_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membres" ADD CONSTRAINT "membres_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "abonnement_organisation_id_created_at_index" ON "abonnement" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE INDEX "abonnement_client_id_index" ON "abonnement" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "abonnement_produit_id_index" ON "abonnement" USING btree ("produit_id");--> statement-breakpoint
CREATE INDEX "abonnement_formule_id_index" ON "abonnement" USING btree ("formule_id");--> statement-breakpoint
CREATE UNIQUE INDEX "abonnement_organisation_id_numero_index" ON "abonnement" USING btree ("organisation_id","numero");--> statement-breakpoint
CREATE UNIQUE INDEX "abonnement_organisation_id_produit_id_slug_index" ON "abonnement" USING btree ("organisation_id","produit_id","slug");--> statement-breakpoint
CREATE INDEX "client_organisation_id_created_at_index" ON "client" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE INDEX "communication_organisation_id_created_at_index" ON "communication" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE INDEX "communication_client_id_index" ON "communication" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "communication_produit_id_index" ON "communication" USING btree ("produit_id");--> statement-breakpoint
CREATE INDEX "demande_organisation_id_created_at_index" ON "demande" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE INDEX "demande_produit_id_index" ON "demande" USING btree ("produit_id");--> statement-breakpoint
CREATE INDEX "demande_client_id_index" ON "demande" USING btree ("client_id");--> statement-breakpoint
CREATE UNIQUE INDEX "demande_organisation_id_numero_index" ON "demande" USING btree ("organisation_id","numero");--> statement-breakpoint
CREATE INDEX "facture_organisation_id_created_at_index" ON "facture" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE INDEX "facture_client_id_index" ON "facture" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "facture_abonnement_id_index" ON "facture" USING btree ("abonnement_id");--> statement-breakpoint
CREATE INDEX "facture_licence_id_index" ON "facture" USING btree ("licence_id");--> statement-breakpoint
CREATE UNIQUE INDEX "facture_organisation_id_numero_index" ON "facture" USING btree ("organisation_id","numero");--> statement-breakpoint
CREATE INDEX "formule_organisation_id_created_at_index" ON "formule" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE INDEX "formule_produit_id_index" ON "formule" USING btree ("produit_id");--> statement-breakpoint
CREATE UNIQUE INDEX "formule_organisation_id_produit_id_code_index" ON "formule" USING btree ("organisation_id","produit_id","code");--> statement-breakpoint
CREATE INDEX "licence_organisation_id_created_at_index" ON "licence" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE INDEX "licence_client_id_index" ON "licence" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "licence_produit_id_index" ON "licence" USING btree ("produit_id");--> statement-breakpoint
CREATE UNIQUE INDEX "licence_organisation_id_numero_index" ON "licence" USING btree ("organisation_id","numero");--> statement-breakpoint
CREATE INDEX "paiement_organisation_id_created_at_index" ON "paiement" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE INDEX "paiement_facture_id_index" ON "paiement" USING btree ("facture_id");--> statement-breakpoint
CREATE UNIQUE INDEX "paiement_organisation_id_numero_index" ON "paiement" USING btree ("organisation_id","numero");--> statement-breakpoint
CREATE INDEX "produit_organisation_id_created_at_index" ON "produit" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "produit_organisation_id_code_index" ON "produit" USING btree ("organisation_id","code");--> statement-breakpoint
CREATE INDEX "ticket_organisation_id_created_at_index" ON "ticket" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE INDEX "ticket_client_id_index" ON "ticket" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "ticket_produit_id_index" ON "ticket" USING btree ("produit_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ticket_organisation_id_numero_index" ON "ticket" USING btree ("organisation_id","numero");--> statement-breakpoint
CREATE INDEX "journal_organisation_id_created_at_index" ON "journal" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "membres_organisation_id_email_index" ON "membres" USING btree ("organisation_id","email");--> statement-breakpoint
CREATE INDEX "membres_user_id_index" ON "membres" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "paiements_organisation_id_created_at_index" ON "paiements" USING btree ("organisation_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "paiements_reference_externe_index" ON "paiements" USING btree ("reference_externe") WHERE reference_externe is not null;