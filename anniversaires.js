// =========================================================
// TABDEB : anniversaires.js
// 1. Pastille dans la bannière : le jour J et la veille.
// 2. Fenêtre « Anniversaires » : liste, ajout, modification,
//    suppression.
// Utilise aujourdhuiParis() et ajouterJours() de seances.js.
// =========================================================

// ---------- 1. Les éléments de la page ----------
const pastille = document.getElementById('banniere-pastille');
const fenetreAnniv = document.getElementById('fenetre-anniversaires');
const boutonOuvrirAnniv = document.getElementById('bouton-anniversaires');
const boutonFermerAnniv = document.getElementById('bouton-fermer-anniversaires');
const listeAnniv = document.getElementById('liste-anniversaires');
const formAnniv = document.getElementById('form-anniv');
const titreFormAnniv = document.getElementById('form-anniv-titre');
const champPrenom = document.getElementById('anniv-prenom');
const champNaissance = document.getElementById('anniv-naissance');
const boutonEnvoyerAnniv = document.getElementById('bouton-envoyer-anniv');
const boutonAnnulerAnniv = document.getElementById('bouton-annuler-anniv');
const boutonSupprimerAnniv = document.getElementById('bouton-supprimer-anniv');
const erreurAnniv = document.getElementById('anniv-erreur');

let anniversaires = [];       // la liste chargée depuis Supabase
let annivEnEdition = null;    // null = ajout ; sinon la personne modifiée

// ---------- 2. Les calculs de dates ----------
function estBissextile(annee) {
  return (annee % 4 === 0 && annee % 100 !== 0) || annee % 400 === 0;
}

// Date de l'anniversaire pour une année donnée, au format "AAAA-MM-JJ".
// Né un 29 février → fêté le 28 février les années non bissextiles.
function dateFetee(dateNaissance, annee) {
  let moisJour = dateNaissance.slice(5);           // "1996-03-14" → "03-14"
  if (moisJour === '02-29' && !estBissextile(annee)) moisJour = '02-28';
  return annee + '-' + moisJour;
}

// Âge atteint à cette date de fête
function ageA(dateNaissance, dateFete) {
  return Number(dateFete.slice(0, 4)) - Number(dateNaissance.slice(0, 4));
}

// Prochaine date de fête (aujourd'hui compris) et nombre de jours d'ici là
function prochaineFete(dateNaissance, aujourdhui) {
  const annee = Number(aujourdhui.slice(0, 4));
  let fete = dateFetee(dateNaissance, annee);
  if (fete < aujourdhui) fete = dateFetee(dateNaissance, annee + 1);  // déjà passé : l'an prochain
  const jours = Math.round((new Date(fete + 'T12:00:00Z') - new Date(aujourdhui + 'T12:00:00Z')) / 86400000);
  return { fete, jours };
}

// "Léa (30 ans)"
function prenomEtAge(personne, dateFete) {
  return personne.prenom + ' (' + ageA(personne.date_naissance, dateFete) + ' ans)';
}

// "Léa", "Léa et Tom", "Léa, Tom et Zoé"
function listeEnFrancais(textes) {
  if (textes.length <= 1) return textes.join('');
  return textes.slice(0, -1).join(', ') + ' et ' + textes[textes.length - 1];
}

// ---------- 3. Charger ----------
async function chargerAnniversaires() {
  const { data, error } = await supabaseClient
    .from('anniversaires')
    .select('id, prenom, date_naissance')
    .order('prenom');

  if (error) {
    erreurAnniv.textContent = 'Impossible de charger les anniversaires : ' + error.message;
    return;
  }
  anniversaires = data;
  afficherPastille();
  afficherListe();
}

// ---------- 4. La pastille de la bannière ----------
function afficherPastille() {
  const aujourdhui = aujourdhuiParis();
  const demain = ajouterJours(aujourdhui, 1);

  const duJour = anniversaires.filter((p) => dateFetee(p.date_naissance, Number(aujourdhui.slice(0, 4))) === aujourdhui);
  const deDemain = anniversaires.filter((p) => dateFetee(p.date_naissance, Number(demain.slice(0, 4))) === demain);

  pastille.innerHTML = '';
  if (duJour.length > 0) {
    pastille.appendChild(creer('span', 'pastille-ligne',
      '🎂 Anniversaire de ' + listeEnFrancais(duJour.map((p) => prenomEtAge(p, aujourdhui)))));
  }
  if (deDemain.length > 0) {
    pastille.appendChild(creer('span', 'pastille-ligne pastille-demain',
      'Demain : ' + listeEnFrancais(deDemain.map((p) => prenomEtAge(p, demain)))));
  }
  pastille.hidden = duJour.length === 0 && deDemain.length === 0;
}

// ---------- 5. La liste dans la fenêtre ----------
function afficherListe() {
  const aujourdhui = aujourdhuiParis();
  listeAnniv.innerHTML = '';

  if (anniversaires.length === 0) {
    listeAnniv.appendChild(creer('li', 'livres-vide', 'Aucun anniversaire enregistré.'));
    return;
  }

  // On trie par le plus proche à venir
  const triees = anniversaires
    .map((p) => ({ personne: p, ...prochaineFete(p.date_naissance, aujourdhui) }))
    .sort((a, b) => a.jours - b.jours);

  triees.forEach(({ personne, fete, jours }) => {
    const ligne = creer('li', 'anniv-ligne');
    const texte = creer('span', 'anniv-texte');
    texte.appendChild(creer('strong', '', personne.prenom));
    texte.appendChild(document.createTextNode(' · ' + dateCourte(personne.date_naissance)));  // dateCourte : livres.js

    let quand = 'dans ' + jours + ' j';
    if (jours === 0) quand = "aujourd'hui 🎉";
    if (jours === 1) quand = 'demain';
    const info = creer('span', 'anniv-quand', quand + ' · ' + ageA(personne.date_naissance, fete) + ' ans');

    const crayon = creer('button', 'bouton-crayon', '✎');
    crayon.type = 'button';
    crayon.setAttribute('aria-label', 'Modifier ' + personne.prenom);
    crayon.addEventListener('click', () => ouvrirFormAnniv(personne));

    ligne.append(texte, info, crayon);
    listeAnniv.appendChild(ligne);
  });
}

// ---------- 6. Ouvrir / fermer la fenêtre ----------
boutonOuvrirAnniv.addEventListener('click', () => {
  erreurAnniv.textContent = '';
  ouvrirFormAnniv(null);
  fenetreAnniv.showModal();          // fenêtre par-dessus le tableau
});
boutonFermerAnniv.addEventListener('click', () => fenetreAnniv.close());

// ---------- 7. Le formulaire : ajouter OU modifier ----------
function ouvrirFormAnniv(personne) {
  annivEnEdition = personne;
  erreurAnniv.textContent = '';
  champPrenom.value = personne ? personne.prenom : '';
  champNaissance.value = personne ? personne.date_naissance : '';
  champNaissance.max = aujourdhuiParis();        // pas de naissance dans le futur
  titreFormAnniv.textContent = personne ? 'Modifier ' + personne.prenom : 'Ajouter quelqu’un';
  boutonEnvoyerAnniv.textContent = personne ? 'Enregistrer' : 'Ajouter';
  boutonAnnulerAnniv.hidden = !personne;
  boutonSupprimerAnniv.hidden = !personne;
  if (personne) champPrenom.focus();
}

boutonAnnulerAnniv.addEventListener('click', () => ouvrirFormAnniv(null));

async function executerAnniv(bouton, requete, texteErreur) {
  bouton.disabled = true;
  const { error } = await requete;
  bouton.disabled = false;
  if (error) {
    erreurAnniv.textContent = texteErreur + ' : ' +
      (error.message.includes('check constraint') ? 'vérifie le prénom et la date.' : error.message);
    return;
  }
  ouvrirFormAnniv(null);
  await chargerAnniversaires();
}

formAnniv.addEventListener('submit', (evenement) => {
  evenement.preventDefault();
  const infos = { prenom: champPrenom.value.trim(), date_naissance: champNaissance.value };
  if (annivEnEdition) {
    executerAnniv(boutonEnvoyerAnniv,
      supabaseClient.from('anniversaires').update(infos).eq('id', annivEnEdition.id), 'Pas modifié');
  } else {
    executerAnniv(boutonEnvoyerAnniv,
      supabaseClient.from('anniversaires').insert(infos), 'Pas ajouté');
  }
});

boutonSupprimerAnniv.addEventListener('click', () => {
  if (!confirm('Supprimer l’anniversaire de ' + annivEnEdition.prenom + ' ?')) return;
  executerAnniv(boutonSupprimerAnniv,
    supabaseClient.from('anniversaires').delete().eq('id', annivEnEdition.id), 'Pas supprimé');
});

// ---------- 8. Quand charger ? ----------
supabaseClient.auth.onAuthStateChange((evenement, session) => {
  if (session && (evenement === 'INITIAL_SESSION' || evenement === 'SIGNED_IN')) {
    setTimeout(chargerAnniversaires, 0);
  }
});

document.addEventListener('visibilitychange', () => {
  if (connecte && document.visibilityState === 'visible') chargerAnniversaires();
});

// À minuit, la pastille doit changer : on la recalcule chaque minute (sans recharger).
setInterval(() => { if (connecte) afficherPastille(); }, 60000);
