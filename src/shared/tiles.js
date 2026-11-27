/**
 * Gestion de l'ouverture/fermeture des tuiles revenus.
 * Navigation par sous-formulaire, résumé après enregistrement.
 *
 * Tuiles répétables (data-tile-repeatable) : chaque entrée sauvegardée crée
 * une fiche indépendante insérée avant le wrapper ; le bouton "Ajouter" reste
 * toujours visible.
 */

import * as FORMS from './forms.js';
import { validateForm, initBlurValidation, setError } from './validation.js';
import { afficherResultats } from './results.js';
import { collecterResume, preremplirFormulaire } from './form-utils.js';
import { fragmentsLoaded } from './loader.js';
import {
  hasFonciersOuverts, hasLocationsMeubleesOuverts, hasLocationsOuverts,
  estFonciersRegimeReel,
  estLocationsTypeFonciers, estLocationsTypeMeublees,
  estLocationsFonciersRegimeReel,
  estLocationsMeubleesRegimeReelLoc, estLocationsMeubleesCategorieLmnpLoc,
  estLocationsMeubleesRegimeReel, estLocationsMeubleesCategorieLmnp,
  estBncDeclarationControlee, estBicRegimeReel, estAgricolesRegimeReel,
  estMariagePacs,
} from './state.js';

document.addEventListener('DOMContentLoaded', () => {

  // Désactive le bouton Calculer jusqu'à ce que les fragments soient injectés
  const submitBtn = document.querySelector('button[type="submit"]');
  if (submitBtn) {
    submitBtn.disabled = true;
    fragmentsLoaded.then(() => { submitBtn.disabled = false; });
  }

  // ── Validation au submit ─────────────────────────────────────────────────────
  const form = document.querySelector('form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();

      // 1. Situation personnelle obligatoire
      const errSP = validerSituationPersonnelle();
      if (errSP) {
        errSP.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      // 2. PAC obligatoire si parent seul coché
      const errPac = validerPersonnesACharge();
      if (errPac) {
        errPac.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      // 3. Au moins un revenu ajouté
      const errRev = validerRevenus();
      if (errRev) {
        errRev.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      afficherResultats();
    });
  }

  // Demi-parts : mise à jour via le sous-formulaire
  document.addEventListener('change', (e) => {
    if (e.target.name === 'demi-parts') mettreAJourNombreParts();
  });

  document.addEventListener('click', (e) => {

    // Ajouter / Compléter → ouvre le formulaire
    const btnAjouter = e.target.closest('.sim-tuile__btn--ajouter');
    if (btnAjouter) {
      if (btnAjouter.getAttribute('aria-disabled') === 'true') return;
      const wrapper = btnAjouter.closest('.sim-tuile-wrapper');
      if (!wrapper) return;
      _dernierBoutonActif = btnAjouter;
      _wrapperCibleRepetable = wrapper;
      naviguerVersFormulaire(wrapper.dataset.tile);
      return;
    }

    // Supprimer → referme ou supprime la fiche
    const btnSupprimer = e.target.closest('.sim-tuile__btn--supprimer');
    if (btnSupprimer) {
      const wrapper = btnSupprimer.closest('.sim-tuile-wrapper');
      if (wrapper) {
        supprimerTuile(wrapper);
      } else {
        // Fiche clonée hors wrapper (tuile répétable) : supprimer et rendre le focus
        const clone = btnSupprimer.closest('.sim-tuile-ouvert');
        const tileName = clone?.dataset.tile;
        const personne = clone?.dataset.personne;
        const selecteurWrapper = tileName
          ? `.sim-tuile-wrapper[data-tile="${tileName}"]${personne ? `[data-personne="${personne}"]` : ''} .sim-tuile`
          : null;
        const btnAjouter = selecteurWrapper ? document.querySelector(selecteurWrapper) : null;
        clone?.remove();
        mettreAJourNombreParts();
        mettreAJourCompteursSalaires();
        mettreAJourCompteursPensions();
        mettreAJourCompteursBnc();
        mettreAJourCompteursAgricoles();
        mettreAJourCompteursBic();
        if (btnAjouter) btnAjouter.focus();
      }
      majExonerationCsgDisabled();
      return;
    }

    // Modifier → ré-ouvre le formulaire
    const btnModifier = e.target.closest('.sim-tuile__btn--modifier');
    if (btnModifier) {
      const wrapper = btnModifier.closest('.sim-tuile-wrapper');
      const tileEl = wrapper ?? btnModifier.closest('[data-tile]');
      if (tileEl) {
        _dernierBoutonActif = btnModifier;
        // Clone hors wrapper = modification d'une fiche existante (tuile répétable)
        if (!wrapper) _cloneEnCoursDEdition = tileEl;
        let cible = tileEl.dataset.tile;
        // Depuis la vue d'ensemble, "Modifier" sur la tuile de synthèse
        // Locations meublées / Fonciers rouvre le hub (pas directement le
        // Général) — le résumé partiel du hub porte le même data-tile que la
        // vue d'ensemble pour son propre bouton Modifier, qui lui doit ouvrir
        // le Général.
        if (cible === 'locationsMeublees' && wrapper?.closest('#vue-ensemble')) {
          cible = 'locationsMeubleesHub';
        }
        if (cible === 'fonciers' && wrapper?.closest('#vue-ensemble')) {
          cible = 'fonciersHub';
        }
        if (cible === 'locations' && wrapper?.closest('#vue-ensemble')) {
          cible = 'locationsHub';
        }
        if (cible === 'bnc' && wrapper?.closest('#vue-ensemble')) {
          cible = 'bncHub';
        }
        if (cible === 'agricoles' && wrapper?.closest('#vue-ensemble')) {
          cible = 'agricolesHub';
        }
        if (cible === 'bic' && wrapper?.closest('#vue-ensemble')) {
          cible = 'bicHub';
        }
        naviguerVersFormulaire(cible);
      }
      return;
    }

    // Alerte DSFR fermable (bouton "Masquer le message") : masquée partout où
    // elle est répétée (ex : formulaire général et hub BIC).
    const btnFermerAlerte = e.target.closest('.fr-alert .fr-btn--close');
    if (btnFermerAlerte) {
      const alerte = btnFermerAlerte.closest('.fr-alert');
      const cle = alerte.dataset.alerteFermable;
      const cibles = cle ? document.querySelectorAll(`.fr-alert[data-alerte-fermable="${cle}"]`) : [alerte];
      cibles.forEach(a => { a.hidden = true; });
      return;
    }

    // Annuler → retour vue d'ensemble, ou au hub si on vient du hub
    const btnAnnuler = e.target.closest('.sim-btn--annuler');
    if (btnAnnuler) {
      const formPage = btnAnnuler.closest('.sim-sous-formulaire');
      const tileName = formPage?.dataset.tile;

      if (tileName === 'locationsMeubleesLogement') {
        naviguerVersFormulaire('locationsMeubleesHub');
        return;
      }
      if (tileName === 'locationsMeublees') {
        const generalDejaEnregistre = !!document
          .querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="locationsMeublees"] .sim-tuile-ouvert--b')
          ?.dataset.formValues;
        if (generalDejaEnregistre) {
          naviguerVersFormulaire('locationsMeubleesHub');
          return;
        }
      }
      if (tileName === 'locationsMeubleesHub') {
        const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="locationsMeublees"]');
        const focusEl = wrapperVue?.querySelector('.sim-tuile:not([hidden]), .sim-tuile-ouvert--b .sim-tuile__btn--modifier');
        naviguerVersVueEnsemble({ focusEl });
        return;
      }

      if (tileName === 'fonciersBien') {
        naviguerVersFormulaire('fonciersHub');
        return;
      }
      if (tileName === 'fonciers') {
        const generalDejaEnregistre = !!document
          .querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="fonciers"] .sim-tuile-ouvert--b')
          ?.dataset.formValues;
        if (generalDejaEnregistre) {
          naviguerVersFormulaire('fonciersHub');
          return;
        }
      }
      if (tileName === 'fonciersHub') {
        const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="fonciers"]');
        const focusEl = wrapperVue?.querySelector('.sim-tuile:not([hidden]), .sim-tuile-ouvert--b .sim-tuile__btn--modifier');
        naviguerVersVueEnsemble({ focusEl });
        return;
      }

      if (tileName === 'locationsBien') {
        // Réinjecter la fiche à la prochaine ouverture : ses conditions
        // d'affichage (type de location imposé, régimes) dépendent du Général,
        // qui a pu être modifié entre-temps.
        formPage.querySelectorAll('[data-fields]').forEach(el => {
          el.innerHTML = '';
          delete el.dataset.injected;
        });
        naviguerVersFormulaire('locationsHub');
        return;
      }
      if (tileName === 'locations') {
        const generalDejaEnregistre = !!document
          .querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="locations"] .sim-tuile-ouvert--b')
          ?.dataset.formValues;
        if (generalDejaEnregistre) {
          naviguerVersFormulaire('locationsHub');
          return;
        }
      }
      if (tileName === 'locationsHub') {
        const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="locations"]');
        const focusEl = wrapperVue?.querySelector('.sim-tuile:not([hidden]), .sim-tuile-ouvert--b .sim-tuile__btn--modifier');
        naviguerVersVueEnsemble({ focusEl });
        return;
      }

      if (tileName === 'salaire') {
        naviguerVersFormulaire('salaires');
        return;
      }
      if (tileName === 'fraisReels') {
        naviguerVersFormulaire('salaires');
        return;
      }
      if (tileName === 'salaires') {
        const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="salaires"]');
        const focusEl = wrapperVue?.querySelector('.sim-tuile:not([hidden]), .sim-tuile-ouvert--b .sim-tuile__btn--modifier');
        naviguerVersVueEnsemble({ focusEl });
        return;
      }

      if (tileName === 'bncActivite') {
        naviguerVersFormulaire('bncHub');
        return;
      }
      if (tileName === 'bnc') {
        const generalDejaEnregistre = !!document
          .querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="bnc"] .sim-tuile-ouvert--b')
          ?.dataset.formValues;
        if (generalDejaEnregistre) {
          naviguerVersFormulaire('bncHub');
          return;
        }
      }
      if (tileName === 'bncHub') {
        const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="bnc"]');
        const focusEl = wrapperVue?.querySelector('.sim-tuile:not([hidden]), .sim-tuile-ouvert--b .sim-tuile__btn--modifier');
        naviguerVersVueEnsemble({ focusEl });
        return;
      }

      if (tileName === 'agricolesActivite') {
        naviguerVersFormulaire('agricolesHub');
        return;
      }
      if (tileName === 'agricoles') {
        const generalDejaEnregistre = !!document
          .querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="agricoles"] .sim-tuile-ouvert--b')
          ?.dataset.formValues;
        if (generalDejaEnregistre) {
          naviguerVersFormulaire('agricolesHub');
          return;
        }
      }
      if (tileName === 'agricolesHub') {
        const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="agricoles"]');
        const focusEl = wrapperVue?.querySelector('.sim-tuile:not([hidden]), .sim-tuile-ouvert--b .sim-tuile__btn--modifier');
        naviguerVersVueEnsemble({ focusEl });
        return;
      }

      if (tileName === 'bicActivite') {
        naviguerVersFormulaire('bicHub');
        return;
      }
      if (tileName === 'bic') {
        const generalDejaEnregistre = !!document
          .querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="bic"] .sim-tuile-ouvert--b')
          ?.dataset.formValues;
        if (generalDejaEnregistre) {
          naviguerVersFormulaire('bicHub');
          return;
        }
      }
      if (tileName === 'bicHub') {
        const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="bic"]');
        const focusEl = wrapperVue?.querySelector('.sim-tuile:not([hidden]), .sim-tuile-ouvert--b .sim-tuile__btn--modifier');
        naviguerVersVueEnsemble({ focusEl });
        return;
      }

      if (tileName === 'pension') {
        naviguerVersFormulaire('pensions');
        return;
      }
      if (tileName === 'pensions') {
        const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="pensions"]');
        const focusEl = wrapperVue?.querySelector('.sim-tuile:not([hidden]), .sim-tuile-ouvert--b .sim-tuile__btn--modifier');
        naviguerVersVueEnsemble({ focusEl });
        return;
      }

      naviguerVersVueEnsemble();
      return;
    }

    // Enregistrer → sauvegarde résumé, retour vue d'ensemble
    const btnEnregistrer = e.target.closest('.sim-btn--enregistrer');
    if (btnEnregistrer) {
      const formPage = btnEnregistrer.closest('.sim-sous-formulaire');
      if (formPage) enregistrerFormulaire(formPage);
      return;
    }
  });

});

// ── Injection des champs (source unique : forms.js) ──────────────────────────

function injecterChamps(container, tileName) {
  const fieldsEl = container.querySelector('[data-fields]');
  if (!fieldsEl || fieldsEl.dataset.injected) return;
  if (!FORMS[tileName]) return;
  fieldsEl.innerHTML = FORMS[tileName].template();
  if (typeof FORMS[tileName].init === 'function') {
    FORMS[tileName].init(fieldsEl);
  }
  fieldsEl.dataset.injected = 'true';
  initBlurValidation(fieldsEl, FORMS[tileName]?.messages ?? {});
}

// ── Navigation ───────────────────────────────────────────────────────────────

let _scrollAvantFormulaire = null;
let _dernierBoutonActif = null;
let _cloneEnCoursDEdition = null;
// Salaires : wrapper précis ciblé par le dernier clic "Ajouter" sur une tuile
// répétable, utilisé pour désambiguïser les multiples wrappers "salaire"
// partagés entre les sections Vous/Conjoint/Personnes à charge (cf. plan).
let _wrapperCibleRepetable = null;
let _pacIdSeq = 0;

function naviguerVersFormulaire(tileName) {
  const vueEnsemble = document.getElementById('vue-ensemble');
  const formPage = document.querySelector(`.sim-sous-formulaire[data-tile="${tileName}"]`);
  if (!formPage) return;
  injecterChamps(formPage, tileName);
  if (tileName === 'locationsMeubleesHub') verifierLogementsIncomplets();
  if (tileName === 'fonciersHub') verifierBiensFonciersIncomplets();
  if (tileName === 'locationsHub') verifierBiensLocationsIncomplets();
  if (tileName === 'salaires') construireSectionsSalairesParPersonne();
  if (tileName === 'pensions') construireSectionsPensionsParPersonne();
  if (tileName === 'bncHub') construireSectionsBncParPersonne();
  if (tileName === 'bncHub') verifierActivitesBncIncompletes();
  if (tileName === 'agricolesHub') construireSectionsAgricolesParPersonne();
  if (tileName === 'agricolesHub') verifierActivitesAgricolesIncompletes();
  if (tileName === 'bicHub') construireSectionsBicParPersonne();
  if (tileName === 'bicHub') verifierActivitesBicIncompletes();
  // Fiche rouverte alors qu'elle était en erreur (cf. verifierLogementsIncomplets) :
  // signale tout de suite le(s) champ(s) devenu(s) obligatoire(s) à compléter, sans
  // attendre une tentative d'enregistrement. La validation doit avoir lieu une fois
  // le formulaire affiché (hidden=false) : tant qu'il est masqué, tous ses champs
  // sont considérés comme cachés par validateForm() et ne sont donc pas vérifiés.
  const aValiderApresAffichage = !!_cloneEnCoursDEdition?.classList.contains('sim-tuile-ouvert--erreur');

  if (_cloneEnCoursDEdition?.dataset.formValues) {
    preremplirFormulaire(formPage, JSON.parse(_cloneEnCoursDEdition.dataset.formValues));
  } else {
    // Tuile standard : restaurer les valeurs précédemment saisies si disponibles
    // Frais réels : la tuile vit dans le hub Salaires, pas dans la vue d'ensemble.
    const wrapperStd = document.querySelector(`#vue-ensemble .sim-tuile-wrapper[data-tile="${tileName}"]`)
      ?? (tileName === 'fraisReels' ? document.querySelector('.sim-tuile-wrapper[data-tile="fraisReels"]') : null);
    const panelBStd = wrapperStd?.querySelector('.sim-tuile-ouvert--b');
    if (panelBStd?.dataset.formValues) {
      preremplirFormulaire(formPage, JSON.parse(panelBStd.dataset.formValues));
    }
  }
  // Ne capturer le scroll qu'en quittant réellement la vue d'ensemble (pas lors
  // d'un enchaînement Général → Hub → Logement), pour restaurer le bon point de
  // départ une fois revenu à la vue d'ensemble.
  if (vueEnsemble && !vueEnsemble.hidden) {
    _scrollAvantFormulaire = window.scrollY;
  }
  if (vueEnsemble) vueEnsemble.hidden = true;
  // Masquer tout autre sous-formulaire déjà affiché (cas des écrans chaînés
  // Général → Hub → Logement, où l'on ne repasse pas par la vue d'ensemble).
  document.querySelectorAll('.sim-sous-formulaire').forEach(f => {
    if (f !== formPage) f.hidden = true;
  });
  formPage.hidden = false;
  if (aValiderApresAffichage) validateForm(formPage, FORMS[tileName]?.messages ?? {});
  const wrapper = document.querySelector('.sim-wrapper');
  if (wrapper) wrapper.classList.add('sim-wrapper--sous-formulaire');
  scrollVersSommet();
  // Déplacer le focus sur le titre du sous-formulaire pour les lecteurs d'écran
  const titre = formPage.querySelector('h2');
  if (titre) { titre.tabIndex = -1; titre.focus(); }
}

function naviguerVersVueEnsemble({ scroll = true, focusEl = null } = {}) {
  document.querySelectorAll('.sim-sous-formulaire').forEach(f => { f.hidden = true; });
  const vueEnsemble = document.getElementById('vue-ensemble');
  if (vueEnsemble) vueEnsemble.hidden = false;
  const wrapper = document.querySelector('.sim-wrapper');
  if (wrapper) wrapper.classList.remove('sim-wrapper--sous-formulaire');
  if (scroll && _scrollAvantFormulaire !== null) {
    window.scrollTo({ top: _scrollAvantFormulaire, behavior: 'instant' });
  }
  // Restaurer le focus sur l'élément déclenchant ou sur l'élément fourni
  const cible = focusEl ?? _dernierBoutonActif;
  if (cible) cible.focus();
  _dernierBoutonActif = null;
  _cloneEnCoursDEdition = null;
  _wrapperCibleRepetable = null;

  // Effacer les erreurs de validation si la condition est maintenant résolue
  const spWrapper = document.querySelector('.sim-tuile-wrapper[data-tile="situationPersonnelle"]');
  if (spWrapper?.classList.contains('sim-tuile-wrapper--erreur') && spWrapper.querySelector('.sim-tuile')?.hidden) {
    spWrapper.classList.remove('sim-tuile-wrapper--erreur');
    spWrapper.querySelector('.sim-tuile__msg-erreur')?.remove();
  }
  const errRevenu = document.getElementById('erreur-revenus');
  const section = document.querySelector('section[aria-labelledby="titre-revenus"]');
  if (errRevenu && section?.querySelector('.sim-tuile-wrapper .sim-tuile[hidden]')) {
    errRevenu.hidden = true;
  }

  const pacWrapper = document.querySelector('.sim-tuile-wrapper[data-tile="personneACharge"]');
  if (pacWrapper?.classList.contains('sim-tuile-wrapper--erreur')) {
    const parentSeulCoche = !!document.querySelector('input[name="dp-parent-seul"]:checked');
    const hasAnyPac = document.querySelectorAll('.sim-tuile-ouvert[data-tile="personneACharge"]').length > 0;
    if (!parentSeulCoche || hasAnyPac) {
      pacWrapper.classList.remove('sim-tuile-wrapper--erreur');
      pacWrapper.querySelector('.sim-tuile__msg-erreur')?.remove();
    }
  }
}

function scrollVersSommet() {
  const wrapper = document.querySelector('.sim-wrapper');
  if (wrapper) wrapper.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── Enregistrement ───────────────────────────────────────────────────────────

function enregistrerFormulaire(formPage) {
  const tileName = formPage.dataset.tile;
  const messages = FORMS[tileName]?.messages ?? {};
  if (!validateForm(formPage, messages)) return;

  // ── Cas spécial : écran "Général" des Locations meublées ───────────────────
  // Ne révèle pas encore la tuile de synthèse de la vue d'ensemble : ça n'arrive
  // qu'à la validation du hub (au moins un logement ajouté). Le résumé est stocké à
  // la fois dans la tuile de vue d'ensemble (masquée, pour plus tard) et dans le
  // résumé partiel toujours visible du hub.
  if (tileName === 'locationsMeublees') {
    const lignes = collecterResume(formPage);
    const resumeHtml = lignes.map(({ label, valeur }) =>
      `<div class="sim-resume__ligne">
        <span class="sim-resume__label">${label}</span>
        <strong class="sim-resume__valeur">${valeur}</strong>
      </div>`
    ).join('');

    const formValues = {};
    formPage.querySelectorAll('[data-fields] input, [data-fields] select, [data-fields] textarea').forEach(field => {
      if (!field.name) return;
      if (field.type === 'radio' || field.type === 'checkbox') {
        if (field.checked) formValues[field.name] = field.value;
      } else {
        formValues[field.name] = field.value;
      }
    });

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="locationsMeublees"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (panelB) {
      const resumeEl = panelB.querySelector('.sim-resume');
      if (resumeEl) { resumeEl.innerHTML = resumeHtml; resumeEl.hidden = lignes.length === 0; }
      panelB.dataset.formValues = JSON.stringify(formValues);
      // Stocké à part : reconstruit à la validation du hub avec le détail de
      // chaque logement (cf. construireResumeVueEnsembleLocationsMeublees).
      panelB.dataset.generalResumeHtml = resumeHtml;
    }

    const hubResumeEl = document.querySelector('.sim-sous-formulaire[data-tile="locationsMeubleesHub"] .sim-resume');
    if (hubResumeEl) { hubResumeEl.innerHTML = resumeHtml; hubResumeEl.hidden = lignes.length === 0; }

    naviguerVersFormulaire('locationsMeubleesHub');
    return;
  }

  // ── Cas spécial : hub des Locations meublées (validation finale) ───────────
  if (tileName === 'locationsMeubleesHub') {
    const nbLogements = document.querySelectorAll('.sim-tuile-ouvert[data-tile="locationsMeubleesLogement"]').length;
    const erreurId = 'erreur-locations-meublees-hub';
    let erreurEl = document.getElementById(erreurId);

    if (nbLogements === 0) {
      if (!erreurEl) {
        erreurEl = document.createElement('div');
        erreurEl.id = erreurId;
        erreurEl.className = 'fr-alert fr-alert--error fr-alert--sm';
        erreurEl.innerHTML = '<p>Veuillez ajouter un logement mis en location meublée.</p>';
        formPage.querySelector('[data-lm-logements-liste]')?.after(erreurEl);
      }
      erreurEl.hidden = false;
      erreurEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (erreurEl) erreurEl.hidden = true;

    // Un logement devenu incomplet (régime/catégorie modifiés depuis le Général)
    // doit être mis à jour avant de pouvoir valider la page.
    const logementEnErreur = document.querySelector('.sim-tuile-ouvert--erreur[data-tile="locationsMeubleesLogement"]');
    if (logementEnErreur) {
      logementEnErreur.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="locationsMeublees"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (wrapperVue) wrapperVue.querySelector('.sim-tuile').hidden = true;
    construireResumeVueEnsembleLocationsMeublees();
    if (panelB) panelB.hidden = false;
    const btnModifier = panelB?.querySelector('.sim-tuile__btn--modifier');

    majExonerationCsgDisabled();
    naviguerVersVueEnsemble({ focusEl: btnModifier ?? null });
    return;
  }

  // ── Cas spécial : écran "Général" des Fonciers ──────────────────────────────
  // Même logique que "locationsMeublees" : le résumé est stocké mais la tuile de
  // synthèse de la vue d'ensemble n'est révélée qu'à la validation du hub.
  if (tileName === 'fonciers') {
    const lignes = collecterResume(formPage);
    const resumeHtml = lignes.map(({ label, valeur }) =>
      `<div class="sim-resume__ligne">
        <span class="sim-resume__label">${label}</span>
        <strong class="sim-resume__valeur">${valeur}</strong>
      </div>`
    ).join('');

    const formValues = {};
    formPage.querySelectorAll('[data-fields] input, [data-fields] select, [data-fields] textarea').forEach(field => {
      if (!field.name) return;
      if (field.type === 'radio' || field.type === 'checkbox') {
        if (field.checked) formValues[field.name] = field.value;
      } else {
        formValues[field.name] = field.value;
      }
    });

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="fonciers"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (panelB) {
      const resumeEl = panelB.querySelector('.sim-resume');
      if (resumeEl) { resumeEl.innerHTML = resumeHtml; resumeEl.hidden = lignes.length === 0; }
      panelB.dataset.formValues = JSON.stringify(formValues);
      panelB.dataset.generalResumeHtml = resumeHtml;
    }

    const hubResumeEl = document.querySelector('.sim-sous-formulaire[data-tile="fonciersHub"] .sim-resume');
    if (hubResumeEl) { hubResumeEl.innerHTML = resumeHtml; hubResumeEl.hidden = lignes.length === 0; }

    naviguerVersFormulaire('fonciersHub');
    return;
  }

  // ── Cas spécial : hub des Fonciers (validation finale) ──────────────────────
  if (tileName === 'fonciersHub') {
    const nbBiens = document.querySelectorAll('.sim-tuile-ouvert[data-tile="fonciersBien"]').length;
    const erreurId = 'erreur-fonciers-hub';
    let erreurEl = document.getElementById(erreurId);

    if (nbBiens === 0) {
      if (!erreurEl) {
        erreurEl = document.createElement('div');
        erreurEl.id = erreurId;
        erreurEl.className = 'fr-alert fr-alert--error fr-alert--sm';
        erreurEl.innerHTML = '<p>Veuillez ajouter un bien mis en location (hors locations meublées).</p>';
        formPage.querySelector('[data-fo-biens-liste]')?.after(erreurEl);
      }
      erreurEl.hidden = false;
      erreurEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (erreurEl) erreurEl.hidden = true;

    // Un bien devenu incomplet (régime modifié depuis le Général) doit être
    // mis à jour avant de pouvoir valider la page.
    const bienEnErreur = document.querySelector('.sim-tuile-ouvert--erreur[data-tile="fonciersBien"]');
    if (bienEnErreur) {
      bienEnErreur.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="fonciers"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (wrapperVue) wrapperVue.querySelector('.sim-tuile').hidden = true;
    construireResumeVueEnsembleFonciers();
    if (panelB) panelB.hidden = false;
    const btnModifierFonciers = panelB?.querySelector('.sim-tuile__btn--modifier');

    majExonerationCsgDisabled();
    naviguerVersVueEnsemble({ focusEl: btnModifierFonciers ?? null });
    return;
  }

  // ── Cas spécial : écran "Général" des Locations (prototype) ────────────────
  // Même logique que "fonciers", mais le résumé est découpé en une section par
  // type de location coché (Revenus fonciers / Revenus de locations meublées).
  if (tileName === 'locations') {
    const sections = [...formPage.querySelectorAll('[data-fields] [data-resume-section]')]
      .filter(section => !section.hidden)
      .map(section => ({
        titre: section.dataset.resumeSection,
        lignesHtml: lignesVersResumeHtml(collecterResume(section)),
      }));

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="locations"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (panelB) {
      panelB.dataset.formValues = JSON.stringify(serialiserChamps(formPage));
      // Reconstruit à la validation du hub avec le détail de chaque bien
      // (cf. construireResumeVueEnsembleLocations).
      panelB.dataset.generalSections = JSON.stringify(sections);
    }

    const hubResumeEl = document.querySelector('.sim-sous-formulaire[data-tile="locationsHub"] .sim-resume');
    if (hubResumeEl) {
      hubResumeEl.innerHTML = '';
      sections.forEach(({ titre, lignesHtml }) => {
        hubResumeEl.appendChild(construireSectionResumeLocations(titre, lignesHtml, []));
      });
      hubResumeEl.hidden = sections.length === 0;
    }

    naviguerVersFormulaire('locationsHub');
    return;
  }

  // ── Cas spécial : hub des Locations (validation finale) ────────────────────
  if (tileName === 'locationsHub') {
    const nbBiens = document.querySelectorAll('.sim-tuile-ouvert[data-tile="locationsBien"]').length;
    const erreurId = 'erreur-locations-hub';
    let erreurEl = document.getElementById(erreurId);

    if (nbBiens === 0) {
      if (!erreurEl) {
        erreurEl = document.createElement('div');
        erreurEl.id = erreurId;
        erreurEl.className = 'fr-alert fr-alert--error fr-alert--sm';
        erreurEl.innerHTML = '<p>Veuillez ajouter un bien mis en location.</p>';
        formPage.querySelector('[data-loc-biens-liste]')?.after(erreurEl);
      }
      erreurEl.hidden = false;
      erreurEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (erreurEl) erreurEl.hidden = true;

    // Un bien devenu incomplet (infos générales modifiées) doit être mis à
    // jour avant de pouvoir valider la page.
    const bienEnErreur = document.querySelector('.sim-tuile-ouvert--erreur[data-tile="locationsBien"]');
    if (bienEnErreur) {
      bienEnErreur.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="locations"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (wrapperVue) wrapperVue.querySelector('.sim-tuile').hidden = true;
    construireResumeVueEnsembleLocations();
    if (panelB) panelB.hidden = false;
    const btnModifierLocations = panelB?.querySelector('.sim-tuile__btn--modifier');

    majExonerationCsgDisabled();
    naviguerVersVueEnsemble({ focusEl: btnModifierLocations ?? null });
    return;
  }

  // ── Cas spécial : formulaire d'un salaire individuel ────────────────────────
  // Contrairement aux autres tuiles répétables, "salaire" est partagé par
  // plusieurs wrappers physiques (un par section Vous/Conjoint/Personne à
  // charge, cf. data-personne) : la résolution générique ci-dessous ne
  // trouverait que le premier wrapper "salaire" du document, donc on résout
  // ici le bon wrapper cible en priorité via la fiche en cours de modification,
  // sinon via le wrapper précis ciblé par le dernier clic "Ajouter".
  if (tileName === 'salaire') {
    let wrapperCible = null;
    if (_cloneEnCoursDEdition?.dataset.personne !== undefined) {
      wrapperCible = document.querySelector(
        `.sim-tuile-wrapper[data-tile="salaire"][data-personne="${_cloneEnCoursDEdition.dataset.personne}"]`
      );
    }
    if (!wrapperCible && _wrapperCibleRepetable?.dataset.tile === 'salaire') {
      wrapperCible = _wrapperCibleRepetable;
    }
    if (!wrapperCible) {
      naviguerVersFormulaire('salaires');
      return;
    }

    const lignes = collecterResume(formPage);
    const panelTemplate = wrapperCible.querySelector('.sim-tuile-ouvert--b');

    const formValues = {};
    formPage.querySelectorAll('[data-fields] input, [data-fields] select, [data-fields] textarea').forEach(field => {
      if (!field.name) return;
      if (field.type === 'radio' || field.type === 'checkbox') {
        if (field.checked) formValues[field.name] = field.value;
      } else {
        formValues[field.name] = field.value;
      }
    });

    if (panelTemplate) {
      const clone = panelTemplate.cloneNode(true);
      clone.dataset.tile = tileName;
      clone.dataset.personne = wrapperCible.dataset.personne;
      clone.hidden = false;

      const existingFiches = [...document.querySelectorAll(
        `.sim-tuile-ouvert[data-tile="salaire"][data-personne="${wrapperCible.dataset.personne}"]`
      )];
      const index = _cloneEnCoursDEdition
        ? existingFiches.indexOf(_cloneEnCoursDEdition) + 1
        : existingFiches.length + 1;

      const nom = formPage.querySelector('input[name="sa-nom"]')?.value.trim();
      const titre = nom || `Salaire ${index}`;
      const nomEl = clone.querySelector('[data-sa-nom]');
      if (nomEl) nomEl.textContent = titre;

      const resumeEl = clone.querySelector('.sim-resume');
      if (resumeEl && lignes.length > 0) {
        resumeEl.innerHTML = lignes.map(({ label, valeur }) =>
          `<div class="sim-resume__ligne">
            <span class="sim-resume__label">${label}</span>
            <strong class="sim-resume__valeur">${valeur}</strong>
          </div>`
        ).join('');
        resumeEl.hidden = false;
      }

      const btnModifier = clone.querySelector('.sim-tuile__btn--modifier');
      if (btnModifier) btnModifier.setAttribute('aria-label', `Modifier ${titre}`);

      clone.dataset.formValues = JSON.stringify(formValues);

      if (_cloneEnCoursDEdition) {
        _cloneEnCoursDEdition.replaceWith(clone);
        _cloneEnCoursDEdition = null;
      } else {
        wrapperCible.before(clone);
      }
    }

    formPage.querySelectorAll('[data-fields]').forEach(el => {
      el.innerHTML = '';
      delete el.dataset.injected;
    });

    mettreAJourCompteursSalaires();
    document.getElementById('erreur-salaires-hub')?.setAttribute('hidden', '');
    naviguerVersFormulaire('salaires');
    return;
  }

  // ── Cas spécial : hub des Salaires (validation finale) ──────────────────────
  if (tileName === 'salaires') {
    const nbSalaires = document.querySelectorAll('.sim-tuile-ouvert[data-tile="salaire"]').length;
    const erreurId = 'erreur-salaires-hub';
    let erreurEl = document.getElementById(erreurId);

    if (nbSalaires === 0) {
      if (!erreurEl) {
        erreurEl = document.createElement('div');
        erreurEl.id = erreurId;
        erreurEl.className = 'fr-alert fr-alert--error fr-alert--sm';
        erreurEl.innerHTML = '<p>Veuillez ajouter un salaire.</p>';
        formPage.querySelector('[data-salaires-personnes]')?.after(erreurEl);
      }
      erreurEl.hidden = false;
      erreurEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (erreurEl) erreurEl.hidden = true;

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="salaires"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (wrapperVue) wrapperVue.querySelector('.sim-tuile').hidden = true;
    construireResumeVueEnsembleSalaires();
    if (panelB) panelB.hidden = false;
    const btnModifierSalaires = panelB?.querySelector('.sim-tuile__btn--modifier');

    naviguerVersVueEnsemble({ focusEl: btnModifierSalaires ?? null });
    return;
  }

  // ── Cas spécial : formulaire d'une pension individuelle ─────────────────────
  // Même logique que "salaire" (cf. plus haut) : plusieurs wrappers physiques
  // partagent data-tile="pension", un par section Vous/Conjoint/Personne à
  // charge, distingués par data-personne.
  if (tileName === 'pension') {
    let wrapperCible = null;
    if (_cloneEnCoursDEdition?.dataset.personne !== undefined) {
      wrapperCible = document.querySelector(
        `.sim-tuile-wrapper[data-tile="pension"][data-personne="${_cloneEnCoursDEdition.dataset.personne}"]`
      );
    }
    if (!wrapperCible && _wrapperCibleRepetable?.dataset.tile === 'pension') {
      wrapperCible = _wrapperCibleRepetable;
    }
    if (!wrapperCible) {
      naviguerVersFormulaire('pensions');
      return;
    }

    const lignes = collecterResume(formPage);
    const panelTemplate = wrapperCible.querySelector('.sim-tuile-ouvert--b');

    const formValues = {};
    formPage.querySelectorAll('[data-fields] input, [data-fields] select, [data-fields] textarea').forEach(field => {
      if (!field.name) return;
      if (field.type === 'radio' || field.type === 'checkbox') {
        if (field.checked) formValues[field.name] = field.value;
      } else {
        formValues[field.name] = field.value;
      }
    });

    // "Vous résidez en Polynésie française ou à Wallis et Futuna" : si cochée
    // sur cette pension, elle doit l'être automatiquement sur toutes les
    // autres pensions déjà enregistrées (cf. maquette Figma).
    if (formValues['pe-polynesie'] === 'on') {
      document.querySelectorAll('.sim-tuile-ouvert[data-tile="pension"]').forEach(autre => {
        if (autre === _cloneEnCoursDEdition || !autre.dataset.formValues) return;
        const valeurs = JSON.parse(autre.dataset.formValues);
        // La case n'existe pas pour une rente viagère à titre onéreux.
        if (valeurs['pe-rente-viagere'] === 'oui') return;
        if (valeurs['pe-polynesie'] !== 'on') {
          valeurs['pe-polynesie'] = 'on';
          autre.dataset.formValues = JSON.stringify(valeurs);
        }
      });
    }

    if (panelTemplate) {
      const clone = panelTemplate.cloneNode(true);
      clone.dataset.tile = tileName;
      clone.dataset.personne = wrapperCible.dataset.personne;
      clone.hidden = false;

      const existingFiches = [...document.querySelectorAll(
        `.sim-tuile-ouvert[data-tile="pension"][data-personne="${wrapperCible.dataset.personne}"]`
      )];
      const index = _cloneEnCoursDEdition
        ? existingFiches.indexOf(_cloneEnCoursDEdition) + 1
        : existingFiches.length + 1;

      const nom = formPage.querySelector('input[name="pe-nom"]')?.value.trim();
      const titre = nom || `Pension ou rente ${index}`;
      const nomEl = clone.querySelector('[data-pe-nom]');
      if (nomEl) nomEl.textContent = titre;

      const resumeEl = clone.querySelector('.sim-resume');
      if (resumeEl && lignes.length > 0) {
        resumeEl.innerHTML = lignes.map(({ label, valeur }) =>
          `<div class="sim-resume__ligne">
            <span class="sim-resume__label">${label}</span>
            <strong class="sim-resume__valeur">${valeur}</strong>
          </div>`
        ).join('');
        resumeEl.hidden = false;
      }

      const btnModifier = clone.querySelector('.sim-tuile__btn--modifier');
      if (btnModifier) btnModifier.setAttribute('aria-label', `Modifier ${titre}`);

      clone.dataset.formValues = JSON.stringify(formValues);

      if (_cloneEnCoursDEdition) {
        _cloneEnCoursDEdition.replaceWith(clone);
        _cloneEnCoursDEdition = null;
      } else {
        wrapperCible.before(clone);
      }
    }

    formPage.querySelectorAll('[data-fields]').forEach(el => {
      el.innerHTML = '';
      delete el.dataset.injected;
    });

    mettreAJourCompteursPensions();
    document.getElementById('erreur-pensions-hub')?.setAttribute('hidden', '');
    naviguerVersFormulaire('pensions');
    return;
  }

  // ── Cas spécial : hub des Pensions (validation finale) ──────────────────────
  if (tileName === 'pensions') {
    const nbPensions = document.querySelectorAll('.sim-tuile-ouvert[data-tile="pension"]').length;
    const erreurId = 'erreur-pensions-hub';
    let erreurEl = document.getElementById(erreurId);

    if (nbPensions === 0) {
      if (!erreurEl) {
        erreurEl = document.createElement('div');
        erreurEl.id = erreurId;
        erreurEl.className = 'fr-alert fr-alert--error fr-alert--sm';
        erreurEl.innerHTML = '<p>Veuillez ajouter une pension ou une rente viagère.</p>';
        formPage.querySelector('[data-pensions-personnes]')?.after(erreurEl);
      }
      erreurEl.hidden = false;
      erreurEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (erreurEl) erreurEl.hidden = true;

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="pensions"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (wrapperVue) wrapperVue.querySelector('.sim-tuile').hidden = true;
    construireResumeVueEnsemblePensions();
    if (panelB) panelB.hidden = false;
    const btnModifierPensions = panelB?.querySelector('.sim-tuile__btn--modifier');

    naviguerVersVueEnsemble({ focusEl: btnModifierPensions ?? null });
    return;
  }

  // ── Cas spécial : écran "Général" des BNC ───────────────────────────────────
  // Même logique que "locationsMeublees" : le résumé est stocké mais la tuile de
  // synthèse de la vue d'ensemble n'est révélée qu'à la validation du hub.
  if (tileName === 'bnc') {
    const lignes = collecterResume(formPage);
    const resumeHtml = lignesVersResumeHtml(lignes);

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="bnc"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (panelB) {
      const resumeEl = panelB.querySelector('.sim-resume');
      if (resumeEl) { resumeEl.innerHTML = resumeHtml; resumeEl.hidden = lignes.length === 0; }
      panelB.dataset.formValues = JSON.stringify(serialiserChamps(formPage));
      panelB.dataset.generalResumeHtml = resumeHtml;
    }

    const hubResumeEl = document.querySelector('.sim-sous-formulaire[data-tile="bncHub"] .sim-resume');
    if (hubResumeEl) { hubResumeEl.innerHTML = resumeHtml; hubResumeEl.hidden = lignes.length === 0; }

    naviguerVersFormulaire('bncHub');
    return;
  }

  // ── Cas spécial : formulaire d'une activité non commerciale ─────────────────
  // Même logique que "pension" : plusieurs wrappers physiques partagent
  // data-tile="bncActivite", un par section Vous/Conjoint/Personne à charge,
  // distingués par data-personne.
  if (tileName === 'bncActivite') {
    let wrapperCible = null;
    if (_cloneEnCoursDEdition?.dataset.personne !== undefined) {
      wrapperCible = document.querySelector(
        `.sim-tuile-wrapper[data-tile="bncActivite"][data-personne="${_cloneEnCoursDEdition.dataset.personne}"]`
      );
    }
    if (!wrapperCible && _wrapperCibleRepetable?.dataset.tile === 'bncActivite') {
      wrapperCible = _wrapperCibleRepetable;
    }
    if (!wrapperCible) {
      naviguerVersFormulaire('bncHub');
      return;
    }

    const lignes = collecterResume(formPage);
    const panelTemplate = wrapperCible.querySelector('.sim-tuile-ouvert--b');

    if (panelTemplate) {
      const clone = panelTemplate.cloneNode(true);
      clone.dataset.tile = tileName;
      clone.dataset.personne = wrapperCible.dataset.personne;
      clone.hidden = false;

      const existantes = [...document.querySelectorAll(
        `.sim-tuile-ouvert[data-tile="bncActivite"][data-personne="${wrapperCible.dataset.personne}"]`
      )];
      const index = _cloneEnCoursDEdition
        ? existantes.indexOf(_cloneEnCoursDEdition) + 1
        : existantes.length + 1;

      const nom = formPage.querySelector('input[name="bnc-act-nom"]')?.value.trim();
      const titre = nom || `Activité ${index}`;
      const nomEl = clone.querySelector('[data-bnc-nom]');
      if (nomEl) nomEl.textContent = titre;

      const resumeEl = clone.querySelector('.sim-resume');
      if (resumeEl && lignes.length > 0) {
        resumeEl.innerHTML = lignesVersResumeHtml(lignes);
        resumeEl.hidden = false;
      }

      const btnModifier = clone.querySelector('.sim-tuile__btn--modifier');
      if (btnModifier) btnModifier.setAttribute('aria-label', `Modifier ${titre}`);

      clone.dataset.formValues = JSON.stringify(serialiserChamps(formPage));

      if (_cloneEnCoursDEdition) {
        _cloneEnCoursDEdition.replaceWith(clone);
        _cloneEnCoursDEdition = null;
      } else {
        wrapperCible.before(clone);
      }
    }

    formPage.querySelectorAll('[data-fields]').forEach(el => {
      el.innerHTML = '';
      delete el.dataset.injected;
    });

    mettreAJourCompteursBnc();
    document.getElementById('erreur-bnc-hub')?.setAttribute('hidden', '');
    naviguerVersFormulaire('bncHub');
    return;
  }

  // ── Cas spécial : hub des BNC (validation finale) ───────────────────────────
  if (tileName === 'bncHub') {
    const nbActivites = document.querySelectorAll('.sim-tuile-ouvert[data-tile="bncActivite"]').length;
    const erreurId = 'erreur-bnc-hub';
    let erreurEl = document.getElementById(erreurId);

    if (nbActivites === 0) {
      if (!erreurEl) {
        erreurEl = document.createElement('div');
        erreurEl.id = erreurId;
        erreurEl.className = 'fr-alert fr-alert--error fr-alert--sm';
        erreurEl.innerHTML = '<p>Veuillez ajouter une activité.</p>';
        formPage.querySelector('[data-bnc-personnes]')?.after(erreurEl);
      }
      erreurEl.hidden = false;
      erreurEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (erreurEl) erreurEl.hidden = true;

    // Une activité devenue incomplète (régime modifié depuis le Général) doit
    // être mise à jour avant de pouvoir valider la page.
    const activiteEnErreur = document.querySelector('.sim-tuile-ouvert--erreur[data-tile="bncActivite"]');
    if (activiteEnErreur) {
      activiteEnErreur.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="bnc"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (wrapperVue) wrapperVue.querySelector('.sim-tuile').hidden = true;
    construireResumeVueEnsembleBnc();
    if (panelB) panelB.hidden = false;
    const btnModifierBnc = panelB?.querySelector('.sim-tuile__btn--modifier');

    naviguerVersVueEnsemble({ focusEl: btnModifierBnc ?? null });
    return;
  }

  // ── Cas spécial : écran "Général" des BIC ───────────────────────────────────
  // Même logique que "locationsMeublees" : le résumé est stocké mais la tuile de
  // synthèse de la vue d'ensemble n'est révélée qu'à la validation du hub.
  if (tileName === 'bic') {
    const lignes = collecterResume(formPage);
    const resumeHtml = lignesVersResumeHtml(lignes);

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="bic"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (panelB) {
      const resumeEl = panelB.querySelector('.sim-resume');
      if (resumeEl) { resumeEl.innerHTML = resumeHtml; resumeEl.hidden = lignes.length === 0; }
      panelB.dataset.formValues = JSON.stringify(serialiserChamps(formPage));
      panelB.dataset.generalResumeHtml = resumeHtml;
    }

    const hubResumeEl = document.querySelector('.sim-sous-formulaire[data-tile="bicHub"] .sim-resume');
    if (hubResumeEl) { hubResumeEl.innerHTML = resumeHtml; hubResumeEl.hidden = lignes.length === 0; }

    naviguerVersFormulaire('bicHub');
    return;
  }

  // ── Cas spécial : formulaire d'une activité non commerciale ─────────────────
  // Même logique que "pension" : plusieurs wrappers physiques partagent
  // data-tile="bicActivite", un par section Vous/Conjoint/Personne à charge,
  // distingués par data-personne.
  if (tileName === 'bicActivite') {
    let wrapperCible = null;
    if (_cloneEnCoursDEdition?.dataset.personne !== undefined) {
      wrapperCible = document.querySelector(
        `.sim-tuile-wrapper[data-tile="bicActivite"][data-personne="${_cloneEnCoursDEdition.dataset.personne}"]`
      );
    }
    if (!wrapperCible && _wrapperCibleRepetable?.dataset.tile === 'bicActivite') {
      wrapperCible = _wrapperCibleRepetable;
    }
    if (!wrapperCible) {
      naviguerVersFormulaire('bicHub');
      return;
    }

    const lignes = collecterResume(formPage);
    const panelTemplate = wrapperCible.querySelector('.sim-tuile-ouvert--b');

    if (panelTemplate) {
      const clone = panelTemplate.cloneNode(true);
      clone.dataset.tile = tileName;
      clone.dataset.personne = wrapperCible.dataset.personne;
      clone.hidden = false;

      const existantes = [...document.querySelectorAll(
        `.sim-tuile-ouvert[data-tile="bicActivite"][data-personne="${wrapperCible.dataset.personne}"]`
      )];
      const index = _cloneEnCoursDEdition
        ? existantes.indexOf(_cloneEnCoursDEdition) + 1
        : existantes.length + 1;

      const nom = formPage.querySelector('input[name="bic-act-nom"]')?.value.trim();
      const titre = nom || `Activité ${index}`;
      const nomEl = clone.querySelector('[data-bic-nom]');
      if (nomEl) nomEl.textContent = titre;

      const resumeEl = clone.querySelector('.sim-resume');
      if (resumeEl && lignes.length > 0) {
        resumeEl.innerHTML = lignesVersResumeHtml(lignes);
        resumeEl.hidden = false;
      }

      const btnModifier = clone.querySelector('.sim-tuile__btn--modifier');
      if (btnModifier) btnModifier.setAttribute('aria-label', `Modifier ${titre}`);

      clone.dataset.formValues = JSON.stringify(serialiserChamps(formPage));

      if (_cloneEnCoursDEdition) {
        _cloneEnCoursDEdition.replaceWith(clone);
        _cloneEnCoursDEdition = null;
      } else {
        wrapperCible.before(clone);
      }
    }

    formPage.querySelectorAll('[data-fields]').forEach(el => {
      el.innerHTML = '';
      delete el.dataset.injected;
    });

    mettreAJourCompteursBic();
    document.getElementById('erreur-bic-hub')?.setAttribute('hidden', '');
    naviguerVersFormulaire('bicHub');
    return;
  }

  // ── Cas spécial : hub des BIC (validation finale) ───────────────────────────
  if (tileName === 'bicHub') {
    const nbActivites = document.querySelectorAll('.sim-tuile-ouvert[data-tile="bicActivite"]').length;
    const erreurId = 'erreur-bic-hub';
    let erreurEl = document.getElementById(erreurId);

    if (nbActivites === 0) {
      if (!erreurEl) {
        erreurEl = document.createElement('div');
        erreurEl.id = erreurId;
        erreurEl.className = 'fr-alert fr-alert--error fr-alert--sm';
        erreurEl.innerHTML = '<p>Veuillez ajouter une activité.</p>';
        formPage.querySelector('[data-bic-personnes]')?.after(erreurEl);
      }
      erreurEl.hidden = false;
      erreurEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (erreurEl) erreurEl.hidden = true;

    // Une activité devenue incomplète (régime modifié depuis le Général) doit
    // être mise à jour avant de pouvoir valider la page.
    const activiteEnErreur = document.querySelector('.sim-tuile-ouvert--erreur[data-tile="bicActivite"]');
    if (activiteEnErreur) {
      activiteEnErreur.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="bic"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (wrapperVue) wrapperVue.querySelector('.sim-tuile').hidden = true;
    construireResumeVueEnsembleBic();
    if (panelB) panelB.hidden = false;
    const btnModifierBic = panelB?.querySelector('.sim-tuile__btn--modifier');

    naviguerVersVueEnsemble({ focusEl: btnModifierBic ?? null });
    return;
  }

  // ── Cas spécial : écran "Général" des revenus agricoles ───────────────────────────────────
  // Même logique que "locationsMeublees" : le résumé est stocké mais la tuile de
  // synthèse de la vue d'ensemble n'est révélée qu'à la validation du hub.
  if (tileName === 'agricoles') {
    const lignes = collecterResume(formPage);
    const resumeHtml = lignesVersResumeHtml(lignes);

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="agricoles"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (panelB) {
      const resumeEl = panelB.querySelector('.sim-resume');
      if (resumeEl) { resumeEl.innerHTML = resumeHtml; resumeEl.hidden = lignes.length === 0; }
      panelB.dataset.formValues = JSON.stringify(serialiserChamps(formPage));
      panelB.dataset.generalResumeHtml = resumeHtml;
    }

    const hubResumeEl = document.querySelector('.sim-sous-formulaire[data-tile="agricolesHub"] .sim-resume');
    if (hubResumeEl) { hubResumeEl.innerHTML = resumeHtml; hubResumeEl.hidden = lignes.length === 0; }

    naviguerVersFormulaire('agricolesHub');
    return;
  }

  // ── Cas spécial : formulaire d'une activité non commerciale ─────────────────
  // Même logique que "pension" : plusieurs wrappers physiques partagent
  // data-tile="agricolesActivite", un par section Vous/Conjoint/Personne à charge,
  // distingués par data-personne.
  if (tileName === 'agricolesActivite') {
    let wrapperCible = null;
    if (_cloneEnCoursDEdition?.dataset.personne !== undefined) {
      wrapperCible = document.querySelector(
        `.sim-tuile-wrapper[data-tile="agricolesActivite"][data-personne="${_cloneEnCoursDEdition.dataset.personne}"]`
      );
    }
    if (!wrapperCible && _wrapperCibleRepetable?.dataset.tile === 'agricolesActivite') {
      wrapperCible = _wrapperCibleRepetable;
    }
    if (!wrapperCible) {
      naviguerVersFormulaire('agricolesHub');
      return;
    }

    const lignes = collecterResume(formPage);
    const panelTemplate = wrapperCible.querySelector('.sim-tuile-ouvert--b');

    if (panelTemplate) {
      const clone = panelTemplate.cloneNode(true);
      clone.dataset.tile = tileName;
      clone.dataset.personne = wrapperCible.dataset.personne;
      clone.hidden = false;

      const existantes = [...document.querySelectorAll(
        `.sim-tuile-ouvert[data-tile="agricolesActivite"][data-personne="${wrapperCible.dataset.personne}"]`
      )];
      const index = _cloneEnCoursDEdition
        ? existantes.indexOf(_cloneEnCoursDEdition) + 1
        : existantes.length + 1;

      const nom = formPage.querySelector('input[name="agri-act-nom"]')?.value.trim();
      const titre = nom || `Activité ${index}`;
      const nomEl = clone.querySelector('[data-agri-nom]');
      if (nomEl) nomEl.textContent = titre;

      const resumeEl = clone.querySelector('.sim-resume');
      if (resumeEl && lignes.length > 0) {
        resumeEl.innerHTML = lignesVersResumeHtml(lignes);
        resumeEl.hidden = false;
      }

      const btnModifier = clone.querySelector('.sim-tuile__btn--modifier');
      if (btnModifier) btnModifier.setAttribute('aria-label', `Modifier ${titre}`);

      clone.dataset.formValues = JSON.stringify(serialiserChamps(formPage));

      if (_cloneEnCoursDEdition) {
        _cloneEnCoursDEdition.replaceWith(clone);
        _cloneEnCoursDEdition = null;
      } else {
        wrapperCible.before(clone);
      }
    }

    formPage.querySelectorAll('[data-fields]').forEach(el => {
      el.innerHTML = '';
      delete el.dataset.injected;
    });

    mettreAJourCompteursAgricoles();
    document.getElementById('erreur-agricoles-hub')?.setAttribute('hidden', '');
    naviguerVersFormulaire('agricolesHub');
    return;
  }

  // ── Cas spécial : hub des revenus agricoles (validation finale) ───────────────────────────
  if (tileName === 'agricolesHub') {
    const nbActivites = document.querySelectorAll('.sim-tuile-ouvert[data-tile="agricolesActivite"]').length;
    const erreurId = 'erreur-agricoles-hub';
    let erreurEl = document.getElementById(erreurId);

    if (nbActivites === 0) {
      if (!erreurEl) {
        erreurEl = document.createElement('div');
        erreurEl.id = erreurId;
        erreurEl.className = 'fr-alert fr-alert--error fr-alert--sm';
        erreurEl.innerHTML = '<p>Veuillez ajouter une activité.</p>';
        formPage.querySelector('[data-agri-personnes]')?.after(erreurEl);
      }
      erreurEl.hidden = false;
      erreurEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (erreurEl) erreurEl.hidden = true;

    // Une activité devenue incomplète (régime modifié depuis le Général) doit
    // être mise à jour avant de pouvoir valider la page.
    const activiteEnErreur = document.querySelector('.sim-tuile-ouvert--erreur[data-tile="agricolesActivite"]');
    if (activiteEnErreur) {
      activiteEnErreur.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="agricoles"]');
    const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
    if (wrapperVue) wrapperVue.querySelector('.sim-tuile').hidden = true;
    construireResumeVueEnsembleAgricoles();
    if (panelB) panelB.hidden = false;
    const btnModifierAgricoles = panelB?.querySelector('.sim-tuile__btn--modifier');

    naviguerVersVueEnsemble({ focusEl: btnModifierAgricoles ?? null });
    return;
  }

  // Non scopé à #vue-ensemble : contrairement à "locationsMeublees"/"fonciers"
  // (traités plus haut), les wrappers répétables "locationsMeubleesLogement" et
  // "fonciersBien" vivent dans leur écran hub respectif.
  const wrapper = document.querySelector(`.sim-tuile-wrapper[data-tile="${tileName}"]`);

  if (wrapper) {

    // ── Tuile répétable ───────────────────────────────────────────────────────
    if ('tileRepeatable' in wrapper.dataset) {

      // Vérifier l'unicité du prénom entre fiches PAC
      const prenomInput = formPage.querySelector('input[name="pac-intitule"]');
      if (prenomInput) {
        const prenomVal = prenomInput.value.trim().toLowerCase();
        const existingPacs = [...document.querySelectorAll(`.sim-tuile-ouvert[data-tile="${tileName}"]`)];
        const isDuplicate = existingPacs.some(fiche => {
          if (fiche === _cloneEnCoursDEdition) return false;
          return fiche.querySelector('[data-pac-prenom]')?.textContent.trim().toLowerCase() === prenomVal;
        });
        if (isDuplicate) {
          setError(prenomInput, messages['pac-intitule']?.prenomDuplique ?? 'Ce prénom est déjà utilisé.');
          prenomInput.focus();
          return;
        }
      }

      let lignes = collecterResume(formPage);
      const panelTemplate = wrapper.querySelector('.sim-tuile-ouvert--b');
      let focusCible = wrapper.querySelector('.sim-tuile__btn--ajouter') ?? null;

      // Sérialiser les valeurs du formulaire pour permettre la ré-édition
      const formValues = {};
      formPage.querySelectorAll('[data-fields] input, [data-fields] select, [data-fields] textarea').forEach(field => {
        if (!field.name) return;
        if (field.type === 'radio' || field.type === 'checkbox') {
          if (field.checked) formValues[field.name] = field.value;
        } else {
          formValues[field.name] = field.value;
        }
      });

      if (panelTemplate) {
        const clone = panelTemplate.cloneNode(true);
        clone.dataset.tile = tileName;
        clone.hidden = false;

        const existingFiches = [...document.querySelectorAll(`.sim-tuile-ouvert[data-tile="${tileName}"]`)];
        const index = _cloneEnCoursDEdition
          ? existingFiches.indexOf(_cloneEnCoursDEdition) + 1
          : existingFiches.length + 1;
        let titre = '';

        if (tileName === 'personneACharge') {
          // Identifiant stable, indépendant du prénom (qui peut être modifié
          // via "Modifier") : utilisé par les Salaires pour associer une
          // section par personne à charge sans perdre ses données si elle
          // est renommée.
          clone.dataset.pacId = _cloneEnCoursDEdition?.dataset.pacId || `pac-${++_pacIdSeq}`;

          // Remplissage spécifique personne à charge
          const prenom = formPage.querySelector('input[name="pac-intitule"]')?.value.trim();
          titre = prenom || `Personne à charge ${index}`;
          const prenomEl = clone.querySelector('[data-pac-prenom]');
          if (prenomEl) prenomEl.textContent = titre;

          const situationSelect = formPage.querySelector('select[name="pac-situation"]');
          const situationTexte = situationSelect?.selectedIndex > 0
            ? situationSelect.options[situationSelect.selectedIndex].text : '';
          const situationEl = clone.querySelector('[data-pac-situation]');
          if (situationEl) {
            situationEl.textContent = situationTexte;
            situationEl.hidden = !situationTexte;
          }

          lignes = lignes.filter(l => l.label !== 'Prénom' && l.label !== 'Situation');
        } else if (tileName === 'locationsMeubleesLogement') {
          // Remplissage spécifique logement en location meublée
          const nom = formPage.querySelector('input[name="lm-logement-nom"]')?.value.trim();
          titre = nom || `Logement meublé ${index}`;
          const nomEl = clone.querySelector('[data-lm-logement-nom]');
          if (nomEl) nomEl.textContent = titre;
        } else if (tileName === 'fonciersBien') {
          // Remplissage spécifique bien foncier
          const nom = formPage.querySelector('input[name="fo-bien-nom"]')?.value.trim();
          titre = nom || `Bien ${index}`;
          const nomEl = clone.querySelector('[data-fo-bien-nom]');
          if (nomEl) nomEl.textContent = titre;
        } else if (tileName === 'locationsBien') {
          // Remplissage spécifique bien du parcours Locations
          const nom = formPage.querySelector('input[name="loc-bien-nom"]')?.value.trim();
          titre = nom || `Bien ${index}`;
          const nomEl = clone.querySelector('[data-loc-bien-nom]');
          if (nomEl) nomEl.textContent = titre;

          // Type de location toujours affiché en tête du résumé, y compris
          // quand la question était masquée (un seul type coché au Général).
          lignes = lignes.filter(l => l.label !== 'Location');
          const typeLibelle = { nue: 'Nue (foncier)', meublee: 'Meublée' }[formValues['loc-bien-type']];
          if (typeLibelle) lignes.unshift({ label: 'Location', valeur: typeLibelle });
        }

        const resumeEl = clone.querySelector('.sim-resume');
        if (resumeEl && lignes.length > 0) {
          resumeEl.innerHTML = lignes.map(({ label, valeur }) =>
            `<div class="sim-resume__ligne">
              <span class="sim-resume__label">${label}</span>
              <strong class="sim-resume__valeur">${valeur}</strong>
            </div>`
          ).join('');
          resumeEl.hidden = false;
        }

        const btnModifier = clone.querySelector('.sim-tuile__btn--modifier');
        if (btnModifier && titre) btnModifier.setAttribute('aria-label', `Modifier ${titre}`);
        focusCible = btnModifier ?? focusCible;

        clone.dataset.formValues = JSON.stringify(formValues);

        if (_cloneEnCoursDEdition) {
          // Modification d'une fiche existante : remplacer le clone en place
          _cloneEnCoursDEdition.replaceWith(clone);
          _cloneEnCoursDEdition = null;
        } else {
          // Nouvelle fiche : insérer avant le wrapper
          wrapper.before(clone);
          mettreAJourNombreParts();
        }
      }

      // Réinitialiser le sous-formulaire pour la prochaine saisie
      formPage.querySelectorAll('[data-fields]').forEach(el => {
        el.innerHTML = '';
        delete el.dataset.injected;
      });

      majExonerationCsgDisabled();

      if (tileName === 'locationsMeubleesLogement') {
        // Retour au hub (pas à la vue d'ensemble) : le logement vient s'ajouter à
        // la liste qui vit dans l'écran hub, pas dans la vue d'ensemble.
        document.getElementById('erreur-locations-meublees-hub')?.setAttribute('hidden', '');
        naviguerVersFormulaire('locationsMeubleesHub');
      } else if (tileName === 'fonciersBien') {
        document.getElementById('erreur-fonciers-hub')?.setAttribute('hidden', '');
        naviguerVersFormulaire('fonciersHub');
      } else if (tileName === 'locationsBien') {
        document.getElementById('erreur-locations-hub')?.setAttribute('hidden', '');
        naviguerVersFormulaire('locationsHub');
      } else {
        naviguerVersVueEnsemble({ focusEl: focusCible });
      }
      return;
    }

    // ── Tuile standard ────────────────────────────────────────────────────────
    let lignes = collecterResume(formPage);

    if (tileName === 'situationPersonnelle') {
      const demiPartSpecifique = formPage.querySelector(
        'input[name="demi-parts"]:checked:not([value="aucune"])'
      );
      lignes.push({ label: '1/2 part supplémentaire', valeur: demiPartSpecifique ? 'Oui' : 'Non' });
      mettreAJourNombreParts();
    }

    const resumeEl = wrapper.querySelector('.sim-resume');
    if (resumeEl && lignes.length > 0) {
      resumeEl.innerHTML = lignes.map(({ label, valeur }) =>
        `<div class="sim-resume__ligne">
          <span class="sim-resume__label">${label}</span>
          <strong class="sim-resume__valeur">${valeur}</strong>
        </div>`
      ).join('');
      resumeEl.hidden = false;
    } else if (resumeEl && formPage.dataset.resumeVide) {
      // Rubrique aux champs tous optionnels (ex : capitaux mobiliers) enregistrée
      // sans aucune saisie : on le signale plutôt que d'afficher une tuile vide.
      const message = document.createElement('p');
      message.className = 'sim-resume__vide fr-text--sm fr-mb-0';
      message.textContent = formPage.dataset.resumeVide;
      resumeEl.replaceChildren(message);
      resumeEl.hidden = false;
    }

    // Sérialiser les valeurs pour la ré-édition
    const formValues = {};
    formPage.querySelectorAll('[data-fields] input, [data-fields] select, [data-fields] textarea').forEach(field => {
      if (!field.name) return;
      if (field.type === 'radio' || field.type === 'checkbox') {
        if (field.checked) formValues[field.name] = field.value;
      } else {
        formValues[field.name] = field.value;
      }
    });

    wrapper.querySelector('.sim-tuile').hidden = true;
    const panelB = wrapper.querySelector('.sim-tuile-ouvert--b');
    if (panelB) {
      panelB.hidden = false;
      panelB.dataset.formValues = JSON.stringify(formValues);
    }

    const btnModifier = panelB?.querySelector('.sim-tuile__btn--modifier');
    if (btnModifier) {
      const nomTuile = wrapper.querySelector('.sim-tuile .fr-h6')?.textContent.trim() ?? tileName;
      btnModifier.setAttribute('aria-label', `Modifier ${nomTuile}`);
    }

    majExonerationCsgDisabled();
    // Frais réels : on revient au hub Salaires (où vit la tuile), pas à la vue d'ensemble.
    if (tileName === 'fraisReels') {
      naviguerVersFormulaire('salaires');
      btnModifier?.focus();
      return;
    }
    naviguerVersVueEnsemble({ focusEl: btnModifier ?? null });
    return;
  }

  naviguerVersVueEnsemble();
}

// Résumé de la tuile "Locations meublées" en vue d'ensemble : le résumé
// général (catégorie/régime/déficits), puis le détail de chaque logement
// ajouté, séparés par un simple trait, comme sur la maquette Figma.
function construireResumeVueEnsembleLocationsMeublees() {
  const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="locationsMeublees"]');
  const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
  const resumeEl = panelB?.querySelector('.sim-resume');
  if (!panelB || !resumeEl) return;

  resumeEl.innerHTML = panelB.dataset.generalResumeHtml ?? '';

  document.querySelectorAll('.sim-tuile-ouvert[data-tile="locationsMeubleesLogement"]').forEach(clone => {
    const nom = clone.querySelector('[data-lm-logement-nom]')?.textContent.trim() ?? '';
    const resumeLogementHtml = clone.querySelector('.sim-resume')?.innerHTML ?? '';

    const separateur = document.createElement('div');
    separateur.className = 'sim-resume__separateur';
    resumeEl.appendChild(separateur);

    const titre = document.createElement('p');
    titre.className = 'sim-resume__logement-nom';
    titre.textContent = nom;
    resumeEl.appendChild(titre);

    const detail = document.createElement('div');
    detail.innerHTML = resumeLogementHtml; // déjà échappé (valeurs numériques/select)
    resumeEl.append(...detail.childNodes);
  });

  resumeEl.hidden = false;
}

// Résumé de la tuile "Revenus fonciers" en vue d'ensemble : le résumé général
// (régime/déficits), puis le détail de chaque bien ajouté, séparés par un
// simple trait, comme sur la maquette Figma.
function construireResumeVueEnsembleFonciers() {
  const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="fonciers"]');
  const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
  const resumeEl = panelB?.querySelector('.sim-resume');
  if (!panelB || !resumeEl) return;

  resumeEl.innerHTML = panelB.dataset.generalResumeHtml ?? '';

  document.querySelectorAll('.sim-tuile-ouvert[data-tile="fonciersBien"]').forEach(clone => {
    const nom = clone.querySelector('[data-fo-bien-nom]')?.textContent.trim() ?? '';
    const resumeBienHtml = clone.querySelector('.sim-resume')?.innerHTML ?? '';

    const separateur = document.createElement('div');
    separateur.className = 'sim-resume__separateur';
    resumeEl.appendChild(separateur);

    const titre = document.createElement('p');
    titre.className = 'sim-resume__logement-nom';
    titre.textContent = nom;
    resumeEl.appendChild(titre);

    const detail = document.createElement('div');
    detail.innerHTML = resumeBienHtml; // déjà échappé (valeurs numériques/select)
    resumeEl.append(...detail.childNodes);
  });

  resumeEl.hidden = false;
}

// ── Locations (prototype) : résumés par type de location ───────────────────

// Section du résumé "Locations" (maquette Figma "Tuile Revenus Locations") :
// titre ("Revenus fonciers" / "Revenus de locations meublées") souligné, les
// lignes du Général pour ce type, puis le détail de chaque bien de ce type,
// séparés par un simple trait. `biens` est vide pour le résumé partiel du hub.
function construireSectionResumeLocations(titre, lignesHtml, biens) {
  const section = document.createElement('div');
  section.className = 'sim-resume__section-personne';
  section.innerHTML = /* html */`
    <div class="sim-entete-personne-resume">
      <div class="sim-entete-personne-resume__ligne">
        <span class="sim-entete-personne-resume__nom"></span>
      </div>
      <hr class="fr-hr">
    </div>
  `;
  section.querySelector('.sim-entete-personne-resume__nom').textContent = titre;

  if (lignesHtml) {
    const lignes = document.createElement('div');
    lignes.className = 'sim-resume';
    lignes.innerHTML = lignesHtml; // déjà échappé (valeurs numériques/radios)
    section.appendChild(lignes);
  }

  biens.forEach((clone, i) => {
    if (i > 0 || lignesHtml) {
      const separateur = document.createElement('div');
      separateur.className = 'sim-resume__separateur';
      section.appendChild(separateur);
    }

    const bloc = document.createElement('div');
    bloc.className = 'sim-resume';
    const nom = document.createElement('p');
    nom.className = 'sim-resume__logement-nom';
    nom.textContent = clone.querySelector('[data-loc-bien-nom]')?.textContent.trim() ?? '';
    bloc.appendChild(nom);

    // Le type de location est déjà porté par le titre de la section.
    clone.querySelectorAll('.sim-resume > .sim-resume__ligne').forEach(ligne => {
      if (ligne.querySelector('.sim-resume__label')?.textContent.trim() === 'Location') return;
      bloc.appendChild(ligne.cloneNode(true));
    });

    section.appendChild(bloc);
  });

  return section;
}

// Résumé de la tuile "Locations" en vue d'ensemble : une section par type de
// location coché au Général, avec les biens de ce type.
function construireResumeVueEnsembleLocations() {
  const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="locations"]');
  const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
  const resumeEl = panelB?.querySelector('.sim-resume');
  if (!panelB || !resumeEl) return;

  const sections = panelB.dataset.generalSections ? JSON.parse(panelB.dataset.generalSections) : [];
  const biens = [...document.querySelectorAll('.sim-tuile-ouvert[data-tile="locationsBien"]')];
  const typeDe = clone => (clone.dataset.formValues ? JSON.parse(clone.dataset.formValues) : {})['loc-bien-type'];
  const typeParSection = { 'Revenus fonciers': 'nue', 'Revenus de locations meublées': 'meublee' };

  resumeEl.innerHTML = '';
  sections.forEach(({ titre, lignesHtml }) => {
    const biensDuType = biens.filter(clone => typeDe(clone) === typeParSection[titre]);
    resumeEl.appendChild(construireSectionResumeLocations(titre, lignesHtml, biensDuType));
  });

  resumeEl.hidden = false;
}

// Modifier le Général (types cochés, régimes, catégorie) peut rendre
// incomplètes des fiches bien déjà enregistrées : type de location qui n'est
// plus coché, charges déductibles jamais demandées en régime micro, catégorie
// touristique jamais demandée hors LMNP + micro-BIC. On marque ces fiches en
// erreur tant qu'elles n'ont pas été rouvertes et complétées via "Modifier".
function verifierBiensLocationsIncomplets() {
  const fonciers = estLocationsTypeFonciers();
  const meublees = estLocationsTypeMeublees();
  const foReel = estLocationsFonciersRegimeReel();
  const lmReel = estLocationsMeubleesRegimeReelLoc();
  const lmCategorieApplicable = estLocationsMeubleesCategorieLmnpLoc() && !lmReel;

  document.querySelectorAll('.sim-tuile-ouvert[data-tile="locationsBien"]').forEach(clone => {
    const valeurs = clone.dataset.formValues ? JSON.parse(clone.dataset.formValues) : {};
    const type = valeurs['loc-bien-type'];
    let incomplet = false;
    let rubrique = 'vos locations';

    if (type === 'nue') {
      rubrique = 'vos revenus fonciers';
      if (!fonciers) incomplet = true;
      if (foReel && !valeurs['loc-bien-fo-charges']) incomplet = true;
    } else if (type === 'meublee') {
      rubrique = 'vos revenus de locations meublées';
      if (!meublees) incomplet = true;
      if (lmReel && !valeurs['loc-bien-lm-charges']) incomplet = true;
      if (lmCategorieApplicable) {
        const categorie = valeurs['loc-bien-lieu'] === 'france'
          ? valeurs['loc-bien-lm-categorie-france']
          : valeurs['loc-bien-lm-categorie-horsfrance'];
        if (!categorie) incomplet = true;
      }
    }

    clone.classList.toggle('sim-tuile-ouvert--erreur', incomplet);
    const msgEl = clone.querySelector('[data-loc-bien-erreur]');
    if (msgEl) {
      msgEl.hidden = !incomplet;
      msgEl.querySelector('.fr-message').textContent =
        `Suite aux changements des informations relatives à l'ensemble de ${rubrique}, veuillez mettre à jour les informations de ce bien.`;
    }
  });
}

// ── Salaires : sections par personne (Vous / Conjoint / Personnes à charge) ──

// Synchronise la liste des sections du hub Salaires avec l'état actuel du
// foyer : bascule la visibilité de la section Conjoint, et crée/retire les
// sections Personne à charge (identifiées par leur pacId stable, cf.
// tileName === 'personneACharge' dans enregistrerFormulaire) pour refléter
// les fiches PAC actuellement ajoutées, sans jamais perdre les salaires d'une
// personne simplement renommée.
function construireSectionsSalairesParPersonne() {
  const hub = document.querySelector('.sim-sous-formulaire[data-tile="salaires"]');
  const conteneur = hub?.querySelector('[data-salaires-personnes]');
  const template = conteneur?.querySelector('[data-personne-section-template]');
  if (!conteneur || !template) return;

  const sectionConjoint = conteneur.querySelector('[data-personne-section="conjoint"]');
  if (sectionConjoint) sectionConjoint.hidden = !estMariagePacs();

  const pacsActuels = [...document.querySelectorAll('.sim-tuile-ouvert[data-tile="personneACharge"]')];
  const idsPacActuels = new Set(pacsActuels.map(p => p.dataset.pacId).filter(Boolean));

  // Retirer les sections des personnes à charge qui n'existent plus (et leurs
  // salaires avec, cf. décision produit : pas de section orpheline possible).
  conteneur.querySelectorAll('[data-personne-section^="pac-"]').forEach(section => {
    if (!idsPacActuels.has(section.dataset.personneSection)) section.remove();
  });

  // Créer ou mettre à jour une section par personne à charge actuelle.
  pacsActuels.forEach(pac => {
    const id = pac.dataset.pacId;
    if (!id) return;
    const prenom = pac.querySelector('[data-pac-prenom]')?.textContent.trim() || 'Personne à charge';

    let section = conteneur.querySelector(`[data-personne-section="${id}"]`);
    if (!section) {
      section = template.cloneNode(true);
      section.hidden = false;
      section.removeAttribute('data-personne-section-template');
      section.dataset.personneSection = id;
      section.querySelectorAll('.sim-tuile-wrapper[data-tile="salaire"]').forEach(w => { w.dataset.personne = id; });
      template.before(section);
    }
    const nomEl = section.querySelector('[data-personne-nom]');
    if (nomEl) nomEl.textContent = prenom;
  });

  mettreAJourCompteursSalaires();
}

// Recalcule le compteur "N salaire(s)" affiché sous chaque nom de personne.
function mettreAJourCompteursSalaires() {
  document.querySelectorAll('.sim-sous-formulaire[data-tile="salaires"] [data-personne-section]').forEach(section => {
    const compteEl = section.querySelector('[data-personne-compte]');
    if (!compteEl) return;
    const n = document.querySelectorAll(
      `.sim-tuile-ouvert[data-tile="salaire"][data-personne="${section.dataset.personneSection}"]`
    ).length;
    compteEl.textContent = `${n} salaire${n > 1 ? 's' : ''}`;
  });
  majFraisReelsDisabled();
}

// Frais réels : la tuile n'est disponible que si au moins un salaire a été
// ajouté. Si les salaires d'une personne dont les frais avaient été enregistrés
// disparaissent, on réinitialise la tuile plutôt que de garder un résumé périmé.
function majFraisReelsDisabled() {
  const actif = document.querySelectorAll('.sim-tuile-ouvert[data-tile="salaire"]').length > 0;
  document.querySelectorAll('.sim-tuile-wrapper[data-tile="fraisReels"]').forEach(wrapper => {
    const btn = wrapper.querySelector('.sim-tuile');
    const panelB = wrapper.querySelector('.sim-tuile-ouvert--b');
    if (!btn) return;

    if (actif) btn.removeAttribute('aria-disabled');
    else btn.setAttribute('aria-disabled', 'true');

    if (!panelB || panelB.hidden) return;
    const valeurs = panelB.dataset.formValues ? JSON.parse(panelB.dataset.formValues) : {};
    const personnePerdue = Object.keys(valeurs).some(nom => nom.startsWith('frais-') && !document.querySelector(
      `.sim-tuile-ouvert[data-tile="salaire"][data-personne="${nom.slice('frais-'.length)}"]`
    ));
    if (!actif || personnePerdue) {
      btn.hidden = false;
      panelB.hidden = true;
      delete panelB.dataset.formValues;
      const resume = panelB.querySelector('.sim-resume');
      if (resume) { resume.innerHTML = ''; resume.hidden = true; }
      const formPage = document.querySelector('.sim-sous-formulaire[data-tile="fraisReels"]');
      formPage?.querySelectorAll('[data-fields]').forEach(el => {
        el.innerHTML = '';
        delete el.dataset.injected;
      });
    }
  });
}

// Résumé de la tuile "Salaires" en vue d'ensemble : groupé par personne (nom
// en en-tête), puis le détail de chaque salaire de cette personne, séparés
// par un simple trait — sur le même modèle que Fonciers/Locations meublées,
// avec un niveau d'imbrication supplémentaire pour la personne.
// Construit une section "En-tête personne" + ses éléments pour le résumé
// groupé de la vue d'ensemble (Salaires/Pensions) : icône + nom réduits (cf.
// .sim-entete-personne-resume, maquette Figma "En-tête personne - Résumé"),
// suivis d'un bloc titre + détail par élément, séparés d'un simple trait.
function construireSectionResumePersonne(nomPersonne, elements, { nomAttribut }) {
  const section = document.createElement('div');
  section.className = 'sim-resume__section-personne';
  section.innerHTML = /* html */`
    <div class="sim-entete-personne-resume">
      <div class="sim-entete-personne-resume__ligne">
        <span class="sim-entete-personne-resume__icone"><span class="fr-icon-user-line" aria-hidden="true"></span></span>
        <span class="sim-entete-personne-resume__nom"></span>
      </div>
      <hr class="fr-hr">
    </div>
  `;
  section.querySelector('.sim-entete-personne-resume__nom').textContent = nomPersonne;

  elements.forEach((clone, i) => {
    if (i > 0) {
      const separateur = document.createElement('div');
      separateur.className = 'sim-resume__separateur';
      section.appendChild(separateur);
    }

    const bloc = document.createElement('div');
    const titre = document.createElement('p');
    titre.className = 'sim-resume__logement-nom';
    titre.textContent = clone.querySelector(nomAttribut)?.textContent.trim() ?? '';
    bloc.appendChild(titre);

    const detail = document.createElement('div');
    detail.innerHTML = clone.querySelector('.sim-resume')?.innerHTML ?? ''; // déjà échappé
    bloc.append(...detail.childNodes);

    section.appendChild(bloc);
  });

  return section;
}

function construireResumeVueEnsembleSalaires() {
  const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="salaires"]');
  const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
  const resumeEl = panelB?.querySelector('.sim-resume');
  if (!panelB || !resumeEl) return;

  resumeEl.innerHTML = '';

  document.querySelectorAll('.sim-sous-formulaire[data-tile="salaires"] [data-personne-section]').forEach(section => {
    const salaires = [...section.querySelectorAll('.sim-tuile-ouvert[data-tile="salaire"]')];
    if (salaires.length === 0) return;

    const nomPersonne = section.querySelector('.sim-entete-personne__nom')?.textContent.trim() ?? '';
    resumeEl.appendChild(
      construireSectionResumePersonne(nomPersonne, salaires, { nomAttribut: '[data-sa-nom]' })
    );
  });

  const sectionFraisReels = construireSectionResumeFraisReels();
  if (sectionFraisReels) resumeEl.appendChild(sectionFraisReels);

  resumeEl.hidden = false;
}

// Section "Frais réels" du résumé de la tuile "Salaires" : même en-tête que
// les sections par personne, sans icône, puis une ligne "personne / montant"
// reprise du résumé de la tuile Frais réels du hub (déjà échappé).
function construireSectionResumeFraisReels() {
  const panelB = document.querySelector(
    '.sim-sous-formulaire[data-tile="salaires"] .sim-tuile-wrapper[data-tile="fraisReels"] .sim-tuile-ouvert--b'
  );
  const lignes = panelB?.querySelector('.sim-resume');
  if (!panelB || panelB.hidden || !lignes || !lignes.innerHTML.trim()) return null;

  const section = document.createElement('div');
  section.className = 'sim-resume__section-personne';
  section.innerHTML = /* html */`
    <div class="sim-entete-personne-resume">
      <div class="sim-entete-personne-resume__ligne">
        <span class="sim-entete-personne-resume__nom">Frais réels</span>
      </div>
      <hr class="fr-hr">
    </div>
    <div></div>
  `;
  section.lastElementChild.innerHTML = lignes.innerHTML;
  return section;
}

// ── Pensions : sections par personne (Vous / Conjoint / Personnes à charge) ──
// Même logique que les fonctions "Salaires" ci-dessus (cf. leurs commentaires).

function construireSectionsPensionsParPersonne() {
  const hub = document.querySelector('.sim-sous-formulaire[data-tile="pensions"]');
  const conteneur = hub?.querySelector('[data-pensions-personnes]');
  const template = conteneur?.querySelector('[data-personne-section-template]');
  if (!conteneur || !template) return;

  const sectionConjoint = conteneur.querySelector('[data-personne-section="conjoint"]');
  if (sectionConjoint) sectionConjoint.hidden = !estMariagePacs();

  const pacsActuels = [...document.querySelectorAll('.sim-tuile-ouvert[data-tile="personneACharge"]')];
  const idsPacActuels = new Set(pacsActuels.map(p => p.dataset.pacId).filter(Boolean));

  conteneur.querySelectorAll('[data-personne-section^="pac-"]').forEach(section => {
    if (!idsPacActuels.has(section.dataset.personneSection)) section.remove();
  });

  pacsActuels.forEach(pac => {
    const id = pac.dataset.pacId;
    if (!id) return;
    const prenom = pac.querySelector('[data-pac-prenom]')?.textContent.trim() || 'Personne à charge';

    let section = conteneur.querySelector(`[data-personne-section="${id}"]`);
    if (!section) {
      section = template.cloneNode(true);
      section.hidden = false;
      section.removeAttribute('data-personne-section-template');
      section.dataset.personneSection = id;
      section.querySelectorAll('.sim-tuile-wrapper[data-tile="pension"]').forEach(w => { w.dataset.personne = id; });
      template.before(section);
    }
    const nomEl = section.querySelector('[data-personne-nom]');
    if (nomEl) nomEl.textContent = prenom;
  });

  mettreAJourCompteursPensions();
}

function mettreAJourCompteursPensions() {
  document.querySelectorAll('.sim-sous-formulaire[data-tile="pensions"] [data-personne-section]').forEach(section => {
    const compteEl = section.querySelector('[data-personne-compte]');
    if (!compteEl) return;
    const n = document.querySelectorAll(
      `.sim-tuile-ouvert[data-tile="pension"][data-personne="${section.dataset.personneSection}"]`
    ).length;
    compteEl.textContent = n === 1 ? '1 pension ou rente' : `${n} pensions ou rentes`;
  });
}

function construireResumeVueEnsemblePensions() {
  const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="pensions"]');
  const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
  const resumeEl = panelB?.querySelector('.sim-resume');
  if (!panelB || !resumeEl) return;

  resumeEl.innerHTML = '';

  document.querySelectorAll('.sim-sous-formulaire[data-tile="pensions"] [data-personne-section]').forEach(section => {
    const pensions = [...section.querySelectorAll('.sim-tuile-ouvert[data-tile="pension"]')];
    if (pensions.length === 0) return;

    const nomPersonne = section.querySelector('.sim-entete-personne__nom')?.textContent.trim() ?? '';
    resumeEl.appendChild(
      construireSectionResumePersonne(nomPersonne, pensions, { nomAttribut: '[data-pe-nom]' })
    );
  });

  resumeEl.hidden = false;
}

// ── BNC : sections par personne (Vous / Conjoint / Personnes à charge) ──────
// Même logique que les fonctions "Salaires"/"Pensions" ci-dessus.

function construireSectionsBncParPersonne() {
  const hub = document.querySelector('.sim-sous-formulaire[data-tile="bncHub"]');
  const conteneur = hub?.querySelector('[data-bnc-personnes]');
  const template = conteneur?.querySelector('[data-personne-section-template]');
  if (!conteneur || !template) return;

  const sectionConjoint = conteneur.querySelector('[data-personne-section="conjoint"]');
  if (sectionConjoint) sectionConjoint.hidden = !estMariagePacs();

  const pacsActuels = [...document.querySelectorAll('.sim-tuile-ouvert[data-tile="personneACharge"]')];
  const idsPacActuels = new Set(pacsActuels.map(p => p.dataset.pacId).filter(Boolean));

  conteneur.querySelectorAll('[data-personne-section^="pac-"]').forEach(section => {
    if (!idsPacActuels.has(section.dataset.personneSection)) section.remove();
  });

  pacsActuels.forEach(pac => {
    const id = pac.dataset.pacId;
    if (!id) return;
    const prenom = pac.querySelector('[data-pac-prenom]')?.textContent.trim() || 'Personne à charge';

    let section = conteneur.querySelector(`[data-personne-section="${id}"]`);
    if (!section) {
      section = template.cloneNode(true);
      section.hidden = false;
      section.removeAttribute('data-personne-section-template');
      section.dataset.personneSection = id;
      section.querySelectorAll('.sim-tuile-wrapper[data-tile="bncActivite"]').forEach(w => { w.dataset.personne = id; });
      template.before(section);
    }
    const nomEl = section.querySelector('[data-personne-nom]');
    if (nomEl) nomEl.textContent = prenom;
  });

  mettreAJourCompteursBnc();
}

function mettreAJourCompteursBnc() {
  document.querySelectorAll('.sim-sous-formulaire[data-tile="bncHub"] [data-personne-section]').forEach(section => {
    const compteEl = section.querySelector('[data-personne-compte]');
    if (!compteEl) return;
    const n = document.querySelectorAll(
      `.sim-tuile-ouvert[data-tile="bncActivite"][data-personne="${section.dataset.personneSection}"]`
    ).length;
    compteEl.textContent = n === 1 ? '1 activité' : `${n} activités`;
  });
}

// Résumé de la tuile "BNC" en vue d'ensemble : le résumé général (catégorie,
// régime, déficits), puis les activités groupées par personne.
function construireResumeVueEnsembleBnc() {
  const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="bnc"]');
  const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
  const resumeEl = panelB?.querySelector('.sim-resume');
  if (!panelB || !resumeEl) return;

  resumeEl.innerHTML = '';

  if (panelB.dataset.generalResumeHtml) {
    const general = document.createElement('div');
    general.className = 'sim-resume__section-personne';
    const lignes = document.createElement('div');
    lignes.innerHTML = panelB.dataset.generalResumeHtml; // déjà échappé
    general.appendChild(lignes);
    resumeEl.appendChild(general);
  }

  document.querySelectorAll('.sim-sous-formulaire[data-tile="bncHub"] [data-personne-section]').forEach(section => {
    const activites = [...section.querySelectorAll('.sim-tuile-ouvert[data-tile="bncActivite"]')];
    if (activites.length === 0) return;

    const nomPersonne = section.querySelector('.sim-entete-personne__nom')?.textContent.trim() ?? '';
    resumeEl.appendChild(
      construireSectionResumePersonne(nomPersonne, activites, { nomAttribut: '[data-bnc-nom]' })
    );
  });

  resumeEl.hidden = false;
}

// ── BIC : sections par personne (Vous / Conjoint / Personnes à charge) ──────
// Même logique que les fonctions "Salaires"/"Pensions" ci-dessus.

function construireSectionsBicParPersonne() {
  const hub = document.querySelector('.sim-sous-formulaire[data-tile="bicHub"]');
  const conteneur = hub?.querySelector('[data-bic-personnes]');
  const template = conteneur?.querySelector('[data-personne-section-template]');
  if (!conteneur || !template) return;

  const sectionConjoint = conteneur.querySelector('[data-personne-section="conjoint"]');
  if (sectionConjoint) sectionConjoint.hidden = !estMariagePacs();

  const pacsActuels = [...document.querySelectorAll('.sim-tuile-ouvert[data-tile="personneACharge"]')];
  const idsPacActuels = new Set(pacsActuels.map(p => p.dataset.pacId).filter(Boolean));

  conteneur.querySelectorAll('[data-personne-section^="pac-"]').forEach(section => {
    if (!idsPacActuels.has(section.dataset.personneSection)) section.remove();
  });

  pacsActuels.forEach(pac => {
    const id = pac.dataset.pacId;
    if (!id) return;
    const prenom = pac.querySelector('[data-pac-prenom]')?.textContent.trim() || 'Personne à charge';

    let section = conteneur.querySelector(`[data-personne-section="${id}"]`);
    if (!section) {
      section = template.cloneNode(true);
      section.hidden = false;
      section.removeAttribute('data-personne-section-template');
      section.dataset.personneSection = id;
      section.querySelectorAll('.sim-tuile-wrapper[data-tile="bicActivite"]').forEach(w => { w.dataset.personne = id; });
      template.before(section);
    }
    const nomEl = section.querySelector('[data-personne-nom]');
    if (nomEl) nomEl.textContent = prenom;
  });

  mettreAJourCompteursBic();
}

function mettreAJourCompteursBic() {
  document.querySelectorAll('.sim-sous-formulaire[data-tile="bicHub"] [data-personne-section]').forEach(section => {
    const compteEl = section.querySelector('[data-personne-compte]');
    if (!compteEl) return;
    const n = document.querySelectorAll(
      `.sim-tuile-ouvert[data-tile="bicActivite"][data-personne="${section.dataset.personneSection}"]`
    ).length;
    compteEl.textContent = n === 1 ? '1 activité' : `${n} activités`;
  });
}

// Résumé de la tuile "BIC" en vue d'ensemble : le résumé général (catégorie,
// régime, déficits), puis les activités groupées par personne.
function construireResumeVueEnsembleBic() {
  const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="bic"]');
  const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
  const resumeEl = panelB?.querySelector('.sim-resume');
  if (!panelB || !resumeEl) return;

  resumeEl.innerHTML = '';

  if (panelB.dataset.generalResumeHtml) {
    const general = document.createElement('div');
    general.className = 'sim-resume__section-personne';
    const lignes = document.createElement('div');
    lignes.innerHTML = panelB.dataset.generalResumeHtml; // déjà échappé
    general.appendChild(lignes);
    resumeEl.appendChild(general);
  }

  document.querySelectorAll('.sim-sous-formulaire[data-tile="bicHub"] [data-personne-section]').forEach(section => {
    const activites = [...section.querySelectorAll('.sim-tuile-ouvert[data-tile="bicActivite"]')];
    if (activites.length === 0) return;

    const nomPersonne = section.querySelector('.sim-entete-personne__nom')?.textContent.trim() ?? '';
    resumeEl.appendChild(
      construireSectionResumePersonne(nomPersonne, activites, { nomAttribut: '[data-bic-nom]' })
    );
  });

  resumeEl.hidden = false;
}

// ── Revenus agricoles : sections par personne (Vous / Conjoint / Personnes à charge) ──────
// Même logique que les fonctions "Salaires"/"Pensions" ci-dessus.

function construireSectionsAgricolesParPersonne() {
  const hub = document.querySelector('.sim-sous-formulaire[data-tile="agricolesHub"]');
  const conteneur = hub?.querySelector('[data-agri-personnes]');
  const template = conteneur?.querySelector('[data-personne-section-template]');
  if (!conteneur || !template) return;

  const sectionConjoint = conteneur.querySelector('[data-personne-section="conjoint"]');
  if (sectionConjoint) sectionConjoint.hidden = !estMariagePacs();

  const pacsActuels = [...document.querySelectorAll('.sim-tuile-ouvert[data-tile="personneACharge"]')];
  const idsPacActuels = new Set(pacsActuels.map(p => p.dataset.pacId).filter(Boolean));

  conteneur.querySelectorAll('[data-personne-section^="pac-"]').forEach(section => {
    if (!idsPacActuels.has(section.dataset.personneSection)) section.remove();
  });

  pacsActuels.forEach(pac => {
    const id = pac.dataset.pacId;
    if (!id) return;
    const prenom = pac.querySelector('[data-pac-prenom]')?.textContent.trim() || 'Personne à charge';

    let section = conteneur.querySelector(`[data-personne-section="${id}"]`);
    if (!section) {
      section = template.cloneNode(true);
      section.hidden = false;
      section.removeAttribute('data-personne-section-template');
      section.dataset.personneSection = id;
      section.querySelectorAll('.sim-tuile-wrapper[data-tile="agricolesActivite"]').forEach(w => { w.dataset.personne = id; });
      template.before(section);
    }
    const nomEl = section.querySelector('[data-personne-nom]');
    if (nomEl) nomEl.textContent = prenom;
  });

  mettreAJourCompteursAgricoles();
}

function mettreAJourCompteursAgricoles() {
  document.querySelectorAll('.sim-sous-formulaire[data-tile="agricolesHub"] [data-personne-section]').forEach(section => {
    const compteEl = section.querySelector('[data-personne-compte]');
    if (!compteEl) return;
    const n = document.querySelectorAll(
      `.sim-tuile-ouvert[data-tile="agricolesActivite"][data-personne="${section.dataset.personneSection}"]`
    ).length;
    compteEl.textContent = n === 1 ? '1 activité' : `${n} activités`;
  });
}

// Résumé de la tuile "Bénéfices agricoles" en vue d'ensemble : le résumé général (catégorie,
// régime, déficits), puis les activités groupées par personne.
function construireResumeVueEnsembleAgricoles() {
  const wrapperVue = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="agricoles"]');
  const panelB = wrapperVue?.querySelector('.sim-tuile-ouvert--b');
  const resumeEl = panelB?.querySelector('.sim-resume');
  if (!panelB || !resumeEl) return;

  resumeEl.innerHTML = '';

  if (panelB.dataset.generalResumeHtml) {
    const general = document.createElement('div');
    general.className = 'sim-resume__section-personne';
    const lignes = document.createElement('div');
    lignes.innerHTML = panelB.dataset.generalResumeHtml; // déjà échappé
    general.appendChild(lignes);
    resumeEl.appendChild(general);
  }

  document.querySelectorAll('.sim-sous-formulaire[data-tile="agricolesHub"] [data-personne-section]').forEach(section => {
    const activites = [...section.querySelectorAll('.sim-tuile-ouvert[data-tile="agricolesActivite"]')];
    if (activites.length === 0) return;

    const nomPersonne = section.querySelector('.sim-entete-personne__nom')?.textContent.trim() ?? '';
    resumeEl.appendChild(
      construireSectionResumePersonne(nomPersonne, activites, { nomAttribut: '[data-agri-nom]' })
    );
  });

  resumeEl.hidden = false;
}

// Valeurs saisies d'un formulaire, pour la ré-édition (radios/cases : seulement
// celles cochées).
function serialiserChamps(formPage) {
  const valeurs = {};
  formPage.querySelectorAll('[data-fields] input, [data-fields] select, [data-fields] textarea').forEach(field => {
    if (!field.name) return;
    if (field.type === 'radio' || field.type === 'checkbox') {
      if (field.checked) valeurs[field.name] = field.value;
    } else {
      valeurs[field.name] = field.value;
    }
  });
  return valeurs;
}

function lignesVersResumeHtml(lignes) {
  return lignes.map(({ label, valeur }) =>
    `<div class="sim-resume__ligne">
      <span class="sim-resume__label">${label}</span>
      <strong class="sim-resume__valeur">${valeur}</strong>
    </div>`
  ).join('');
}

function supprimerTuile(wrapper) {
  if (!wrapper) return;
  const btn = wrapper.querySelector('.sim-tuile');
  if (btn) btn.hidden = false;
  wrapper.querySelectorAll('.sim-tuile-ouvert').forEach(p => { p.hidden = true; });
  // Vider le résumé et les valeurs sauvegardées
  const panelB = wrapper.querySelector('.sim-tuile-ouvert--b');
  if (panelB) {
    delete panelB.dataset.formValues;
    delete panelB.dataset.generalResumeHtml;
    delete panelB.dataset.generalSections;
  }
  const resume = wrapper.querySelector('.sim-resume');
  if (resume) { resume.innerHTML = ''; resume.hidden = true; }
  // Réinitialiser les champs injectés pour forcer une ré-injection propre
  wrapper.querySelectorAll('[data-fields]').forEach(el => {
    el.innerHTML = '';
    delete el.dataset.injected;
  });

  // Locations meublées / Fonciers : vider aussi le hub (résumé partiel + liste
  // des logements/biens), qui vit dans un sous-formulaire séparé et n'est pas
  // nettoyé par ce qui précède.
  if (wrapper.dataset.tile === 'locationsMeublees') {
    document.querySelectorAll('.sim-tuile-ouvert[data-tile="locationsMeubleesLogement"]').forEach(el => el.remove());
    const hubResume = document.querySelector('.sim-sous-formulaire[data-tile="locationsMeubleesHub"] .sim-resume');
    if (hubResume) { hubResume.innerHTML = ''; hubResume.hidden = true; }
    document.getElementById('erreur-locations-meublees-hub')?.setAttribute('hidden', '');
  }
  if (wrapper.dataset.tile === 'locations') {
    document.querySelectorAll('.sim-tuile-ouvert[data-tile="locationsBien"]').forEach(el => el.remove());
    const hubResume = document.querySelector('.sim-sous-formulaire[data-tile="locationsHub"] .sim-resume');
    if (hubResume) { hubResume.innerHTML = ''; hubResume.hidden = true; }
    document.getElementById('erreur-locations-hub')?.setAttribute('hidden', '');
    // Le Général reste injecté (et coché) dans son sous-formulaire : on le
    // vide pour repartir d'un formulaire vierge.
    const generalFields = document.querySelector('.sim-sous-formulaire[data-tile="locations"] [data-fields]');
    if (generalFields) { generalFields.innerHTML = ''; delete generalFields.dataset.injected; }
  }
  if (wrapper.dataset.tile === 'fonciers') {
    document.querySelectorAll('.sim-tuile-ouvert[data-tile="fonciersBien"]').forEach(el => el.remove());
    const hubResume = document.querySelector('.sim-sous-formulaire[data-tile="fonciersHub"] .sim-resume');
    if (hubResume) { hubResume.innerHTML = ''; hubResume.hidden = true; }
    document.getElementById('erreur-fonciers-hub')?.setAttribute('hidden', '');
  }
  // Salaires : le hub vit directement sous data-tile="salaires" (pas d'écran
  // séparé), mais ses fiches "salaire" clonées, réparties dans plusieurs
  // wrappers par personne, ne sont pas nettoyées par ce qui précède.
  if (wrapper.dataset.tile === 'salaires') {
    document.querySelectorAll('.sim-tuile-ouvert[data-tile="salaire"]').forEach(el => el.remove());
    document.getElementById('erreur-salaires-hub')?.setAttribute('hidden', '');
    mettreAJourCompteursSalaires();
  }
  // BNC : le hub (activités par personne) vit dans un sous-formulaire séparé.
  if (wrapper.dataset.tile === 'bnc') {
    document.querySelectorAll('.sim-tuile-ouvert[data-tile="bncActivite"]').forEach(el => el.remove());
    const hubResume = document.querySelector('.sim-sous-formulaire[data-tile="bncHub"] .sim-resume');
    if (hubResume) { hubResume.innerHTML = ''; hubResume.hidden = true; }
    document.getElementById('erreur-bnc-hub')?.setAttribute('hidden', '');
    mettreAJourCompteursBnc();
  }
  // BIC : le hub (activités par personne) vit dans un sous-formulaire séparé.
  if (wrapper.dataset.tile === 'bic') {
    document.querySelectorAll('.sim-tuile-ouvert[data-tile="bicActivite"]').forEach(el => el.remove());
    const hubResume = document.querySelector('.sim-sous-formulaire[data-tile="bicHub"] .sim-resume');
    if (hubResume) { hubResume.innerHTML = ''; hubResume.hidden = true; }
    document.getElementById('erreur-bic-hub')?.setAttribute('hidden', '');
    mettreAJourCompteursBic();
  }
  // Revenus agricoles : le hub (activités par personne) vit dans un sous-formulaire séparé.
  if (wrapper.dataset.tile === 'agricoles') {
    document.querySelectorAll('.sim-tuile-ouvert[data-tile="agricolesActivite"]').forEach(el => el.remove());
    const hubResume = document.querySelector('.sim-sous-formulaire[data-tile="agricolesHub"] .sim-resume');
    if (hubResume) { hubResume.innerHTML = ''; hubResume.hidden = true; }
    document.getElementById('erreur-agricoles-hub')?.setAttribute('hidden', '');
    mettreAJourCompteursAgricoles();
  }
  // Pensions : même remarque que Salaires ci-dessus.
  if (wrapper.dataset.tile === 'pensions') {
    document.querySelectorAll('.sim-tuile-ouvert[data-tile="pension"]').forEach(el => el.remove());
    document.getElementById('erreur-pensions-hub')?.setAttribute('hidden', '');
    mettreAJourCompteursPensions();
  }

  if (btn) btn.focus();
}

// ── Nombre de parts ──────────────────────────────────────────────────────────

function mettreAJourNombreParts() {
  const badge = document.getElementById('nombre-parts-badge');
  if (!badge) return;

  let parts = 1;

  // +1 par personne à charge (fiches clonées visibles, hors template caché dans le wrapper)
  parts += document.querySelectorAll(
    '.sim-tuile-ouvert[data-tile="personneACharge"]:not([hidden])'
  ).length;

  // +0.5 si au moins une demi-part spécifique est cochée
  if (document.querySelector('input[name="demi-parts"]:checked:not([value="aucune"])')) {
    parts += 0.5;
  }

  const strong = badge.querySelector('strong');
  if (strong) {
    strong.textContent = Number.isInteger(parts) ? String(parts) : parts.toLocaleString('fr-FR');
  }
}

// ── Exonération CSG-CRDS : activation conditionnelle ────────────────────────

function majExonerationCsgDisabled() {
  const actif = hasFonciersOuverts() || hasLocationsMeubleesOuverts() || hasLocationsOuverts();
  document.querySelectorAll('.sim-tuile-wrapper[data-tile="exonerationCsg"] .sim-tuile').forEach(btn => {
    if (actif) {
      btn.removeAttribute('aria-disabled');
    } else {
      btn.setAttribute('aria-disabled', 'true');
    }
  });
}

// ── Locations meublées : logements devenus incomplets ───────────────────────

// Modifier le régime ou la catégorie dans le Général peut rendre incomplètes
// des fiches logement déjà enregistrées (ex : charges déductibles jamais
// demandées si le régime était micro-BIC, catégorie touristique jamais
// demandée si on n'était pas en LMNP + micro-BIC). On marque ces fiches en
// erreur tant qu'elles n'ont pas été rouvertes et complétées via "Modifier".
function verifierLogementsIncomplets() {
  const regimeReel = estLocationsMeubleesRegimeReel();
  const categorieApplicable = estLocationsMeubleesCategorieLmnp() && !regimeReel;

  document.querySelectorAll('.sim-tuile-ouvert[data-tile="locationsMeubleesLogement"]').forEach(clone => {
    const valeurs = clone.dataset.formValues ? JSON.parse(clone.dataset.formValues) : {};
    let incomplet = false;

    if (regimeReel && !valeurs['lm-logement-charges']) incomplet = true;
    if (categorieApplicable) {
      const categorie = valeurs['lm-logement-lieu'] === 'france'
        ? valeurs['lm-logement-categorie-france']
        : valeurs['lm-logement-categorie-horsfrance'];
      if (!categorie) incomplet = true;
    }

    clone.classList.toggle('sim-tuile-ouvert--erreur', incomplet);
    const msgEl = clone.querySelector('[data-lm-logement-erreur]');
    if (msgEl) msgEl.hidden = !incomplet;
  });
}

// ── Fonciers : biens devenus incomplets ─────────────────────────────────────

// Modifier le régime dans le Général peut rendre incomplètes des fiches bien
// déjà enregistrées (charges déductibles jamais demandées si le régime était
// micro-foncier). On marque ces fiches en erreur tant qu'elles n'ont pas été
// rouvertes et complétées via "Modifier".
function verifierBiensFonciersIncomplets() {
  const regimeReel = estFonciersRegimeReel();

  document.querySelectorAll('.sim-tuile-ouvert[data-tile="fonciersBien"]').forEach(clone => {
    const valeurs = clone.dataset.formValues ? JSON.parse(clone.dataset.formValues) : {};
    const incomplet = regimeReel && !valeurs['fo-bien-charges'];

    clone.classList.toggle('sim-tuile-ouvert--erreur', incomplet);
    const msgEl = clone.querySelector('[data-fo-bien-erreur]');
    if (msgEl) msgEl.hidden = !incomplet;
  });
}

// ── BNC / BIC / revenus agricoles : activités devenues incomplètes ──────────

// Modifier le régime dans le Général peut rendre incomplètes des fiches activité
// déjà enregistrées (ex : charges déductibles jamais demandées si l'on était
// en micro, recettes des trois dernières années jamais demandées si l'on était
// au réel). On marque ces fiches en erreur tant qu'elles n'ont pas été rouvertes
// et complétées via "Modifier".
function verifierActivitesBncIncompletes() {
  const controlee = estBncDeclarationControlee();

  document.querySelectorAll('.sim-tuile-ouvert[data-tile="bncActivite"]').forEach(clone => {
    const valeurs = clone.dataset.formValues ? JSON.parse(clone.dataset.formValues) : {};
    const incomplet = controlee && !valeurs['bnc-act-charges'];

    clone.classList.toggle('sim-tuile-ouvert--erreur', incomplet);
    const msgEl = clone.querySelector('[data-bnc-erreur]');
    if (msgEl) msgEl.hidden = !incomplet;
  });
}

function verifierActivitesBicIncompletes() {
  const reel = estBicRegimeReel();

  document.querySelectorAll('.sim-tuile-ouvert[data-tile="bicActivite"]').forEach(clone => {
    const valeurs = clone.dataset.formValues ? JSON.parse(clone.dataset.formValues) : {};
    const incomplet = reel && !valeurs['bic-act-charges'];

    clone.classList.toggle('sim-tuile-ouvert--erreur', incomplet);
    const msgEl = clone.querySelector('[data-bic-erreur]');
    if (msgEl) msgEl.hidden = !incomplet;
  });
}

function verifierActivitesAgricolesIncompletes() {
  const reel = estAgricolesRegimeReel();
  const champsReel = ['agri-act-recettes', 'agri-act-charges'];
  const champsMicro = ['agri-act-recettes-2025', 'agri-act-recettes-2024', 'agri-act-recettes-2023'];

  document.querySelectorAll('.sim-tuile-ouvert[data-tile="agricolesActivite"]').forEach(clone => {
    const valeurs = clone.dataset.formValues ? JSON.parse(clone.dataset.formValues) : {};
    const incomplet = (reel ? champsReel : champsMicro).some(champ => !valeurs[champ]);

    clone.classList.toggle('sim-tuile-ouvert--erreur', incomplet);
    const msgEl = clone.querySelector('[data-agri-erreur]');
    if (msgEl) msgEl.hidden = !incomplet;
  });
}

// ── Validation du bouton Calculer ────────────────────────────────────────────

function validerSituationPersonnelle() {
  const wrapper = document.querySelector('.sim-tuile-wrapper[data-tile="situationPersonnelle"]');
  if (!wrapper) return null;

  const tuile = wrapper.querySelector('.sim-tuile');
  const estComplete = tuile?.hidden === true;

  if (!estComplete) {
    wrapper.classList.add('sim-tuile-wrapper--erreur');
    let errEl = wrapper.querySelector('.sim-tuile__msg-erreur');
    if (!errEl) {
      errEl = document.createElement('div');
      errEl.className = 'fr-messages-group sim-tuile__msg-erreur';
      errEl.innerHTML = '<p class="fr-message fr-message--error">Veuillez compléter cette rubrique.</p>';
      tuile?.after(errEl);
    }
    errEl.hidden = false;
    return wrapper;
  }

  wrapper.classList.remove('sim-tuile-wrapper--erreur');
  wrapper.querySelector('.sim-tuile__msg-erreur')?.remove();
  return null;
}

function validerPersonnesACharge() {
  const parentSeulCoche = !!document.querySelector('input[name="dp-parent-seul"]:checked');
  if (!parentSeulCoche) return null;

  const hasAnyPac = document.querySelectorAll('.sim-tuile-ouvert[data-tile="personneACharge"]').length > 0;
  if (hasAnyPac) return null;

  const wrapper = document.querySelector('.sim-tuile-wrapper[data-tile="personneACharge"]');
  if (!wrapper) return null;

  wrapper.classList.add('sim-tuile-wrapper--erreur');
  let errEl = wrapper.querySelector('.sim-tuile__msg-erreur');
  if (!errEl) {
    errEl = document.createElement('div');
    errEl.className = 'fr-messages-group sim-tuile__msg-erreur';
    errEl.innerHTML = '<p class="fr-message fr-message--error">Veuillez ajouter au moins une personne à charge, car vous avez déclaré dans votre situation personnelle que vous vivez seul(e) avec vos enfants, ou avec des personnes invalides recueillies sous votre toit.</p>';
    wrapper.querySelector('.sim-tuile')?.after(errEl);
  }
  errEl.hidden = false;
  return wrapper;
}

function validerRevenus() {
  const section = document.querySelector('section[aria-labelledby="titre-revenus"]');
  if (!section) return null;

  const hasRevenu = !!section.querySelector('.sim-tuile-wrapper .sim-tuile[hidden]');
  const tuilesList = section.querySelector('.sim-tuiles-list');
  const erreurId = 'erreur-revenus';
  let erreurEl = document.getElementById(erreurId);

  if (!hasRevenu) {
    if (!erreurEl) {
      erreurEl = document.createElement('div');
      erreurEl.id = erreurId;
      erreurEl.className = 'fr-alert fr-alert--error fr-alert--sm';
      erreurEl.innerHTML = '<p>Veuillez ajouter au moins une source de revenus pour calculer votre imposition.</p>';
      tuilesList?.before(erreurEl);
    }
    erreurEl.hidden = false;
    return erreurEl;
  }

  if (erreurEl) erreurEl.hidden = true;
  return null;
}
