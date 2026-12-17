// =========================================================
// TABDEB : seances.js
// Cartes Muscu et Étirements : cocher / décocher les séances
// de la semaine (lundi → dimanche, heure de Paris).
// Rien n'est jamais effacé tout seul : l'historique reste
// dans Supabase pour le futur bilan de l'année.
// =========================================================

// ---------- 1. Les dates (toujours en heure de Paris) ----------
const JOURS_COURTS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

// Renvoie la date du jour à Paris au format "2026-12-17"
// (le format en-CA donne justement AAAA-MM-JJ).
function aujourdhuiParis() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
}

// Ajoute (ou retire) des jours à une date "AAAA-MM-JJ".
// On se place à midi UTC pour éviter tout souci de changement d'heure.
function ajouterJours(dateTexte, nbJours) {
  const d = new Date(dateTexte + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + nbJours);
  return d.toISOString().slice(0, 10);
}

// Lundi et dimanche de la semaine en cours.
function semaineEnCours() {
  const aujourdhui = aujourdhuiParis();
  const jour = new Date(aujourdhui + 'T12:00:00Z').getUTCDay(); // 0 = dimanche, 1 = lundi...
  const depuisLundi = (jour + 6) % 7;                           // lundi → 0, dimanche → 6
  const lundi = ajouterJours(aujourdhui, -depuisLundi);
  return { aujourdhui, lundi, dimanche: ajouterJours(lundi, 6) };
}

// "2026-12-14" → "Lun 14"
function etiquetteJour(dateTexte) {
  const d = new Date(dateTexte + 'T12:00:00Z');
  return JOURS_COURTS[d.getUTCDay()] + ' ' + d.getUTCDate();
}

// ---------- 2. Les deux cartes ----------
// Dans index.html, chaque carte porte data-type et data-objectif.
const cartesSeances = document.querySelectorAll('.carte-seances');
let semaineAffichee = null;  // le lundi de la semaine affichée
let enCours = false;         // true pendant un enregistrement (évite les doubles clics)

// ---------- 3. Charger les séances de la semaine ----------
async function chargerSeances() {
  const { lundi, dimanche } = semaineEnCours();
  semaineAffichee = lundi;

  // RLS : Supabase ne renvoie QUE tes lignes, même sans filtre sur user_id.
  const { data, error } = await supabaseClient
    .from('seances')
    .select('id, type, date')
    .gte('date', lundi)       // date >= lundi
    .lte('date', dimanche)    // date <= dimanche
    .order('date')
    .order('cree_le');

  cartesSeances.forEach((carte) => {
    if (error) {
      afficherErreur(carte, 'Impossible de charger les séances (' + error.message + ').');
      return;
    }
    const seancesDuType = data.filter((s) => s.type === carte.dataset.type);
    dessinerCarte(carte, seancesDuType);
  });
}

// ---------- 4. Dessiner une carte ----------
function dessinerCarte(carte, seances) {
  const objectif = Number(carte.dataset.objectif);
  const nb = seances.length;
  const zoneRonds = carte.querySelector('.ronds');

  afficherErreur(carte, '');
  carte.querySelector('.compteur-chiffre').textContent = nb + '/' + objectif;
  carte.querySelector('.compteur-bravo').hidden = nb < objectif;
  carte.querySelector('.bouton-bonus').hidden = nb < objectif;
  // Barre de progression : plafonnée à 100 % même avec des séances bonus
  carte.querySelector('.barre-remplie').style.width = Math.min(100, (nb / objectif) * 100) + '%';

  zoneRonds.innerHTML = '';  // on vide puis on reconstruit

  // a) Un rond plein par séance faite (y compris les bonus)
  seances.forEach((seance, i) => {
    const rond = creerRond('fait', etiquetteJour(seance.date));
    rond.classList.toggle('bonus', i >= objectif);
    rond.setAttribute('aria-label', 'Séance du ' + etiquetteJour(seance.date) + ' : appuie pour l’annuler');
    rond.addEventListener('click', () => supprimerSeance(carte, seance));
    zoneRonds.appendChild(rond);
  });

  // b) Des ronds vides pour ce qu'il reste à faire
  for (let i = nb; i < objectif; i++) {
    const rond = creerRond('vide', 'À faire');
    rond.setAttribute('aria-label', 'Cocher une séance aujourd’hui');
    rond.addEventListener('click', () => ajouterSeance(carte));
    zoneRonds.appendChild(rond);
  }
}

// Fabrique un bouton rond + sa petite étiquette en dessous.
function creerRond(etat, texte) {
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'rond ' + etat;
  bouton.innerHTML =
    '<span class="rond-cercle">' + (etat === 'fait' ? '✓' : '') + '</span>' +
    '<span class="rond-texte">' + texte + '</span>';
  return bouton;
}

function afficherErreur(carte, message) {
  carte.querySelector('.seances-erreur').textContent = message;
}

// Désactive / réactive les boutons d'une carte pendant l'enregistrement.
function bloquerCarte(carte, bloque) {
  enCours = bloque;
  carte.querySelectorAll('button').forEach((b) => { b.disabled = bloque; });
}

// ---------- 5. Cocher : ajouter une séance aujourd'hui ----------
async function ajouterSeance(carte) {
  if (enCours) return;
  bloquerCarte(carte, true);

  // user_id n'est pas envoyé : Supabase le remplit tout seul (auth.uid()).
  const { error } = await supabaseClient
    .from('seances')
    .insert({ type: carte.dataset.type, date: aujourdhuiParis() });

  bloquerCarte(carte, false);
  if (error) {
    afficherErreur(carte, 'Pas enregistré : ' + error.message);
    return;
  }
  await chargerSeances();
}

// ---------- 6. Décocher : supprimer une séance ----------
async function supprimerSeance(carte, seance) {
  if (enCours) return;
  // Petite confirmation pour éviter un clic par erreur
  if (!confirm('Annuler la séance du ' + etiquetteJour(seance.date) + ' ?')) return;
  bloquerCarte(carte, true);

  const { error } = await supabaseClient.from('seances').delete().eq('id', seance.id);

  bloquerCarte(carte, false);
  if (error) {
    afficherErreur(carte, 'Pas supprimé : ' + error.message);
    return;
  }
  await chargerSeances();
}

// ---------- 7. Le bouton « Séance bonus » ----------
cartesSeances.forEach((carte) => {
  carte.querySelector('.bouton-bonus').addEventListener('click', () => ajouterSeance(carte));
});

// ---------- 8. Quand charger ? ----------
let connecte = false;

// a) À la connexion / à l'ouverture de la page avec une session.
//    setTimeout : Supabase conseille de ne pas l'appeler directement
//    à l'intérieur de onAuthStateChange (risque de blocage).
supabaseClient.auth.onAuthStateChange((evenement, session) => {
  connecte = session !== null;
  if (connecte && (evenement === 'INITIAL_SESSION' || evenement === 'SIGNED_IN')) {
    setTimeout(chargerSeances, 0);
  }
});

// b) Quand tu reviens sur l'onglet / l'appli (téléphone sorti de veille) :
//    on recharge, pour voir ce que tu as coché sur l'autre appareil.
document.addEventListener('visibilitychange', () => {
  if (connecte && document.visibilityState === 'visible') chargerSeances();
});

// c) Si la page reste ouverte la nuit de dimanche à lundi :
//    toutes les minutes, on vérifie si on a changé de semaine.
setInterval(() => {
  if (connecte && semaineEnCours().lundi !== semaineAffichee) chargerSeances();
}, 60000);
