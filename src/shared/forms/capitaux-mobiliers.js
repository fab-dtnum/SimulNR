// ── Messages d'erreur ────────────────────────────────────────────────────────
// Tous les champs sont optionnels : seul un montant négatif est refusé, avec
// le message par défaut de validation.js.
export const messages = {};

export function template() {
  return /* html */`
    <div class="fr-input-group">
      <label class="fr-label" for="cm-capitaux">
        Montant des capitaux mobiliers perçus (optionnel)
        <span class="fr-hint-text">Indiquez le montant total pour l'année. Exemple : 1200</span>
      </label>
      <div class="fr-input-wrap fr-icon-money-euro-circle-line">
        <input class="fr-input" type="number" id="cm-capitaux" name="cm-capitaux"
               min="0"
               data-resume-label="Capitaux mobiliers">
      </div>
    </div>

    <div class="fr-input-group">
      <label class="fr-label" for="cm-pv-droits-sociaux">
        Montant des plus-values de cession des droits sociaux (optionnel)
        <span class="fr-hint-text">Indiquez le montant total pour l'année. Exemple : 600</span>
      </label>
      <div class="fr-input-wrap fr-icon-money-euro-circle-line">
        <input class="fr-input" type="number" id="cm-pv-droits-sociaux" name="cm-pv-droits-sociaux"
               min="0"
               data-resume-label="Plus-values de cession des droits sociaux">
      </div>
    </div>

    <div class="fr-input-group">
      <label class="fr-label" for="cm-pv-immobilieres">
        Montant des plus-values immobilières perçues (optionnel)
        <span class="fr-hint-text">Indiquez le montant total pour l'année. Exemple : 15000</span>
      </label>
      <div class="fr-input-wrap fr-icon-money-euro-circle-line">
        <input class="fr-input" type="number" id="cm-pv-immobilieres" name="cm-pv-immobilieres"
               min="0"
               data-resume-label="Plus-values immobilières">
      </div>
    </div>
  `;
}
