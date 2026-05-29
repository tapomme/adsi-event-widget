/**
 * app.js — Logique du formulaire frontoffice d'inscription événement
 *
 * Flux :
 *  1. Lire ?eventId depuis l'URL
 *  2. Appeler l'API Grist pour charger l'événement (statut, dates, nom, email BC)
 *  3. Vérifier si les inscriptions sont ouvertes
 *  4. Afficher le formulaire ou un message contextuel
 *  5. À la soumission : valider, vérifier les doublons, insérer dans Grist
 *  6. Afficher la confirmation avec les instructions BC
 *
 * Configuration : voir config.js (chargé avant ce fichier par index.html).
 * La clé API doit avoir :
 *   - Lecture sur la table Evenements
 *   - Écriture sur la table Inscriptions
 */

'use strict';

// CONFIG est défini dans config.js, chargé en premier par index.html.
// Vérification de sécurité au démarrage.
if (typeof CONFIG === 'undefined') {
  throw new Error('config.js introuvable ou non chargé avant app.js. Vérifier index.html.');
}


/* ── Helpers ────────────────────────────────────────────────────────────── */

/**
 * Appel à l'API Grist.
 * @param {string} path  - chemin relatif, ex. '/docs/XXX/tables/Evenements/records'
 * @param {object} [opts] - options fetch (method, body, etc.)
 * @returns {Promise<object>} réponse JSON
 */
async function gristFetch(path, opts = {}) {
  const url = `${CONFIG.GRIST_API_URL}${path}`;
  const response = await fetch(url, {
    ...opts,
    headers: {
      'Authorization': `Bearer ${CONFIG.GRIST_API_KEY}`,
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Grist API ${response.status}: ${text}`);
  }
  return response.json();
}

/** Formater une date ISO en français (ex. "12 juin 2025"). */
function formatDate(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Afficher un état, masquer les autres. */
function showState(id) {
  ['state-loading', 'state-error', 'state-not-open', 'state-closed', 'state-form', 'state-success']
    .forEach(s => {
      const el = document.getElementById(s);
      if (el) el.classList.toggle('hidden', s !== id);
    });
}

/** Afficher/masquer l'erreur globale du formulaire. */
function setGlobalError(msg) {
  const el = document.getElementById('form-error-global');
  if (msg) {
    el.textContent = msg;
    el.classList.remove('hidden');
  } else {
    el.classList.add('hidden');
  }
}

/** Valider le formulaire ; retourne true si valide, false sinon. */
function validateForm(data) {
  let valid = true;

  const fields = [
    { id: 'prenom',           errId: 'prenom-error',        label: 'Le prénom' },
    { id: 'nom',              errId: 'nom-error',           label: 'Le nom' },
    { id: 'etablissement',    errId: 'etablissement-error', label: "L'établissement" },
    { id: 'type_inscription', errId: 'type-error',          label: "Le type d'inscription" },
  ];

  fields.forEach(({ id, errId, label }) => {
    const input = document.getElementById(id);
    const err   = document.getElementById(errId);
    if (!data[id] || data[id].trim() === '') {
      err.textContent = `${label} est obligatoire.`;
      input.setAttribute('aria-invalid', 'true');
      valid = false;
    } else {
      err.textContent = '';
      input.removeAttribute('aria-invalid');
    }
  });

  // Validation email
  const emailInput = document.getElementById('email');
  const emailErr   = document.getElementById('email-error');
  const emailRe    = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!data.email || !emailRe.test(data.email.trim())) {
    emailErr.textContent = 'Veuillez saisir une adresse e-mail valide.';
    emailInput.setAttribute('aria-invalid', 'true');
    valid = false;
  } else {
    emailErr.textContent = '';
    emailInput.removeAttribute('aria-invalid');
  }

  return valid;
}


/* ── Logique principale ─────────────────────────────────────────────────── */

/**
 * Charger les données d'un événement depuis Grist.
 * @param {number} eventId
 * @returns {Promise<object|null>} champs de l'événement, ou null si non trouvé
 */
async function loadEvent(eventId) {
  const data = await gristFetch(
    `/docs/${CONFIG.GRIST_DOC_ID}/tables/${CONFIG.TABLE_EVENEMENTS}/records`
    + `?filter={"id":[${eventId}]}`
  );
  if (!data.records || data.records.length === 0) return null;
  // Grist retourne { records: [{ id: X, fields: { ... } }] }
  return data.records[0].fields;
}

/**
 * Vérifier si un email est déjà inscrit à cet événement.
 * @param {string} email
 * @param {number} eventId
 * @returns {Promise<boolean>}
 */
async function isDuplicateEmail(email, eventId) {
  const encoded = encodeURIComponent(JSON.stringify({ email: [email] }));
  const data = await gristFetch(
    `/docs/${CONFIG.GRIST_DOC_ID}/tables/${CONFIG.TABLE_INSCRIPTIONS}/records`
    + `?filter=${encoded}`
  );
  if (!data.records || data.records.length === 0) return false;
  // Vérifier que c'est bien le même événement (Grist filter sur ref colonne)
  return data.records.some(r => r.fields.ref_evenement === eventId);
}

/**
 * Insérer une inscription dans Grist.
 * @param {object} fields - champs à insérer
 * @returns {Promise<object>} réponse Grist
 */
async function insertInscription(fields) {
  return gristFetch(
    `/docs/${CONFIG.GRIST_DOC_ID}/tables/${CONFIG.TABLE_INSCRIPTIONS}/records`,
    {
      method: 'POST',
      body: JSON.stringify({ records: [{ fields }] }),
    }
  );
}


/* ── Initialisation ─────────────────────────────────────────────────────── */

async function init() {
  // 1. Lire l'eventId depuis l'URL
  const params  = new URLSearchParams(window.location.search);
  const rawId   = params.get('eventId');
  const eventId = parseInt(rawId, 10);

  if (!rawId || isNaN(eventId) || eventId <= 0) {
    document.getElementById('error-message').textContent =
      'Lien d\'inscription invalide (paramètre eventId manquant ou incorrect).';
    showState('state-error');
    return;
  }

  // 2. Charger l'événement
  let event;
  try {
    event = await loadEvent(eventId);
  } catch (err) {
    console.error('Erreur chargement événement :', err);
    document.getElementById('error-message').textContent =
      'Impossible de joindre le service d\'inscription. Veuillez réessayer plus tard.';
    showState('state-error');
    return;
  }

  if (!event) {
    document.getElementById('error-message').textContent =
      'Événement introuvable. Vérifiez le lien reçu par email.';
    showState('state-error');
    return;
  }

  // 3. Vérifier les dates et le statut
  const now         = new Date();
  const dateOuverture = event.date_ouverture ? new Date(event.date_ouverture) : null;
  const dateCloture   = event.date_cloture   ? new Date(event.date_cloture)   : null;
  const statut        = (event.statut || '').toLowerCase();

  if (statut === 'archivé' || statut === 'archive') {
    document.getElementById('event-name-closed').textContent = event.nom || 'Événement';
    showState('state-closed');
    return;
  }

  if (statut === 'fermé' || statut === 'ferme' || statut === 'complet') {
    document.getElementById('event-name-closed').textContent = event.nom || 'Événement';
    showState('state-closed');
    return;
  }

  if (dateOuverture && now < dateOuverture) {
    document.getElementById('event-name-not-open').textContent = event.nom || 'Événement';
    document.getElementById('not-open-message').textContent =
      `Les inscriptions ouvriront le ${formatDate(event.date_ouverture)}.`;
    showState('state-not-open');
    return;
  }

  if (dateCloture && now > dateCloture) {
    document.getElementById('event-name-closed').textContent = event.nom || 'Événement';
    showState('state-closed');
    return;
  }

  // 4. Afficher le formulaire
  document.getElementById('event-name-form').textContent = event.nom || 'Inscription';

  const details = [
    event.date_evenement ? `📅 ${formatDate(event.date_evenement)}` : null,
    event.lieu           ? `📍 ${event.lieu}`                        : null,
    dateCloture          ? `⏱ Clôture le ${formatDate(event.date_cloture)}` : null,
  ].filter(Boolean).join('  ·  ');
  document.getElementById('event-details').textContent = details;

  // Mettre le titre de la page
  document.title = `Inscription — ${event.nom || 'Événement'}`;

  showState('state-form');

  // 5. Gérer la soumission
  document.getElementById('registration-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    setGlobalError('');

    const formData = {
      prenom:           document.getElementById('prenom').value.trim(),
      nom:              document.getElementById('nom').value.trim(),
      etablissement:    document.getElementById('etablissement').value.trim(),
      email:            document.getElementById('email').value.trim().toLowerCase(),
      type_inscription: document.getElementById('type_inscription').value,
    };

    // Validation locale
    if (!validateForm(formData)) return;

    // Désactiver le bouton + spinner
    const btn     = document.getElementById('submit-btn');
    const label   = document.getElementById('submit-label');
    const spinner = document.getElementById('submit-spinner');
    btn.disabled = true;
    label.textContent = 'Envoi en cours…';
    spinner.classList.remove('hidden');

    try {
      // Vérifier doublon
      const duplicate = await isDuplicateEmail(formData.email, eventId);
      if (duplicate) {
        setGlobalError(
          'Cette adresse e-mail est déjà enregistrée pour cet événement. ' +
          'Si vous pensez qu\'il s\'agit d\'une erreur, contactez les organisateurs.'
        );
        btn.disabled = false;
        label.textContent = 'S\'inscrire';
        spinner.classList.add('hidden');
        return;
      }

      // Insérer l'inscription
      await insertInscription({
        ref_evenement:             eventId,
        nom:                       formData.nom,
        prenom:                    formData.prenom,
        etablissement:             formData.etablissement,
        type_inscription:          formData.type_inscription,
        email:                     formData.email,
        statut:                    'en_attente',
        email_confirmation_envoye: false,
        email_bc_envoye:           false,
        inscription_manuelle:      false,
        // date_inscription est calculée par formule Grist (NOW())
      });

      // Afficher la confirmation
      const emailBc = event.email_bc || 'l\'adresse indiquée par les organisateurs';
      document.getElementById('success-intro').textContent =
        `Bonjour ${formData.prenom} ${formData.nom}, votre inscription à « ${event.nom} » a bien été enregistrée.`;
      document.getElementById('bc-email-display').textContent = emailBc;
      document.getElementById('success-email-display').textContent = formData.email;

      showState('state-success');

    } catch (err) {
      console.error('Erreur inscription :', err);
      setGlobalError(
        'Une erreur technique est survenue lors de l\'enregistrement. ' +
        'Veuillez réessayer ou contacter les organisateurs.'
      );
      btn.disabled = false;
      label.textContent = 'S\'inscrire';
      spinner.classList.add('hidden');
    }
  });
}

// Lancer l'initialisation au chargement de la page
document.addEventListener('DOMContentLoaded', init);
