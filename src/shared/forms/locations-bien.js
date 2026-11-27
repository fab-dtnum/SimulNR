// ── Parcours "Locations" (prototype) : un bien mis en location ──────────────
// Selon le type de location (nue / meublée), affiche les champs d'un bien du
// parcours Fonciers ou ceux d'un logement du parcours Locations meublées.

import {
  estLocationsTypeFonciers, estLocationsTypeMeublees,
  estLocationsFonciersRegimeReel,
  estLocationsMeubleesRegimeReelLoc, estLocationsMeubleesCategorieLmnpLoc,
} from '../state.js';
import { messages as messagesBienFoncier } from './fonciers-bien.js';
import { messages as messagesLogement } from './locations-meublees-logement.js';

// ── Messages d'erreur ────────────────────────────────────────────────────────
export const messages = {
  'loc-bien-nom':  messagesBienFoncier['fo-bien-nom'],
  'loc-bien-lieu': messagesBienFoncier['fo-bien-lieu'],
  'loc-bien-type': {
    valueMissing: 'Veuillez indiquer si ce bien est mis en location nue (foncier) ou meublée.',
  },
  'loc-bien-fo-loyers':  messagesBienFoncier['fo-bien-loyers'],
  'loc-bien-fo-charges': messagesBienFoncier['fo-bien-charges'],
  'loc-bien-lm-categorie-france':     messagesLogement['lm-logement-categorie-france'],
  'loc-bien-lm-categorie-horsfrance': messagesLogement['lm-logement-categorie-horsfrance'],
  'loc-bien-lm-loyers':  messagesLogement['lm-logement-loyers'],
  'loc-bien-lm-charges': messagesLogement['lm-logement-charges'],
};

export function template() {
  return /* html */`
    <div class="fr-input-group">
      <label class="fr-label" for="loc-bien-nom">
        Nom pour ce bien
        <span class="fr-hint-text">Ce nom permet d'identifier ce bien dans le simulateur.</span>
      </label>
      <input class="fr-input" type="text" id="loc-bien-nom" name="loc-bien-nom" required>
    </div>

    <fieldset class="fr-fieldset" id="loc-bien-lieu" aria-labelledby="loc-bien-lieu-legend"
              data-resume-label="Lieu">
      <legend class="fr-fieldset__legend fr-text--regular" id="loc-bien-lieu-legend">
        Où est situé ce bien ?
      </legend>
      <div class="fr-fieldset__content">
        <div class="fr-radio-group">
          <input type="radio" id="loc-bien-lieu-france" name="loc-bien-lieu" value="france"
                 data-resume-value="En France" required>
          <label class="fr-label" for="loc-bien-lieu-france">En France</label>
        </div>
        <div class="fr-radio-group">
          <input type="radio" id="loc-bien-lieu-horsfrance" name="loc-bien-lieu" value="hors-france"
                 data-resume-value="Hors de France">
          <label class="fr-label" for="loc-bien-lieu-horsfrance">Hors de France</label>
        </div>
      </div>
    </fieldset>

    <!-- Type de location : demandé uniquement si les deux types ont été cochés
         à l'écran Général (sinon présélectionné et masqué). -->
    <fieldset class="fr-fieldset" id="loc-bien-type" aria-labelledby="loc-bien-type-legend"
              data-resume-label="Location">
      <legend class="fr-fieldset__legend fr-text--regular" id="loc-bien-type-legend">
        Ce bien est mis en location :
      </legend>
      <div class="fr-fieldset__content">
        <div class="fr-radio-group">
          <input type="radio" id="loc-bien-type-nue" name="loc-bien-type" value="nue"
                 data-resume-value="Nue (foncier)" required>
          <label class="fr-label" for="loc-bien-type-nue">Nue (foncier)</label>
        </div>
        <div class="fr-radio-group">
          <input type="radio" id="loc-bien-type-meublee" name="loc-bien-type" value="meublee"
                 data-resume-value="Meublée">
          <label class="fr-label" for="loc-bien-type-meublee">Meublée</label>
        </div>
      </div>
    </fieldset>

    <!-- ── Location nue (foncier) ── -->
    <div class="sim-locations-section" data-loc-bien-section="nue" hidden>
      <div class="fr-input-group">
        <label class="fr-label" for="loc-bien-fo-loyers">
          Montant brut des loyers pour ce bien, hors charges locatives
          <span class="fr-hint-text">Indiquez le montant total sur l'année. Exemple : 6000</span>
        </label>
        <div class="fr-input-wrap fr-icon-money-euro-circle-line">
          <input class="fr-input" type="number" id="loc-bien-fo-loyers" name="loc-bien-fo-loyers"
                 min="0" required
                 data-resume-label="Loyers bruts">
        </div>
      </div>

      <!-- Affiché uniquement au régime réel et si le bien est en France -->
      <div class="fr-input-group" data-loc-bien-fo-travaux hidden>
        <label class="fr-label" for="loc-bien-fo-travaux">
          Montant des dépenses des travaux de rénovation énergétique, permettant à un logement de passer d'une classe énergétique E, F ou G, à une classe A, B, C ou D, payés en 2025 <em>(optionnel)</em>
        </label>
        <div class="fr-input-wrap fr-icon-money-euro-circle-line">
          <input class="fr-input" type="number" id="loc-bien-fo-travaux" name="loc-bien-fo-travaux"
                 min="0"
                 data-resume-label="Travaux de rénovation énergétique">
        </div>
      </div>

      <!-- Affichés uniquement au régime réel -->
      <div class="fr-input-group" data-loc-bien-fo-reel hidden>
        <label class="fr-label" for="loc-bien-fo-charges">
          Montant de vos charges déductibles pour ce bien, hors intérêts d'emprunt
          <span class="fr-hint-text">Indiquez le montant total sur l'année, en incluant les éventuelles dépenses des travaux de rénovation énergétique. Exemple : 4000</span>
        </label>
        <div class="fr-input-wrap fr-icon-money-euro-circle-line">
          <input class="fr-input" type="number" id="loc-bien-fo-charges" name="loc-bien-fo-charges"
                 min="0" required
                 data-resume-label="Charges déductibles">
        </div>
      </div>

      <div class="fr-input-group" data-loc-bien-fo-reel hidden>
        <label class="fr-label" for="loc-bien-fo-interets">
          Montant de vos intérêts d'emprunt pour ce bien <em>(optionnel)</em>
          <span class="fr-hint-text">Indiquez le montant total sur l'année. Exemple : 2500</span>
        </label>
        <div class="fr-input-wrap fr-icon-money-euro-circle-line">
          <input class="fr-input" type="number" id="loc-bien-fo-interets" name="loc-bien-fo-interets"
                 min="0"
                 data-resume-label="Intérêts d'emprunt">
        </div>
      </div>

      <hr class="fr-hr">

      <div class="fr-checkbox-group sim-checkbox-group--espacee">
        <input type="checkbox" id="loc-bien-fo-outremer" name="loc-bien-fo-outremer">
        <label class="fr-label" for="loc-bien-fo-outremer">
          Le bien est situé dans un département ou région d'Outre-mer.
          <span class="fr-hint-text">Cochez cette case si cette situation vous concerne.</span>
        </label>
      </div>

      <hr class="fr-hr">
    </div>

    <!-- ── Location meublée ── -->
    <div class="sim-locations-section" data-loc-bien-section="meublee" hidden>
      <!-- Catégorie : LMNP au régime micro-BIC uniquement, bien en France -->
      <fieldset class="fr-fieldset" id="loc-bien-lm-categorie-france" aria-labelledby="loc-bien-lm-categorie-france-legend"
                data-resume-label="Catégorie" hidden>
        <legend class="fr-fieldset__legend fr-text--regular" id="loc-bien-lm-categorie-france-legend">
          Quelle est la catégorie de ce logement ?
        </legend>
        <div class="fr-fieldset__content">
          <div class="fr-radio-group">
            <input type="radio" id="loc-bien-lm-categorie-france-hors-tourisme" name="loc-bien-lm-categorie-france" value="hors-tourisme"
                   data-resume-value="Hors tourisme">
            <label class="fr-label" for="loc-bien-lm-categorie-france-hors-tourisme">Hors tourisme (cas général)</label>
          </div>
          <div class="fr-radio-group">
            <input type="radio" id="loc-bien-lm-categorie-france-non-classe" name="loc-bien-lm-categorie-france" value="tourisme-non-classe"
                   data-resume-value="Tourisme non classé">
            <label class="fr-label" for="loc-bien-lm-categorie-france-non-classe">Tourisme non classé</label>
          </div>
          <div class="fr-radio-group">
            <input type="radio" id="loc-bien-lm-categorie-france-classe" name="loc-bien-lm-categorie-france" value="tourisme-classe"
                   data-resume-value="Tourisme classé">
            <label class="fr-label" for="loc-bien-lm-categorie-france-classe">Tourisme classé</label>
          </div>
        </div>
        <div class="fr-messages-group">
          <p class="fr-message fr-message--info">
            <span>
              Les meublés de tourisme sont des villas, appartements ou studios meublés, à l'usage exclusif du locataire, offerts à la location à une clientèle de passage qui n'y élit pas domicile et qui y effectue un séjour caractérisé par une location à la journée, à la semaine ou au mois
              (<a href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000042070525" target="_blank" rel="noopener noreferrer">article L. 324-1-1 du code du tourisme<span class="fr-sr-only"> (nouvelle fenêtre)</span></a>).
              Le loueur peut demander le classement de son meublé de tourisme
              (<a href="https://www.entreprises.gouv.fr/espace-entreprises/s-informer-sur-la-reglementation/les-meubles-de-tourisme#classement" target="_blank" rel="noopener noreferrer">plus d'informations<span class="fr-sr-only"> (nouvelle fenêtre)</span></a>).
            </span>
          </p>
        </div>
      </fieldset>

      <!-- Catégorie : LMNP au régime micro-BIC uniquement, bien hors de France -->
      <fieldset class="fr-fieldset" id="loc-bien-lm-categorie-horsfrance" aria-labelledby="loc-bien-lm-categorie-horsfrance-legend"
                data-resume-label="Catégorie" hidden>
        <legend class="fr-fieldset__legend fr-text--regular" id="loc-bien-lm-categorie-horsfrance-legend">
          Quelle est la catégorie de ce logement ?
        </legend>
        <div class="fr-fieldset__content">
          <div class="fr-radio-group">
            <input type="radio" id="loc-bien-lm-categorie-horsfrance-hors-tourisme" name="loc-bien-lm-categorie-horsfrance" value="hors-tourisme"
                   data-resume-value="Hors tourisme">
            <label class="fr-label" for="loc-bien-lm-categorie-horsfrance-hors-tourisme">Hors tourisme</label>
          </div>
          <div class="fr-radio-group">
            <input type="radio" id="loc-bien-lm-categorie-horsfrance-tourisme" name="loc-bien-lm-categorie-horsfrance" value="tourisme"
                   data-resume-value="Tourisme">
            <label class="fr-label" for="loc-bien-lm-categorie-horsfrance-tourisme">Tourisme</label>
          </div>
        </div>
        <div class="fr-messages-group">
          <p class="fr-message fr-message--info">
            <span>
              Les meublés de tourisme sont des villas, appartements ou studios meublés, à l'usage exclusif du locataire, offerts à la location à une clientèle de passage qui n'y élit pas domicile et qui y effectue un séjour caractérisé par une location à la journée, à la semaine ou au mois
              (<a href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000042070525" target="_blank" rel="noopener noreferrer">article L. 324-1-1 du code du tourisme<span class="fr-sr-only"> (nouvelle fenêtre)</span></a>).
            </span>
          </p>
        </div>
      </fieldset>

      <div class="fr-input-group">
        <label class="fr-label" for="loc-bien-lm-loyers">
          Montant brut des loyers pour ce logement, en incluant les charges locatives
          <span class="fr-hint-text">Indiquez le montant total perçu pour l'année. Exemple : 6000</span>
        </label>
        <div class="fr-input-wrap fr-icon-money-euro-circle-line">
          <input class="fr-input" type="number" id="loc-bien-lm-loyers" name="loc-bien-lm-loyers"
                 min="0" required
                 data-resume-label="Loyers bruts">
        </div>
      </div>

      <!-- Affiché uniquement au régime réel -->
      <div class="fr-input-group" data-loc-bien-lm-reel hidden>
        <label class="fr-label" for="loc-bien-lm-charges">
          Montant des charges déductibles pour ce logement
          <span class="fr-hint-text">Indiquez le montant total sur l'année. Exemple : 3000</span>
        </label>
        <div class="fr-input-wrap fr-icon-money-euro-circle-line">
          <input class="fr-input" type="number" id="loc-bien-lm-charges" name="loc-bien-lm-charges"
                 min="0" required
                 data-resume-label="Charges déductibles">
        </div>
      </div>
    </div>
  `;
}

// Les champs masqués ne sont ni validés (cf. validateForm) ni repris dans le
// résumé (cf. collecterResume) : le required statique des champs ci-dessus ne
// s'applique donc que lorsque leur bloc est affiché.
export function init(container) {
  const lieuFieldset  = container.querySelector('#loc-bien-lieu');
  const typeFieldset  = container.querySelector('#loc-bien-type');
  const typeNue       = container.querySelector('#loc-bien-type-nue');
  const typeMeublee   = container.querySelector('#loc-bien-type-meublee');
  const sectionNue     = container.querySelector('[data-loc-bien-section="nue"]');
  const sectionMeublee = container.querySelector('[data-loc-bien-section="meublee"]');
  const foTravaux  = container.querySelector('[data-loc-bien-fo-travaux]');
  const foReel     = [...container.querySelectorAll('[data-loc-bien-fo-reel]')];
  const lmReel     = container.querySelector('[data-loc-bien-lm-reel]');
  const lmCatFrance = container.querySelector('#loc-bien-lm-categorie-france');
  const lmCatHorsFr = container.querySelector('#loc-bien-lm-categorie-horsfrance');

  // Un seul type coché à l'écran Général : la question est inutile, le type
  // est imposé (y compris pour un bien enregistré avant que le Général ne
  // change, rouvert via "Modifier").
  function typeImpose() {
    const fonciers = estLocationsTypeFonciers();
    const meublees = estLocationsTypeMeublees();
    if (fonciers && !meublees) return 'nue';
    if (meublees && !fonciers) return 'meublee';
    return null;
  }

  function update() {
    const impose = typeImpose();
    if (typeFieldset) typeFieldset.hidden = !!impose;
    if (impose === 'nue' && typeNue) typeNue.checked = true;
    if (impose === 'meublee' && typeMeublee) typeMeublee.checked = true;

    const type = typeFieldset?.querySelector('input:checked')?.value;
    const lieu = lieuFieldset?.querySelector('input:checked')?.value;

    if (sectionNue) sectionNue.hidden = type !== 'nue';
    if (sectionMeublee) sectionMeublee.hidden = type !== 'meublee';

    // Location nue : mêmes règles que le parcours Fonciers
    const foIsReel = estLocationsFonciersRegimeReel();
    foReel.forEach(el => { el.hidden = !foIsReel; });
    if (foTravaux) foTravaux.hidden = !(foIsReel && lieu === 'france');

    // Location meublée : mêmes règles que le parcours Locations meublées. La
    // catégorie touristique ne sert qu'à l'abattement micro-BIC : elle n'est
    // demandée que pour une location LMNP au régime micro-BIC.
    const lmIsReel = estLocationsMeubleesRegimeReelLoc();
    if (lmReel) lmReel.hidden = !lmIsReel;

    const categorieApplicable = estLocationsMeubleesCategorieLmnpLoc() && !lmIsReel;
    [[lmCatFrance, 'france'], [lmCatHorsFr, 'hors-france']].forEach(([fieldset, valeurLieu]) => {
      if (!fieldset) return;
      const visible = categorieApplicable && lieu === valeurLieu;
      fieldset.hidden = !visible;
      fieldset.querySelectorAll('input').forEach(inp => {
        inp.required = visible;
        if (!visible) inp.checked = false;
      });
    });
  }

  lieuFieldset?.addEventListener('change', update);
  typeFieldset?.addEventListener('change', update);
  update();
}
