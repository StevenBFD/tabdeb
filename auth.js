// =========================================================
// TABDEB : auth.js
// Connexion, déconnexion, et choix de l'écran à afficher.
// =========================================================

// ---------- 1. Le client Supabase ----------
// "supabase" vient de la bibliothèque chargée dans index.html.
// createClient crée l'objet qui sait parler à TON projet.
// Par défaut, il garde ta session dans le navigateur :
// tu restes connecté même après avoir fermé l'onglet.
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_CLE_PUBLIQUE);

// On récupère une fois les éléments de la page dont on a besoin.
const ecranConnexion = document.getElementById('ecran-connexion');
const tableau = document.getElementById('tableau');
const formConnexion = document.getElementById('form-connexion');
const champEmail = document.getElementById('email');
const champMotDePasse = document.getElementById('mot-de-passe');
const zoneErreur = document.getElementById('connexion-erreur');
const boutonConnexion = document.getElementById('bouton-connexion');
const boutonDeconnexion = document.getElementById('bouton-deconnexion');

// ---------- 2. Afficher le bon écran ----------
// session = les infos de connexion. Si elle existe, tu es connecté.
function afficherSelonSession(session) {
  const connecte = session !== null;
  tableau.hidden = !connecte;        // tableau visible seulement si connecté
  ecranConnexion.hidden = connecte;  // écran de connexion visible sinon
}

// ---------- 3. Se connecter ----------
formConnexion.addEventListener('submit', async (evenement) => {
  evenement.preventDefault();        // empêche le formulaire de recharger la page
  zoneErreur.textContent = '';
  boutonConnexion.disabled = true;
  boutonConnexion.textContent = 'Connexion…';

  // "await" = on attend la réponse de Supabase avant de continuer
  const { error } = await supabaseClient.auth.signInWithPassword({
    email: champEmail.value.trim(),
    password: champMotDePasse.value,
  });

  boutonConnexion.disabled = false;
  boutonConnexion.textContent = 'Se connecter';

  if (error) {
    // On traduit les erreurs les plus courantes en français
    if (error.message.includes('Invalid login credentials')) {
      zoneErreur.textContent = 'E-mail ou mot de passe incorrect.';
    } else if (error.message.toLowerCase().includes('rate limit')) {
      zoneErreur.textContent = 'Trop de tentatives. Attends quelques minutes.';
    } else {
      zoneErreur.textContent = 'Erreur : ' + error.message;
    }
    return;
  }

  champMotDePasse.value = '';        // on ne garde pas le mot de passe dans la page
  // Pas besoin d'afficher le tableau ici : la partie 5 ci-dessous s'en charge.
});

// ---------- 4. Se déconnecter ----------
boutonDeconnexion.addEventListener('click', async () => {
  await supabaseClient.auth.signOut();
});

// ---------- 5. Écouter les changements ----------
// Supabase prévient à chaque connexion, déconnexion, ou au chargement
// de la page (session retrouvée ou non). On affiche le bon écran à chaque fois.
supabaseClient.auth.onAuthStateChange((evenement, session) => {
  afficherSelonSession(session);
});
