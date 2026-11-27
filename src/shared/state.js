/**
 * Accesseurs centralisés pour l'état global du formulaire.
 * Les modules de formulaire importent d'ici plutôt que d'interroger le DOM directement,
 * ce qui isole les dépendances inter-formulaires en un seul endroit.
 */

export const getSituationFamiliale = () =>
  document.querySelector('input[name="situation-familiale"]:checked')?.value ?? null;

export const estMariagePacs = () => getSituationFamiliale() === 'mariage-pacs';

export const estCelibatOuDivorce = () => getSituationFamiliale() === 'celibat-divorce';

// Au moins un bien foncier a été ajouté (indépendamment de la validation finale
// du hub) : c'est ce qui détermine s'il y a des revenus fonciers à ventiler
// pour la CSG-CRDS.
export const hasFonciersOuverts = () =>
  document.querySelectorAll('.sim-tuile-ouvert[data-tile="fonciersBien"]').length > 0;

// Scopé à #vue-ensemble : le résumé partiel du hub réutilise le même
// data-tile="fonciers" pour son propre bouton Modifier.
function valeursGeneralFonciers() {
  const panelB = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="fonciers"] .sim-tuile-ouvert--b');
  if (!panelB?.dataset.formValues) return {};
  return JSON.parse(panelB.dataset.formValues);
}

export const estFonciersRegimeReel = () =>
  valeursGeneralFonciers()['fo-regime'] === 'oui';

// Au moins un logement en location meublée a été ajouté (indépendamment de la
// validation finale du hub) : c'est ce qui détermine s'il y a des revenus
// de locations meublées à ventiler pour la CSG-CRDS.
export const hasLocationsMeubleesOuverts = () =>
  document.querySelectorAll('.sim-tuile-ouvert[data-tile="locationsMeubleesLogement"]').length > 0;

// Scopé à #vue-ensemble : le résumé partiel du hub réutilise le même
// data-tile="locationsMeublees" pour son propre bouton Modifier.
function valeursGeneralLocationsMeublees() {
  const panelB = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="locationsMeublees"] .sim-tuile-ouvert--b');
  if (!panelB?.dataset.formValues) return {};
  return JSON.parse(panelB.dataset.formValues);
}

export const estLocationsMeubleesRegimeReel = () =>
  valeursGeneralLocationsMeublees()['lm-regime'] === 'oui';

export const estLocationsMeubleesCategorieLmnp = () =>
  valeursGeneralLocationsMeublees()['lm-categorie'] === 'lmnp';

// ── Parcours "Locations" (prototype : fonciers + locations meublées) ────────

// Au moins un bien a été ajouté dans le hub Locations : il y a alors des
// revenus de location à ventiler pour la CSG-CRDS.
export const hasLocationsOuverts = () =>
  document.querySelectorAll('.sim-tuile-ouvert[data-tile="locationsBien"]').length > 0;

// Scopé à #vue-ensemble : le résumé partiel du hub réutilise le même
// data-tile="locations" pour son propre bouton Modifier.
function valeursGeneralLocations() {
  const panelB = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="locations"] .sim-tuile-ouvert--b');
  if (!panelB?.dataset.formValues) return {};
  return JSON.parse(panelB.dataset.formValues);
}

export const estLocationsTypeFonciers = () =>
  valeursGeneralLocations()['loc-type-fonciers'] === 'oui';

export const estLocationsTypeMeublees = () =>
  valeursGeneralLocations()['loc-type-meublees'] === 'oui';

export const estLocationsFonciersRegimeReel = () =>
  estLocationsTypeFonciers() && valeursGeneralLocations()['loc-fo-regime'] === 'oui';

export const estLocationsMeubleesRegimeReelLoc = () =>
  estLocationsTypeMeublees() && valeursGeneralLocations()['loc-lm-regime'] === 'oui';

export const estLocationsMeubleesCategorieLmnpLoc = () =>
  estLocationsTypeMeublees() && valeursGeneralLocations()['loc-lm-categorie'] === 'lmnp';

// Scopé à #vue-ensemble : le résumé partiel du hub BNC réutilise le même
// data-tile="bnc" pour son propre bouton Modifier.
function valeursGeneralBnc() {
  const panelB = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="bnc"] .sim-tuile-ouvert--b');
  if (!panelB?.dataset.formValues) return {};
  return JSON.parse(panelB.dataset.formValues);
}

// "Êtes-vous à la déclaration contrôlée ?" = Oui : les activités demandent alors
// le montant des charges déductibles.
export const estBncDeclarationControlee = () =>
  valeursGeneralBnc()['bnc-regime'] === 'oui';

// Scopé à #vue-ensemble : le résumé partiel du hub BIC réutilise le même
// data-tile="bic" pour son propre bouton Modifier.
function valeursGeneralBic() {
  const panelB = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="bic"] .sim-tuile-ouvert--b');
  if (!panelB?.dataset.formValues) return {};
  return JSON.parse(panelB.dataset.formValues);
}

// "Êtes-vous au régime réel ?" = Oui : les activités demandent alors le montant
// des charges déductibles.
export const estBicRegimeReel = () =>
  valeursGeneralBic()['bic-regime'] === 'oui';

// Scopé à #vue-ensemble : le résumé partiel du hub des revenus agricoles
// réutilise le même data-tile="agricoles" pour son propre bouton Modifier.
function valeursGeneralAgricoles() {
  const panelB = document.querySelector('#vue-ensemble .sim-tuile-wrapper[data-tile="agricoles"] .sim-tuile-ouvert--b');
  if (!panelB?.dataset.formValues) return {};
  return JSON.parse(panelB.dataset.formValues);
}

// "Êtes-vous au régime réel ?" = Oui : les activités demandent alors recettes et
// charges déductibles ; sinon (micro-BA), les recettes des trois dernières années.
export const estAgricolesRegimeReel = () =>
  valeursGeneralAgricoles()['agri-regime'] === 'oui';
