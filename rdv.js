// =========================================================
// TABDEB : rdv.js
// Carte « Prochains rendez-vous » : les 5 prochains RDV,
// copiés depuis Google Agenda par le script Google (toutes les 15 min).
// Le site ne fait que LIRE la table rendez_vous.
// =========================================================

const listeRdv = document.getElementById('liste-rdv');
const majRdv = document.getElementById('rdv-maj');

// Formats de date et d'heure, toujours en heure de Paris
const FORMAT_HEURE = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
const FORMAT_JOUR_COURT = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: 'Europe/Paris' });
const FORMAT_NUMERO = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', timeZone: 'Europe/Paris' });
const FORMAT_MOIS = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'Europe/Paris' });
const FORMAT_CLE = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Europe/Paris' });

// ---------- 1. Charger ----------
async function chargerRdv() {
  const maintenant = new Date().toISOString();
  // RLS : Supabase ne renvoie que TES rendez-vous
  const { data, error } = await supabaseClient
    .from('rendez_vous')
    .select('titre, debut, fin, journee_entiere, lieu, maj_le')
    .gte('fin', maintenant)          // pas les RDV déjà terminés
    .order('debut')
    .limit(5);

  listeRdv.innerHTML = '';
  if (error) {
    listeRdv.appendChild(creer('li', 'bientot', 'Impossible de charger les rendez-vous : ' + error.message));
    return;
  }
  if (data.length === 0) {
    listeRdv.appendChild(creer('li', 'bientot', 'Aucun rendez-vous à venir 🎉'));
    majRdv.textContent = '';
    return;
  }

  data.forEach((rdv) => listeRdv.appendChild(dessinerRdv(rdv)));

  // Dernière synchro du script Google (utile pour vérifier qu'il tourne bien)
  majRdv.textContent = 'Agenda synchronisé à ' + FORMAT_HEURE.format(new Date(data[0].maj_le));
}

// ---------- 2. Dessiner un RDV ----------
function dessinerRdv(rdv) {
  const debut = new Date(rdv.debut);
  const fin = new Date(rdv.fin);
  const maintenant = new Date();
  const aujourdhui = aujourdhuiParis();                 // seances.js
  const demain = ajouterJours(aujourdhui, 1);
  const jourRdv = FORMAT_CLE.format(debut);

  const ligne = creer('li', 'rdv');

  // a) La pastille de date à gauche : "AUJ." / "DEM." / "LUN." + numéro + mois
  const pastilleDate = creer('div', 'rdv-date');
  let nomJour = FORMAT_JOUR_COURT.format(debut);
  if (jourRdv === aujourdhui) { nomJour = 'auj.'; pastilleDate.classList.add('rdv-aujourdhui'); }
  else if (jourRdv === demain) nomJour = 'dem.';
  pastilleDate.appendChild(creer('span', 'rdv-date-jour', nomJour));
  pastilleDate.appendChild(creer('span', 'rdv-date-num', FORMAT_NUMERO.format(debut)));
  pastilleDate.appendChild(creer('span', 'rdv-date-mois', FORMAT_MOIS.format(debut)));
  ligne.appendChild(pastilleDate);

  // b) Le texte : titre + horaire + lieu
  const texte = creer('div', 'rdv-texte');
  const titre = creer('p', 'rdv-titre', rdv.titre);
  if (debut <= maintenant && maintenant < fin) {
    titre.appendChild(creer('span', 'rdv-encours', 'en cours'));
  }
  texte.appendChild(titre);

  let horaire = rdv.journee_entiere
    ? 'Toute la journée'
    : FORMAT_HEURE.format(debut) + ' – ' + FORMAT_HEURE.format(fin);
  if (rdv.lieu) horaire += ' · ' + rdv.lieu;
  texte.appendChild(creer('p', 'rdv-horaire', horaire));
  ligne.appendChild(texte);

  return ligne;
}

// ---------- 3. Quand charger ? ----------
supabaseClient.auth.onAuthStateChange((evenement, session) => {
  if (session && (evenement === 'INITIAL_SESSION' || evenement === 'SIGNED_IN')) {
    setTimeout(chargerRdv, 0);
  }
});

document.addEventListener('visibilitychange', () => {
  if (connecte && document.visibilityState === 'visible') chargerRdv();
});

// Toutes les 5 minutes (le script Google met la table à jour toutes les 15 min)
setInterval(() => { if (connecte) chargerRdv(); }, 5 * 60 * 1000);
