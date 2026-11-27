// ── Parcours "Locations" (prototype) ─────────────────────────────────────────
// Réunit sous une seule tuile les revenus fonciers (location nue) et les
// locations meublées. Les champs reprennent ceux des parcours Fonciers et
// Locations meublées, préfixés "loc-" : les anciens parcours restent en place
// pour comparaison, et des radios de même name dans le même <form> seraient
// mutuellement exclusives.

import { messages as messagesFonciers } from './fonciers-general.js';
import { messages as messagesMeublees } from './locations-meublees-general.js';

// ── Messages d'erreur ────────────────────────────────────────────────────────
export const messages = {
  'loc-types': {
    valueMissing: 'Veuillez indiquer si vos locations concernent des fonciers (locations nues), des locations meublées, ou les deux.',
  },
  'loc-fo-regime':   messagesFonciers['fo-regime'],
  'loc-lm-categorie': messagesMeublees['lm-categorie'],
  'loc-lm-regime':   messagesMeublees['lm-regime'],
};

export function template() {
  return /* html */`
    <div class="sim-champ-avec-infobulle">
      <fieldset class="fr-fieldset" id="loc-types" aria-labelledby="loc-types-legend" data-required-group="loc-types">
        <legend class="fr-fieldset__legend fr-text--regular" id="loc-types-legend">
          Vos locations concernent :
          <span class="fr-hint-text">Cochez la ou les cases qui correspondent à votre situation</span>
        </legend>
        <div class="fr-fieldset__content">
          <div class="fr-checkbox-group">
            <input type="checkbox" id="loc-type-fonciers" name="loc-type-fonciers" value="oui">
            <label class="fr-label" for="loc-type-fonciers">Fonciers (locations nues)</label>
          </div>
          <div class="fr-checkbox-group">
            <input type="checkbox" id="loc-type-meublees" name="loc-type-meublees" value="oui">
            <label class="fr-label" for="loc-type-meublees">Locations meublées</label>
          </div>
        </div>
      </fieldset>
      <button class="fr-btn fr-btn--tooltip" aria-describedby="loc-types-tooltip" type="button">
        Qu'est-ce qu'un logement meublé ?
      </button>
      <span class="fr-tooltip fr-placement" id="loc-types-tooltip" role="tooltip">
        Un logement meublé utilisé comme résidence principale par le locataire, doit obligatoirement et au minimum contenir les meubles et les objets suivants :<br><br>
        Literie avec couette ou couverture<br>
        Volets ou rideaux dans les chambres<br>
        Plaques de cuisson<br>
        Four ou four à micro-onde<br>
        Réfrigérateur<br>
        Congélateur ou compartiment à congélation du réfrigérateur d'une température maximale de -6°<br>
        Vaisselle en nombre suffisant pour que les occupants puissent prendre les repas<br>
        Ustensiles de cuisine<br>
        Table<br>
        Sièges<br>
        Étagères de rangement<br>
        Luminaires<br>
        Matériel d'entretien ménager adapté aux caractéristiques du logement (aspirateur s'il y a de la moquette, balai et serpillière pour du carrelage...).
      </span>
    </div>

    <!-- ── Location nue (foncier) : affiché si "Fonciers" est coché ── -->
    <div class="sim-locations-section" data-loc-section="fonciers" data-resume-section="Revenus fonciers" hidden>
      <div class="sim-champ-avec-infobulle">
        <fieldset class="fr-fieldset" id="loc-fo-regime" aria-labelledby="loc-fo-regime-legend"
                  data-resume-label="Régime">
          <legend class="fr-fieldset__legend fr-text--regular" id="loc-fo-regime-legend">
            Êtes-vous au régime réel pour vos locations non meublées ?
            <span class="fr-hint-text">C'est-à-dire que vous déduisez vos charges des revenus locatifs</span>
          </legend>
          <div class="fr-fieldset__content">
            <div class="fr-radio-group">
              <input type="radio" id="loc-fo-regime-oui" name="loc-fo-regime" value="oui"
                     data-resume-value="Réel" required>
              <label class="fr-label" for="loc-fo-regime-oui">Oui</label>
            </div>
            <div class="fr-radio-group">
              <input type="radio" id="loc-fo-regime-non" name="loc-fo-regime" value="non"
                     data-resume-value="Micro-foncier">
              <label class="fr-label" for="loc-fo-regime-non">Non (régime micro-foncier)</label>
            </div>
          </div>
        </fieldset>
        <button class="fr-btn fr-btn--tooltip" aria-describedby="loc-fo-regime-tooltip" type="button">
          En savoir plus sur le régime micro-foncier
        </button>
        <span class="fr-tooltip fr-placement" id="loc-fo-regime-tooltip" role="tooltip">
          Vous êtes en régime micro-foncier si vos revenus fonciers sont inférieurs à <b>15 000 €</b> et que vous n'avez pas opté pour le régime réel. En régime micro, une déduction de 30% est appliquée sur les revenus fonciers bruts, pour obtenir les revenus fonciers nets. Cette déduction représente les charges.
        </span>
      </div>

      <div class="fr-input-group">
        <label class="fr-label" for="loc-fo-deficits">
          Si vous en avez, quel est le montant des <strong>déficits fonciers</strong> restants des années précédentes ? <em>(optionnel)</em>
          <span class="fr-hint-text">Les déficits restants des années précédentes sont indiqués à la fin de votre dernier avis d'imposition. Si les déficits concernent plusieurs années sur votre avis d'imposition, additionnez-les et indiquez le total. Exemple : 1500</span>
        </label>
        <div class="fr-input-wrap fr-icon-money-euro-circle-line">
          <input class="fr-input" type="number" id="loc-fo-deficits" name="loc-fo-deficits"
                 min="0"
                 data-resume-label="Déficits fonciers précédents">
        </div>
      </div>
    </div>

    <!-- ── Location meublée : affiché si "Locations meublées" est coché ── -->
    <div class="sim-locations-section" data-loc-section="meublees" data-resume-section="Revenus de locations meublées" hidden>
      <fieldset class="fr-fieldset" id="loc-lm-categorie" aria-labelledby="loc-lm-categorie-legend"
                data-resume-label="Catégorie">
        <legend class="fr-fieldset__legend fr-text--regular" id="loc-lm-categorie-legend">
          Vos locations meublées sont-elles ?
        </legend>
        <div class="fr-fieldset__content">
          <div class="fr-radio-group">
            <input type="radio" id="loc-lm-categorie-lmnp" name="loc-lm-categorie" value="lmnp"
                   data-resume-value="Non professionnelle (LMNP)" required>
            <label class="fr-label" for="loc-lm-categorie-lmnp">Non Professionnelles (LMNP)</label>
          </div>
          <div class="fr-radio-group">
            <input type="radio" id="loc-lm-categorie-lmp" name="loc-lm-categorie" value="lmp"
                   data-resume-value="Professionnelle (LMP)">
            <label class="fr-label" for="loc-lm-categorie-lmp">Professionnelles (LMP)</label>
          </div>
        </div>
      </fieldset>

      <fieldset class="fr-fieldset" id="loc-lm-regime" aria-labelledby="loc-lm-regime-legend"
                data-resume-label="Régime">
        <legend class="fr-fieldset__legend fr-text--regular" id="loc-lm-regime-legend">
          Êtes-vous au régime réel pour vos locations meublées ?
          <span class="fr-hint-text">C'est-à-dire que vous déduisez vos charges des revenus locatifs.</span>
        </legend>
        <div class="fr-fieldset__content">
          <div class="fr-radio-group">
            <input type="radio" id="loc-lm-regime-oui" name="loc-lm-regime" value="oui"
                   data-resume-value="Réel" required>
            <label class="fr-label" for="loc-lm-regime-oui">Oui</label>
          </div>
          <div class="fr-radio-group">
            <input type="radio" id="loc-lm-regime-non" name="loc-lm-regime" value="non"
                   data-resume-value="Micro-BIC">
            <label class="fr-label" for="loc-lm-regime-non">Non (régime micro-BIC)</label>
          </div>
        </div>
      </fieldset>

      <!-- Champ affiché uniquement si la catégorie est LMNP -->
      <div class="fr-input-group" data-loc-lm-deficits hidden>
        <label class="fr-label" for="loc-lm-deficits">
          Si vous en avez, quel est le montant des <strong>déficits de locations meublées</strong> restants des années précédentes ? <em>(optionnel)</em>
          <span class="fr-hint-text">Les déficits restants des années précédentes sont indiqués à la fin de votre dernier avis d'imposition. Si les déficits concernent plusieurs années sur votre avis d'imposition, additionnez-les et indiquez le total. Exemple : 400</span>
        </label>
        <div class="fr-input-wrap fr-icon-money-euro-circle-line">
          <input class="fr-input" type="number" id="loc-lm-deficits" name="loc-lm-deficits"
                 min="0"
                 data-resume-label="Déficits LMNP précédents">
        </div>
      </div>
    </div>
  `;
}

export function init(container) {
  const cbFonciers      = container.querySelector('#loc-type-fonciers');
  const cbMeublees      = container.querySelector('#loc-type-meublees');
  const sectionFonciers = container.querySelector('[data-loc-section="fonciers"]');
  const sectionMeublees = container.querySelector('[data-loc-section="meublees"]');
  const categorieFieldset = container.querySelector('#loc-lm-categorie');
  const deficitsLmGroup   = container.querySelector('[data-loc-lm-deficits]');

  function updateSections() {
    if (sectionFonciers) sectionFonciers.hidden = !cbFonciers?.checked;
    if (sectionMeublees) sectionMeublees.hidden = !cbMeublees?.checked;
  }

  function updateDeficitsLm() {
    const isLmnp = categorieFieldset?.querySelector('input:checked')?.value === 'lmnp';
    if (deficitsLmGroup) deficitsLmGroup.hidden = !isLmnp;
  }

  cbFonciers?.addEventListener('change', updateSections);
  cbMeublees?.addEventListener('change', updateSections);
  categorieFieldset?.addEventListener('change', updateDeficitsLm);
  updateSections();
  updateDeficitsLm();
}
