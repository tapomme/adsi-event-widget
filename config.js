/**
 * config.js — Configuration du widget frontoffice
 *
 * C'est le SEUL fichier à modifier pour adapter le widget à votre instance Grist.
 * Ne pas committer ce fichier avec vos vraies valeurs si le dépôt est public.
 *
 * ─── COMMENT TROUVER VOS VALEURS ────────────────────────────────────────────
 *
 *  GRIST_API_URL
 *    URL de base de l'API Grist, sans slash final.
 *    La Suite Numérique : https://grist.numerique.gouv.fr/api
 *    Instance auto-hébergée : https://grist.votre-domaine.fr/api
 *
 *  GRIST_DOC_ID
 *    Identifiant du document Grist, visible dans l'URL quand vous êtes sur le document :
 *    https://grist.numerique.gouv.fr/o/EQUIPE/doc/XXXXXXXXXXXXXXXXXXXX
 *                                                   ↑ c'est cette partie
 *
 *  GRIST_API_KEY
 *    Clé API Grist à créer depuis votre profil :
 *    Menu utilisateur (en haut à droite) → Profile Settings → API → Manage API key
 *    ⚠️  Créez une clé DÉDIÉE avec permissions minimales (lecture Evenements +
 *        écriture Inscriptions). Cette clé sera visible dans le code source.
 *
 * ────────────────────────────────────────────────────────────────────────────
 */

const CONFIG = {

  // ── Instance Grist ─────────────────────────────────────────────────────
  GRIST_API_URL: 'https://grist.numerique.gouv.fr/api',

  // Identifiant du document (chaîne alphanumérique dans l'URL)
  // Org : ADSI / Workspace : register / Document : Inscriptions événements
  GRIST_DOC_ID: 'dt9agCsvjnAfuzpM71S3AL',

  // Clé API avec droits restreints (lecture Evenements + écriture Inscriptions)
  GRIST_API_KEY: '8b6dff8ca11aeea6c01066a32cd3c4804e86f000',

  // ── Noms des tables (ne modifier que si vous avez choisi d'autres noms) ──
  TABLE_EVENEMENTS:   'Evenements',
  TABLE_INSCRIPTIONS: 'Inscriptions',

};
