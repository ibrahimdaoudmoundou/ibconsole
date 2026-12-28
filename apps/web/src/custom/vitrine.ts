/**
 * Vitrine publique de IBTech Console (console.ibtech.click), fichier conservé par le générateur.
 * L'accueil est remplacé par le relevé de toutes les applications (console/Catalogue.tsx).
 */
import type { ContenuVitrine } from '../vitrine/types';

export { AccueilConsole as Accueil } from '../console/Catalogue';

/** Menu de la vitrine et bouton d'essai propres à la console (l'essai choisit l'application). */
export const liens = [
  { to: '/#produits', label: 'Applications' },
  { to: '/#tarifs', label: 'Tarifs' },
  { to: '/securite', label: 'Sécurité' },
  { to: '/docs', label: 'Documentation' },
  { to: '/demande', label: 'Contact' },
];
export const lienEssai = '/essai';

export const vitrine: ContenuVitrine = {
  titre: 'Les logiciels de gestion IBTech, sous un seul compte.',
  sousTitre: 'École, clinique, commerce, hôtel, immobilier, église, ONG, cabinet, transport, production, courrier : une application par métier, pensée pour le Cameroun, payable par Mobile Money.',
  pourQui: ['Entreprises', 'Écoles', 'Cliniques', 'Églises', 'ONG', 'Administrations'],
  atouts: [
    { titre: 'Un compte pour tout', texte: 'Votre compte IBKeys ouvre toutes les applications IBTech de votre entreprise.' },
    { titre: 'Payé ici, comme ici', texte: 'Prix en FCFA, paiement MTN MoMo ou Orange Money, facture PDF.' },
    { titre: 'Vos données restent', texte: 'Fin d’abonnement : lecture seule, jamais d’effacement.' },
  ],
  fonctions: [],
  local: ['Montants en FCFA', 'MTN MoMo et Orange Money', 'Assistance WhatsApp', 'Conçu et maintenu par IBTech au Cameroun'],
  faq: [
    { q: 'Puis-je essayer avant de payer ?', r: 'Oui : chaque application s’essaie 30 jours gratuitement, sans moyen de paiement. Vous choisissez une formule à la fin de l’essai.' },
    { q: 'Que se passe-t-il si je ne paie pas à l’échéance ?', r: 'Vous gardez 7 jours de grâce. Ensuite l’application passe en lecture seule : vous consultez et exportez vos données, mais vous ne pouvez plus en ajouter tant que l’abonnement n’est pas renouvelé.' },
    { q: 'Comment payer ?', r: 'Depuis votre espace client (Mon compte) : la facture est établie, vous validez le paiement MTN MoMo ou Orange Money sur votre téléphone. Le virement et les espèces sont validés par IBTech à réception.' },
    { q: 'Mon entreprise peut-elle utiliser plusieurs applications ?', r: 'Oui. Chaque application a son abonnement, et le même compte IBKeys les ouvre toutes. Votre espace client les regroupe.' },
    { q: 'Puis-je installer l’application sur mon propre serveur ?', r: 'Oui, avec la solution propriétaire : licence achetée une fois, installation et formation par IBTech, maintenance annuelle en option.' },
    { q: 'Mes données sont-elles en sécurité ?', r: 'Connexion par IBKeys avec double authentification possible (IBAuth), chaque entreprise est isolée des autres, sauvegarde quotidienne.' },
  ],
  licence: { texte: 'Achetez l’application et installez-la sur votre serveur, avec votre nom de domaine. IBTech installe, forme vos équipes et assure la maintenance si vous le souhaitez.', inclus: ['Installation et mise en route', 'Formation des utilisateurs', 'Maintenance annuelle en option'] },
  surMesure: { texte: 'Nous adaptons l’application à vos processus : champs, documents, circuits de validation, connexion à vos outils.', exemples: ['Documents à votre en-tête', 'Connexion à vos outils existants', 'Reprise de vos données'] },
  guide: [
    { slug: 'demarrer', titre: 'Démarrer un essai', contenu: `## Demander l'essai\n\nCliquez sur **Essayer 30 jours gratuitement** et remplissez le formulaire : application, formule, nom de votre structure, **votre adresse** (par exemple *college-manguiers.school.ibtech.click*), vos coordonnées. Aucun compte n'est nécessaire à ce stade.\n\n## Validation par IBTech\n\nL'équipe IBTech examine chaque demande, en général sous 24 heures ouvrées. Rien n'est créé avant.\n\n## Après validation\n\n1. Vous recevez un e-mail d'**IBKeys** pour vérifier votre adresse et **définir votre mot de passe** (lien valable 72 heures).\n2. Votre **vitrine** est en ligne à votre adresse : partagez-la à vos clients.\n3. Votre **espace de gestion** s'ouvre depuis la vitrine (bouton *Espace de gestion*). Vous êtes responsable de la structure : vous invitez votre équipe depuis **Équipe** et personnalisez votre site depuis **Ma vitrine**.` },
    { slug: 'payer', titre: 'Payer son abonnement', contenu: `## Depuis Mon compte\n\n1. Sur l'application concernée, cliquez sur **Choisir une formule et payer** (ou **Renouveler**).\n2. Choisissez la formule et la période (1 mois ou 12 mois, dont 2 offerts), puis **Établir la facture**.\n3. Dans **À régler**, choisissez MTN MoMo ou Orange Money, saisissez le numéro à débiter et cliquez sur **Payer**.\n4. Validez sur votre téléphone avec votre code secret. La page se met à jour seule.\n\nLa facture et le reçu se téléchargent en PDF.\n\n## Échéances\n\n| Moment | Ce qui se passe |\n|---|---|\n| 7 jours avant | rappel par e-mail ou WhatsApp |\n| échéance | 7 jours de grâce, tout fonctionne |\n| après la grâce | lecture seule, données conservées |\n| paiement | réouverture immédiate |` },
    { slug: 'equipe', titre: 'Utilisateurs et accès', contenu: `## Inviter une personne\n\nDans l'application, menu **Équipe** : saisissez son e-mail et son rôle. Elle se connecte avec son propre compte IBKeys (même e-mail).\n\nLe nombre d'utilisateurs dépend de la formule : Essentiel 5, Pro 15, Entreprise sans limite.\n\n## Double authentification\n\nActivez IBAuth dans votre compte IBKeys : un code à usage unique vous sera demandé à chaque connexion.` },
    { slug: 'assistance', titre: 'Assistance', contenu: `## Nous joindre\n\n- Depuis **Mon compte**, rubrique **Assistance** : la demande est suivie avec un numéro.\n- Par la page **Contact** de ce site.\n\nIndiquez **Bloquante** si votre équipe ne peut plus travailler : elle est traitée en premier.` },
  ],
};
