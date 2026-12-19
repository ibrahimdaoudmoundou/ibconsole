/**
 * Base de connaissances : articles de départ, communs à toutes les applications IBTech.
 * Posés une seule fois (marque « AideInitiale » dans le journal) : l'équipe peut ensuite les modifier ou les supprimer
 * depuis la console (Assistance → Articles d'aide) sans qu'ils reviennent.
 */
import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { journal } from '../db/core.js';
import { tArticle } from '../db/schema.js';

type Categorie = 'DEMARRAGE' | 'COMPTE' | 'UTILISATION' | 'FACTURATION' | 'DEPANNAGE';
interface ArticleDepart { titre: string; categorie: Categorie; resume: string; motsCles: string; contenu: string }

export const ARTICLES_DEPART: ArticleDepart[] = [
  {
    titre: 'Se connecter à votre application', categorie: 'DEMARRAGE',
    resume: 'La connexion passe par IBKeys, le compte unique IBTech, avec double authentification possible.',
    motsCles: 'connexion, connecter, mot de passe, identifiant, IBKeys, login, compte',
    contenu: `Toutes les applications IBTech utilisent IBKeys, votre compte unique IBTech.

1. Ouvrez l'adresse de votre application et cliquez sur « Se connecter ».
2. Saisissez l'adresse e-mail et le mot de passe de votre compte IBKeys.
3. Si la double authentification (IBAuth) est activée, saisissez le code affiché sur votre téléphone.

Mot de passe oublié : sur la page de connexion, cliquez sur « Mot de passe oublié ? » et suivez le lien reçu par e-mail.

Vous voyez « aucune structure » après la connexion ? Votre compte n'a pas encore été invité dans une structure : demandez au responsable de votre structure de vous inviter (voir « Inviter un collègue »).`,
  },
  {
    titre: 'Inviter un collègue et choisir son rôle', categorie: 'COMPTE',
    resume: 'Le responsable invite chaque personne par son e-mail et lui donne un rôle adapté à son travail.',
    motsCles: 'inviter, invitation, utilisateur, collègue, rôle, droits, équipe, membre',
    contenu: `Seul un responsable (rôle de direction) peut inviter.

1. Ouvrez le menu « Équipe ».
2. Cliquez sur « Inviter », saisissez l'adresse e-mail de la personne et choisissez son rôle.
3. La personne se connecte avec IBKeys en utilisant cette même adresse : elle arrive directement dans votre structure.

Le rôle décide de ce que la personne peut voir et modifier. Donnez toujours le rôle le plus limité qui lui permet de travailler. Le nombre d'utilisateurs dépend de votre formule d'abonnement.`,
  },
  {
    titre: 'Mettre le nom, le logo et les coordonnées de votre structure', categorie: 'DEMARRAGE',
    resume: 'La page « Ma structure » personnalise l’application et les documents PDF (reçus, factures…).',
    motsCles: 'logo, structure, coordonnées, adresse, téléphone, NIU, couleur, personnaliser, PDF, entête',
    contenu: `Ouvrez « Ma structure » (en haut de l'écran, sur le nom de votre structure).

- Nom et sigle : affichés dans l'application et sur les documents.
- Logo : image PNG ou JPEG, carrée de préférence. Il est réduit automatiquement.
- Coordonnées : adresse, ville, téléphone, e-mail, site web, NIU et registre du commerce. Elles apparaissent en pied des documents PDF.
- Couleur : la couleur principale de votre structure dans l'application.

Les documents déjà téléchargés ne changent pas : générez-les de nouveau pour voir le nouveau logo.`,
  },
  {
    titre: 'Comprendre votre abonnement, l’essai gratuit et le renouvellement', categorie: 'FACTURATION',
    resume: 'Essai de 30 jours, puis abonnement mensuel ou annuel payable par Mobile Money ; rappels avant l’échéance.',
    motsCles: 'abonnement, essai, paiement, renouvellement, échéance, facture, Mobile Money, Orange Money, MTN, lecture seule, expiré',
    contenu: `- Essai : 30 jours avec toutes les fonctions de votre formule.
- Abonnement : mensuel ou annuel, payable par Orange Money, MTN Mobile Money ou virement. Vos factures sont dans votre espace client IBTech.
- Rappels : vous êtes prévenu avant l'échéance, puis le jour même.
- Après l'échéance : l'application passe en lecture seule. Vos données restent intactes et consultables ; tout redevient modifiable dès le paiement.

Le bandeau en haut de l'application indique toujours l'état de votre abonnement et le lien pour payer.`,
  },
  {
    titre: 'L’application met du temps à s’ouvrir', categorie: 'DEPANNAGE',
    resume: 'Le premier chargement après une longue pause peut prendre jusqu’à une minute ; ensuite tout est rapide.',
    motsCles: 'lent, lenteur, chargement, attente, ne charge pas, page blanche, temps, réveil',
    contenu: `Si l'application n'a pas été utilisée depuis un moment, son premier chargement peut prendre jusqu'à une minute : patientez sans recharger la page.

Si le problème continue :
1. Vérifiez votre connexion internet (ouvrez un autre site).
2. Rechargez la page (touche F5 ou glisser vers le bas sur mobile).
3. Essayez un autre navigateur (Chrome, Firefox, Edge) à jour.
4. Toujours bloqué ? Écrivez à l'assistance en précisant l'heure et ce que vous voyez à l'écran (une capture aide beaucoup).`,
  },
  {
    titre: 'Un document PDF ne s’affiche pas ou ne se télécharge pas', categorie: 'DEPANNAGE',
    resume: 'Autorisez les téléchargements et les fenêtres de votre application dans le navigateur.',
    motsCles: 'PDF, document, imprimer, télécharger, reçu, facture, bulletin, impression',
    contenu: `1. Votre navigateur bloque peut-être la fenêtre : regardez l'icône dans la barre d'adresse et autorisez les fenêtres pour l'application.
2. Sur téléphone, le PDF peut s'ouvrir dans l'application « Fichiers » ou « Téléchargements ».
3. Pour imprimer, ouvrez le PDF puis utilisez la commande Imprimer de votre lecteur PDF.

Le logo ou les coordonnées manquent sur le document ? Complétez « Ma structure », puis générez le document de nouveau.`,
  },
  {
    titre: 'Vos données : sauvegarde, confidentialité, export', categorie: 'COMPTE',
    resume: 'Vos données vous appartiennent : elles sont sauvegardées, protégées par les rôles et exportables.',
    motsCles: 'données, sauvegarde, confidentialité, export, excel, sécurité, perte, supprimer',
    contenu: `- Accès : chaque personne ne voit que ce que son rôle permet. Les actions importantes sont tracées dans le journal.
- Connexion : par IBKeys, avec double authentification possible (IBAuth).
- Export : la plupart des listes s'exportent depuis leur écran.
- Fin de contrat : vous pouvez demander l'export complet de vos données, puis leur suppression.

Pour toute question sur vos données, écrivez à l'assistance IBTech.`,
  },
  {
    titre: 'Bien écrire à l’assistance IBTech', categorie: 'UTILISATION',
    resume: 'Un objet clair, ce que vous faisiez, ce que vous attendiez, et une capture : la réponse arrive plus vite.',
    motsCles: 'assistance, support, ticket, aide, contacter, problème, appel, partage d’écran',
    contenu: `Dans « Assistance IBTech », cliquez sur « Nouvelle demande » :

- Objet : en quelques mots (« Impossible d'imprimer le reçu n° 12 »).
- Description : ce que vous faisiez, ce qui s'est passé, ce que vous attendiez.
- Urgence : « Bloquante » seulement si vous ne pouvez plus travailler.

IBTech vous répond dans le fil de la demande ; vous êtes prévenu dans l'application et par e-mail. Si c'est plus simple, IBTech peut vous proposer un appel avec partage d'écran, ou une assistance à distance sur votre ordinateur, toujours avec votre accord.`,
  },
];

/** Pose les articles de départ une seule fois par console. */
export async function assurerArticles(db: Db, orgId: string) {
  const [deja] = await db.select({ id: journal.id }).from(journal).where(and(eq(journal.organisationId, orgId), eq(journal.entite, 'AideInitiale'))).limit(1);
  if (deja) return 0;
  await db.transaction(async (tx) => {
    let ordre = 0;
    for (const a of ARTICLES_DEPART) {
      ordre += 10;
      await tx.insert(tArticle).values({ organisationId: orgId, createdBy: 'console', titre: a.titre, categorie: a.categorie, resume: a.resume, motsCles: a.motsCles, contenu: a.contenu, publie: true, ordre });
    }
    await tx.insert(journal).values({ organisationId: orgId, userId: 'console', action: 'CREATE', entite: 'AideInitiale', entiteId: orgId, details: { articles: ARTICLES_DEPART.length } });
  });
  return ARTICLES_DEPART.length;
}
