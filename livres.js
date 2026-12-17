// =========================================================
// TABDEB : livres.js
// Carte Livres : livres en cours (page actuelle modifiable,
// bouton « Terminé ») + les 5 derniers livres finis.
// Le bouton ✎ permet de corriger, remettre en cours ou supprimer.
// =========================================================

// ---------- 1. Les éléments de la carte ----------
const zoneEnCours = document.getElementById('livres-en-cours');
const zoneFinis = document.getElementById('livres-finis');
const erreurLivres = document.getElementById('livres-erreur');
const boutonAjouterLivre = document.getElementById('bouton-ajouter-livre');
const formLivre = document.getElementById('form-livre');
const boutonAnnulerLivre = document.getElementById('bouton-annuler-livre');
const titreFormLivre = document.getElementById('form-livre-titre');
const boutonEnvoyerLivre = document.getElementById('bouton-envoyer-livre');
const boutonRemettreEnCours = document.getElementById('bouton-remettre-en-cours');
const boutonSupprimerLivre = document.getElementById('bouton-supprimer-livre');

// null = on ajoute un nouveau livre ; sinon = le livre qu'on modifie
let livreEnEdition = null;

// "2026-12-17" → "17 déc. 2026"
function dateCourte(dateTexte) {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(dateTexte + 'T12:00:00Z'));
}

// Petit outil : crée un élément HTML avec une classe et un texte.
// textContent (et pas innerHTML) : un titre de livre est affiché
// comme du texte, jamais interprété comme du code.
function creer(balise, classe, texte) {
  const el = document.createElement(balise);
  if (classe) el.className = classe;
  if (texte !== undefined) el.textContent = texte;
  return el;
}

// Traduit les erreurs de la base en français
function messageErreur(error) {
  if (error.message.includes('check constraint')) {
    return 'Valeur refusée : vérifie les pages (pas plus que le total, pas de négatif).';
  }
  return error.message;
}

// ---------- 2. Charger les livres ----------
async function chargerLivres() {
  // a) Les livres en cours = sans date de fin
  const enCours = await supabaseClient
    .from('livres')
    .select('id, titre, auteur, pages_total, page_actuelle, date_fin')
    .is('date_fin', null)
    .order('cree_le');

  // b) Les 5 derniers finis, du plus récent au plus ancien
  const finis = await supabaseClient
    .from('livres')
    .select('id, titre, auteur, pages_total, page_actuelle, date_fin')
    .not('date_fin', 'is', null)
    .order('date_fin', { ascending: false })
    .limit(5);

  if (enCours.error || finis.error) {
    erreurLivres.textContent = 'Impossible de charger les livres : ' + (enCours.error || finis.error).message;
    return;
  }
  erreurLivres.textContent = '';
  dessinerEnCours(enCours.data);
  dessinerFinis(finis.data);
}

// ---------- 3. Afficher les livres en cours ----------
function dessinerEnCours(livres) {
  zoneEnCours.innerHTML = '';
  if (livres.length === 0) {
    zoneEnCours.appendChild(creer('p', 'livres-vide', 'Aucun livre en cours.'));
    return;
  }

  livres.forEach((livre) => {
    const bloc = creer('article', 'livre');
    // Titre + bouton ✎ sur la même ligne
    const entete = creer('div', 'livre-entete');
    entete.append(creer('p', 'livre-titre', livre.titre), creerBoutonModifier(livre));
    bloc.appendChild(entete);
    if (livre.auteur) bloc.appendChild(creer('p', 'livre-auteur', livre.auteur));

    // Barre de progression, seulement si on connaît le nombre de pages
    if (livre.pages_total) {
      const pourcent = Math.round((livre.page_actuelle / livre.pages_total) * 100);
      const barre = creer('div', 'barre');
      const remplie = creer('div', 'barre-remplie');
      remplie.style.width = pourcent + '%';
      barre.appendChild(remplie);
      bloc.appendChild(barre);
      bloc.appendChild(creer('p', 'livre-pages',
        'Page ' + livre.page_actuelle + ' / ' + livre.pages_total + ' · ' + pourcent + ' %'));
    } else {
      // Livre ajouté sans nombre de pages : on invite à le compléter
      bloc.appendChild(creer('p', 'livre-pages',
        'Page ' + livre.page_actuelle + ' · ajoute le nombre de pages avec ✎ pour voir la barre'));
    }

    // Ligne d'actions : changer la page + terminer
    const actions = creer('div', 'livre-actions');
    const champPage = creer('input', 'champ champ-page');
    champPage.type = 'number';
    champPage.inputMode = 'numeric';      // clavier chiffres sur téléphone
    champPage.min = 0;
    if (livre.pages_total) champPage.max = livre.pages_total;
    champPage.value = livre.page_actuelle;
    champPage.setAttribute('aria-label', 'Page actuelle de ' + livre.titre);

    const boutonPage = creer('button', 'bouton-petit', 'OK');
    boutonPage.type = 'button';
    boutonPage.addEventListener('click', () => changerPage(livre, champPage.value, boutonPage));
    // Entrée dans le champ = même chose que cliquer sur OK
    champPage.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') changerPage(livre, champPage.value, boutonPage);
    });

    const boutonFini = creer('button', 'bouton-petit plein', 'Terminé ✓');
    boutonFini.type = 'button';
    boutonFini.addEventListener('click', () => terminerLivre(livre, boutonFini));

    actions.append(champPage, boutonPage, boutonFini);
    actions.hidden = true;               // caché par défaut : carte plus épurée
    bloc.appendChild(actions);

    // Toucher le livre affiche / cache la ligne « page + OK + Terminé »
    bloc.classList.add('cliquable');
    bloc.addEventListener('click', (e) => {
      if (e.target.closest('button, input')) return;   // pas quand on clique sur un bouton ou le champ
      actions.hidden = !actions.hidden;
      if (!actions.hidden) champPage.focus();
    });
    zoneEnCours.appendChild(bloc);
  });
}

// ---------- 4. Afficher les 5 derniers finis ----------
function dessinerFinis(livres) {
  zoneFinis.innerHTML = '';
  if (livres.length === 0) {
    zoneFinis.appendChild(creer('li', 'livres-vide', 'Pas encore de livre terminé.'));
    return;
  }
  livres.forEach((livre) => {
    const ligne = creer('li', 'livre-fini');
    const texte = creer('span', 'livre-fini-texte');
    texte.appendChild(creer('strong', '', livre.titre));
    if (livre.auteur) texte.appendChild(document.createTextNode(' · ' + livre.auteur));
    ligne.append(texte, creer('span', 'livre-fini-date', dateCourte(livre.date_fin)), creerBoutonModifier(livre));
    zoneFinis.appendChild(ligne);
  });
}

// Le petit bouton ✎ (crayon) qui ouvre le formulaire de modification
function creerBoutonModifier(livre) {
  const bouton = creer('button', 'bouton-crayon', '✎');
  bouton.type = 'button';
  bouton.setAttribute('aria-label', 'Modifier « ' + livre.titre + ' »');
  bouton.addEventListener('click', () => ouvrirFormulaire(livre));
  return bouton;
}

// ---------- 5. Modifier la page actuelle ----------
async function changerPage(livre, valeur, bouton) {
  const page = parseInt(valeur, 10);
  if (Number.isNaN(page) || page < 0) {
    erreurLivres.textContent = 'Entre un numéro de page valide.';
    return;
  }
  bouton.disabled = true;
  const { error } = await supabaseClient.from('livres').update({ page_actuelle: page }).eq('id', livre.id);
  bouton.disabled = false;
  if (error) {
    erreurLivres.textContent = 'Pas enregistré : ' + messageErreur(error);
    return;
  }
  await chargerLivres();
}

// ---------- 6. Terminer un livre ----------
async function terminerLivre(livre, bouton) {
  if (!confirm('Tu as fini « ' + livre.titre + ' » ?')) return;
  bouton.disabled = true;
  const modifs = { date_fin: aujourdhuiParis() };            // fonction de seances.js
  if (livre.pages_total) modifs.page_actuelle = livre.pages_total; // on met la barre à 100 %
  const { error } = await supabaseClient.from('livres').update(modifs).eq('id', livre.id);
  bouton.disabled = false;
  if (error) {
    erreurLivres.textContent = 'Pas enregistré : ' + messageErreur(error);
    return;
  }
  await chargerLivres();
}

// ---------- 7. Le formulaire : ajouter OU modifier ----------
// livre = null pour un nouveau livre, sinon le livre à modifier.
function ouvrirFormulaire(livre) {
  livreEnEdition = livre;
  erreurLivres.textContent = '';
  document.getElementById('livre-titre').value = livre ? livre.titre : '';
  document.getElementById('livre-auteur').value = livre && livre.auteur ? livre.auteur : '';
  document.getElementById('livre-pages').value = livre && livre.pages_total ? livre.pages_total : '';

  titreFormLivre.textContent = livre ? 'Modifier le livre' : 'Nouveau livre';
  boutonEnvoyerLivre.textContent = livre ? 'Enregistrer' : 'Ajouter';
  boutonSupprimerLivre.hidden = !livre;                         // seulement en modification
  boutonRemettreEnCours.hidden = !(livre && livre.date_fin);    // seulement pour un livre fini

  formLivre.hidden = false;
  boutonAjouterLivre.hidden = true;
  formLivre.scrollIntoView({ behavior: 'smooth', block: 'center' });
  document.getElementById('livre-titre').focus({ preventScroll: true });
}

function fermerFormulaire() {
  livreEnEdition = null;
  formLivre.reset();
  formLivre.hidden = true;
  boutonAjouterLivre.hidden = false;
}

boutonAjouterLivre.addEventListener('click', () => ouvrirFormulaire(null));
boutonAnnulerLivre.addEventListener('click', fermerFormulaire);

// Enregistre une action sur la base, affiche l'erreur s'il y en a une,
// sinon ferme le formulaire et recharge la carte.
async function executer(bouton, requete, texteErreur) {
  bouton.disabled = true;
  const { error } = await requete;
  bouton.disabled = false;
  if (error) {
    erreurLivres.textContent = texteErreur + ' : ' + messageErreur(error);
    return;
  }
  fermerFormulaire();
  await chargerLivres();
}

// a) Bouton Ajouter / Enregistrer
formLivre.addEventListener('submit', (evenement) => {
  evenement.preventDefault();
  const pages = parseInt(document.getElementById('livre-pages').value, 10);
  const infos = {
    titre: document.getElementById('livre-titre').value.trim(),
    auteur: document.getElementById('livre-auteur').value.trim() || null,  // vide = rien
    pages_total: Number.isNaN(pages) ? null : pages,                       // facultatif
  };

  if (livreEnEdition) {
    executer(boutonEnvoyerLivre,
      supabaseClient.from('livres').update(infos).eq('id', livreEnEdition.id),
      'Pas modifié');
  } else {
    executer(boutonEnvoyerLivre, supabaseClient.from('livres').insert(infos), 'Pas ajouté');
  }
});

// b) Remettre en cours un livre terminé par erreur
boutonRemettreEnCours.addEventListener('click', () => {
  executer(boutonRemettreEnCours,
    supabaseClient.from('livres').update({ date_fin: null }).eq('id', livreEnEdition.id),
    'Pas modifié');
});

// c) Supprimer (définitif : on demande confirmation)
boutonSupprimerLivre.addEventListener('click', () => {
  if (!confirm('Supprimer définitivement « ' + livreEnEdition.titre + ' » ?')) return;
  executer(boutonSupprimerLivre,
    supabaseClient.from('livres').delete().eq('id', livreEnEdition.id),
    'Pas supprimé');
});

// ---------- 8. Quand charger ? (même principe que seances.js) ----------
supabaseClient.auth.onAuthStateChange((evenement, session) => {
  if (session && (evenement === 'INITIAL_SESSION' || evenement === 'SIGNED_IN')) {
    setTimeout(chargerLivres, 0);
  }
});

document.addEventListener('visibilitychange', () => {
  // "connecte" vient de seances.js
  if (connecte && document.visibilityState === 'visible') chargerLivres();
});
