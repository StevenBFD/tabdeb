// =========================================================
// TABDEB : app.js
// Étape 2 : afficher la date du jour et la bonne bannière.
// =========================================================

// ---------- 1. Les bannières disponibles ----------
// Une ligne par mois déjà dessiné. Clé = numéro du mois (1 = janvier).
// "sombre: true" = ciel de nuit, donc texte crème pour rester lisible.
// Un mois absent de la liste utilise la bannière par défaut.
const BANNIERES = {
  12: { fichier: '12-decembre.svg', sombre: true, description: 'Soirée de décembre : village enneigé et sapin de Noël illuminé' },
};
const BANNIERE_DEFAUT = { fichier: 'defaut.svg', sombre: false, description: 'Collines au soleil couchant' };

// ---------- 2. La date, à l'heure de Paris ----------
// Intl.DateTimeFormat est l'outil intégré au navigateur pour écrire
// une date "à la française". On force le fuseau Europe/Paris pour que
// la date soit juste même si le téléphone est mal réglé.
const FUSEAU = 'Europe/Paris';

function dateDuJour() {
  const maintenant = new Date();
  const jour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: FUSEAU }).format(maintenant);
  const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: FUSEAU }).format(maintenant);
  const mois = Number(new Intl.DateTimeFormat('fr-FR', { month: 'numeric', timeZone: FUSEAU }).format(maintenant));
  return { jour, date, mois };
}

// ---------- 3. Mode test ----------
// Ajoute ?mois=4 à la fin de l'adresse pour voir la bannière d'avril
// sans attendre avril. Sans ?mois=..., on prend le vrai mois.
function moisAffiche(vraiMois) {
  const test = Number(new URLSearchParams(window.location.search).get('mois'));
  return test >= 1 && test <= 12 ? test : vraiMois;
}

// ---------- 4. Mettre la bannière à jour ----------
function afficherBanniere() {
  const { jour, date, mois } = dateDuJour();

  document.getElementById('banniere-jour').textContent = jour;
  document.getElementById('banniere-date').textContent = date;

  const banniere = BANNIERES[moisAffiche(mois)] || BANNIERE_DEFAUT;
  const image = document.getElementById('banniere-fond');
  const chemin = 'img/bannieres/' + banniere.fichier;
  if (!image.src.endsWith(chemin)) image.src = chemin; // évite de recharger l'image pour rien
  image.alt = banniere.description;

  // Ajoute ou retire la classe "sombre" (texte crème) selon le mois
  document.getElementById('banniere').classList.toggle('sombre', banniere.sombre);
}

// ---------- 5. Lancement ----------
afficherBanniere();
// On revérifie chaque minute : si la page reste ouverte après minuit,
// la date (et le mois) changent tout seuls.
setInterval(afficherBanniere, 60 * 1000);