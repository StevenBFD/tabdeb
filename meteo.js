// =========================================================
// TABDEB : meteo.js
// Météo de Saint-Nazaire avec Open-Meteo (gratuit, sans clé,
// aucune donnée perso envoyée : juste la position de la ville).
// + pluie ou neige animée dans la bannière.
// + clic sur aujourd'hui ou un jour : fenêtre heure par heure.
// =========================================================

// ---------- 1. Réglages ----------
// La ville par défaut. Une autre ville choisie dans l'appli est retenue
// dans le navigateur (localStorage) : chaque appareil garde son choix.
const VILLE_DEFAUT = { nom: 'Saint-Nazaire', latitude: 47.2735, longitude: -2.2138 };
const CLE_VILLE = 'tabdeb-ville';

function villeActuelle() {
  try {
    const v = JSON.parse(localStorage.getItem(CLE_VILLE));
    if (v && typeof v.nom === 'string' && Number.isFinite(v.latitude) && Number.isFinite(v.longitude)) return v;
  } catch (e) { /* valeur abîmée : on ignore */ }
  return VILLE_DEFAUT;
}

// L'adresse à demander à Open-Meteo pour une ville donnée
function adresseMeteo(ville) {
  return 'https://api.open-meteo.com/v1/forecast'
  + '?latitude=' + ville.latitude + '&longitude=' + ville.longitude
  + '&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
  + '&hourly=temperature_2m,weather_code,precipitation_probability,is_day'
  + '&timezone=Europe%2FParis&forecast_days=7';
}

const zoneMeteo = document.getElementById('meteo-contenu');
const animationBanniere = document.getElementById('banniere-meteo');
const fenetreHeures = document.getElementById('fenetre-meteo');
const titreHeures = document.getElementById('meteo-heures-titre');
const listeHeures = document.getElementById('meteo-heures');
document.getElementById('bouton-fermer-meteo').addEventListener('click', () => fenetreHeures.close());

const boutonVille = document.getElementById('bouton-ville');
const fenetreVille = document.getElementById('fenetre-ville');
const formVille = document.getElementById('form-ville');
const champVille = document.getElementById('champ-ville');
const resultatsVille = document.getElementById('resultats-ville');
const erreurVille = document.getElementById('ville-erreur');

let derniereMeteo = null;   // les dernières données reçues, pour la fenêtre heure par heure

// ---------- 2. Traduire les codes météo ----------
// Open-Meteo donne un numéro (code « WMO »). On le traduit en icône + texte.
function decrireMeteo(code, estJour) {
  if (code === 0) return { icone: estJour ? '☀️' : '🌙', texte: 'Ciel dégagé' };
  if (code === 1) return { icone: estJour ? '🌤️' : '🌙', texte: 'Plutôt dégagé' };
  if (code === 2) return { icone: '⛅', texte: 'Partiellement nuageux' };
  if (code === 3) return { icone: '☁️', texte: 'Couvert' };
  if (code === 45 || code === 48) return { icone: '🌫️', texte: 'Brouillard' };
  if (code >= 51 && code <= 57) return { icone: '🌦️', texte: 'Bruine' };
  if (code >= 61 && code <= 67) return { icone: '🌧️', texte: code === 61 ? 'Pluie faible' : 'Pluie' };
  if (code >= 71 && code <= 77) return { icone: '❄️', texte: 'Neige' };
  if (code >= 80 && code <= 82) return { icone: '🌦️', texte: 'Averses' };
  if (code === 85 || code === 86) return { icone: '🌨️', texte: 'Averses de neige' };
  if (code >= 95) return { icone: '⛈️', texte: 'Orage' };
  return { icone: '🌡️', texte: 'Météo' };
}

// Quelle animation pour la bannière ? 'pluie', 'neige' ou rien
function typeAnimation(code) {
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'neige';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'pluie';
  return null;
}

// ---------- 3. Charger ----------
async function chargerMeteo() {
  try {
    const ville = villeActuelle();
    boutonVille.textContent = '📍 ' + ville.nom;
    const reponse = await fetch(adresseMeteo(ville));
    if (!reponse.ok) throw new Error('réponse ' + reponse.status);
    const donnees = await reponse.json();
    derniereMeteo = donnees;
    afficherMeteo(donnees);
    animerBanniere(typeAnimation(donnees.current.weather_code));
  } catch (erreur) {
    // Pas de réseau, ou Open-Meteo indisponible : on le dit simplement
    zoneMeteo.innerHTML = '';
    zoneMeteo.appendChild(creer('p', 'bientot', 'Météo indisponible pour le moment.'));
  }
}

// ---------- 4. Afficher la carte ----------
function afficherMeteo(donnees) {
  const actuel = donnees.current;
  const jours = donnees.daily;
  const maintenant = decrireMeteo(actuel.weather_code, actuel.is_day === 1);

  zoneMeteo.innerHTML = '';

  // a) Maintenant : grosse icône + température + description
  // C'est un bouton : un clic ouvre le détail heure par heure d'aujourd'hui
  const blocActuel = creer('button', 'meteo-actuel');
  blocActuel.type = 'button';
  blocActuel.setAttribute('aria-label', 'Voir la météo heure par heure d’aujourd’hui');
  blocActuel.addEventListener('click', () => ouvrirHeures(jours.time[0], true));
  blocActuel.appendChild(creer('span', 'meteo-icone', maintenant.icone));
  const textes = creer('span', 'meteo-textes');   // span : seul type permis dans un bouton
  textes.appendChild(creer('span', 'meteo-temp', Math.round(actuel.temperature_2m) + '°'));
  textes.appendChild(creer('span', 'meteo-desc', maintenant.texte));
  textes.appendChild(creer('span', 'meteo-details',
    'Ressenti ' + Math.round(actuel.apparent_temperature) + '° · Vent ' + Math.round(actuel.wind_speed_10m) + ' km/h'));
  blocActuel.appendChild(textes);
  // Min / max du jour, à droite
  blocActuel.appendChild(creer('span', 'meteo-minmax',
    Math.round(jours.temperature_2m_max[0]) + '° / ' + Math.round(jours.temperature_2m_min[0]) + '°'));
  zoneMeteo.appendChild(blocActuel);

  // b) Les 6 jours suivants (on saute aujourd'hui = indice 0)
  const liste = creer('ul', 'meteo-jours');
  for (let i = 1; i < jours.time.length; i++) {
    const d = new Date(jours.time[i] + 'T12:00:00Z');
    const jour = creer('li', 'meteo-jour-case');
    const bouton = creer('button', 'meteo-jour');           // un clic = heure par heure de ce jour
    bouton.type = 'button';
    const dateDuJour = jours.time[i];
    bouton.addEventListener('click', () => ouvrirHeures(dateDuJour, false));
    jour.appendChild(bouton);
    bouton.appendChild(creer('span', 'meteo-jour-nom', JOURS_COURTS[d.getUTCDay()]));   // JOURS_COURTS : seances.js
    const desc = decrireMeteo(jours.weather_code[i], true);
    const icone = creer('span', 'meteo-jour-icone', desc.icone);
    icone.title = desc.texte;
    bouton.appendChild(icone);
    bouton.appendChild(creer('span', 'meteo-jour-max', Math.round(jours.temperature_2m_max[i]) + '°'));
    bouton.appendChild(creer('span', 'meteo-jour-min', Math.round(jours.temperature_2m_min[i]) + '°'));
    const pluie = jours.precipitation_probability_max[i];
    bouton.appendChild(creer('span', 'meteo-jour-pluie', pluie >= 30 ? '💧' + pluie + '%' : ''));
    liste.appendChild(jour);
  }
  zoneMeteo.appendChild(liste);
}

// ---------- 5. Fenêtre heure par heure ----------
// date = "AAAA-MM-JJ" ; aujourdhui = true pour ne montrer que les heures à venir
function ouvrirHeures(date, estAujourdhui) {
  if (!derniereMeteo) return;
  const h = derniereMeteo.hourly;
  const d = new Date(date + 'T12:00:00Z');
  titreHeures.textContent = estAujourdhui
    ? 'Aujourd’hui, heure par heure'
    : new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d);

  // Heure actuelle à Paris, ex. "2026-12-18T12:00" (Open-Meteo donne les heures dans ce format)
  const heureActuelle = derniereMeteo.current.time.slice(0, 13);

  listeHeures.innerHTML = '';
  for (let i = 0; i < h.time.length; i++) {
    if (!h.time[i].startsWith(date)) continue;                            // pas ce jour-là
    if (estAujourdhui && h.time[i].slice(0, 13) < heureActuelle) continue; // heure déjà passée

    const desc = decrireMeteo(h.weather_code[i], h.is_day[i] === 1);
    const ligne = creer('li', 'meteo-heure');
    ligne.appendChild(creer('span', 'meteo-heure-h', Number(h.time[i].slice(11, 13)) + ' h'));
    ligne.appendChild(creer('span', 'meteo-heure-icone', desc.icone));
    ligne.appendChild(creer('span', 'meteo-heure-desc', desc.texte));
    ligne.appendChild(creer('span', 'meteo-heure-temp', Math.round(h.temperature_2m[i]) + '°'));
    const pluie = h.precipitation_probability[i];
    ligne.appendChild(creer('span', 'meteo-heure-pluie', pluie >= 10 ? '💧' + pluie + '%' : ''));
    listeHeures.appendChild(ligne);
  }
  fenetreHeures.showModal();
  listeHeures.scrollTop = 0;
}

// ---------- 6. Pluie ou neige dans la bannière ----------
// Pour tester sans attendre la pluie : ajoute ?meteo=pluie ou ?meteo=neige à l'adresse.
function animerBanniere(type) {
  const forcage = new URLSearchParams(location.search).get('meteo');
  if (forcage === 'pluie' || forcage === 'neige') type = forcage;

  animationBanniere.innerHTML = '';
  animationBanniere.className = 'banniere-meteo' + (type ? ' ' + type : '');
  if (!type) return;

  // On fabrique des gouttes (ou flocons) placées au hasard
  const nombre = type === 'pluie' ? 40 : 30;
  for (let i = 0; i < nombre; i++) {
    const particule = document.createElement('span');
    particule.style.left = (Math.random() * 100) + '%';
    particule.style.animationDelay = (-Math.random() * 4) + 's';          // pas toutes en même temps
    particule.style.animationDuration = type === 'pluie'
      ? (0.6 + Math.random() * 0.5) + 's'
      : (4 + Math.random() * 4) + 's';
    particule.style.opacity = 0.4 + Math.random() * 0.5;
    if (type === 'neige') {
      const taille = 2 + Math.random() * 4;
      particule.style.width = particule.style.height = taille + 'px';
    }
    animationBanniere.appendChild(particule);
  }
}

// ---------- 7. Changer de ville ----------
boutonVille.addEventListener('click', () => {
  formVille.reset();
  resultatsVille.innerHTML = '';
  erreurVille.textContent = '';
  fenetreVille.showModal();
  champVille.focus();
});
document.getElementById('bouton-fermer-ville').addEventListener('click', () => fenetreVille.close());

// Chercher une ville par son nom (service gratuit d'Open-Meteo)
formVille.addEventListener('submit', async (evenement) => {
  evenement.preventDefault();
  const recherche = champVille.value.trim();
  if (!recherche) return;
  resultatsVille.innerHTML = '';
  erreurVille.textContent = 'Recherche…';
  try {
    const reponse = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=fr&format=json&name='
      + encodeURIComponent(recherche));                     // encodeURIComponent : gère espaces et accents
    const donnees = await reponse.json();
    const villes = donnees.results || [];
    erreurVille.textContent = villes.length ? '' : 'Aucune ville trouvée. Vérifie l’orthographe.';
    villes.forEach((v) => {
      const ligne = creer('li');
      const bouton = creer('button', 'ville-choix');
      bouton.type = 'button';
      bouton.appendChild(creer('strong', '', v.name));
      // Région et pays, pour distinguer les villes qui ont le même nom
      bouton.appendChild(creer('span', 'ville-region', [v.admin1, v.country].filter(Boolean).join(', ')));
      bouton.addEventListener('click', () => choisirVille({ nom: v.name, latitude: v.latitude, longitude: v.longitude }));
      ligne.appendChild(bouton);
      resultatsVille.appendChild(ligne);
    });
  } catch (e) {
    erreurVille.textContent = 'Recherche impossible pour le moment.';
  }
});

function choisirVille(ville) {
  localStorage.setItem(CLE_VILLE, JSON.stringify(ville));
  fenetreVille.close();
  chargerMeteo();
}

document.getElementById('bouton-ville-defaut').addEventListener('click', () => {
  localStorage.removeItem(CLE_VILLE);
  fenetreVille.close();
  chargerMeteo();
});

// ---------- 8. Quand charger ? ----------
chargerMeteo();                                   // au chargement de la page
setInterval(chargerMeteo, 30 * 60 * 1000);        // puis toutes les 30 minutes
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') chargerMeteo();
});
