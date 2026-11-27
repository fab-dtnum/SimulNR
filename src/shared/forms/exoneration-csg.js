import { estMariagePacs } from '../state.js';

// ── Messages d'erreur ────────────────────────────────────────────────────────
export const messages = {
  'csg-affiliation-vous': {
    valueMissing: 'Veuillez répondre à cette question.',
  },
  'csg-affiliation-conjoint': {
    valueMissing: 'Veuillez répondre à cette question.',
  },
  // Les champs de répartition Fonciers et LMNP sont générés dynamiquement (un
  // par bien/logement, noms suffixés) : ils utilisent les messages par défaut
  // de validation.js (rangeUnderflow/rangeOverflow) plutôt que des clés fixes ici.
};

export function template() {
  return /* html */`
    <fieldset class="fr-fieldset" id="csg-affiliation-vous" aria-labelledby="csg-affiliation-vous-legend"
              data-resume-label="Assurance maladie Europe">
      <legend class="fr-fieldset__legend fr-text--regular" id="csg-affiliation-vous-legend">
        Êtes-vous affilié à un régime d'assurance maladie d'un État de l'Espace économique européen, du Royaume-Uni ou de la Suisse, sans être à la charge d'un régime obligatoire de sécurité sociale français ?
      </legend>
      <div class="fr-fieldset__content">
        <div class="fr-radio-group">
          <input type="radio" id="csg-vous-oui" name="csg-affiliation-vous" value="oui" required>
          <label class="fr-label" for="csg-vous-oui">Oui</label>
        </div>
        <div class="fr-radio-group">
          <input type="radio" id="csg-vous-non" name="csg-affiliation-vous" value="non">
          <label class="fr-label" for="csg-vous-non">Non</label>
        </div>
      </div>
    </fieldset>

    <fieldset class="fr-fieldset" id="csg-conjoint-group" aria-labelledby="csg-affiliation-conjoint-legend"
              data-resume-label="Assurance maladie Europe conjoint" hidden>
      <legend class="fr-fieldset__legend fr-text--regular" id="csg-affiliation-conjoint-legend">
        Est-ce que votre conjoint, conjointe ou partenaire de pacs est affilié à un régime d'assurance maladie d'un État de l'Espace économique européen, du Royaume-Uni ou de la Suisse, sans être à la charge d'un régime obligatoire de sécurité sociale français ?
      </legend>
      <div class="fr-fieldset__content">
        <div class="fr-radio-group">
          <input type="radio" id="csg-conjoint-oui" name="csg-affiliation-conjoint" value="oui">
          <label class="fr-label" for="csg-conjoint-oui">Oui</label>
        </div>
        <div class="fr-radio-group">
          <input type="radio" id="csg-conjoint-non" name="csg-affiliation-conjoint" value="non">
          <label class="fr-label" for="csg-conjoint-non">Non</label>
        </div>
      </div>
    </fieldset>

    <div id="csg-fonciers-group" hidden>
      <p class="fr-label">
        En pourcentages, quelle est la répartition des revenus fonciers entre vous et votre conjoint/conjointe ?
        <span class="fr-hint-text">Pour chaque bien, la somme des deux pourcentages doit être égale à 100.</span>
      </p>
      <div data-csg-fonciers-liste></div>
    </div>

    <div id="csg-lmnp-group" hidden>
      <p class="fr-label">
        En pourcentages, quelle est la répartition des locations meublées non professionnelles (LMNP) entre vous et votre conjoint ou conjointe ?
        <span class="fr-hint-text">Pour chaque logement, la somme des deux pourcentages doit être égale à 100.</span>
      </p>
      <div data-csg-lmnp-liste></div>
    </div>
  `;
}

// ── Répartition Fonciers / LMNP : un bloc par bien/logement ajouté ──────────

function slugifyNom(nom, secours) {
  const slug = nom.trim().toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return slug || secours;
}

function echapperHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function blocRepartition(nom, prefixeId, slug) {
  return /* html */`
    <p class="sim-repartition-logement__nom">${echapperHtml(nom)}</p>
    <div class="sim-double-champs">
      <div class="fr-input-group">
        <label class="fr-label" for="${prefixeId}-vous-${slug}">
          Vous
          <span class="fr-hint-text">Exemple : 55</span>
        </label>
        <div class="fr-input-wrap fr-icon-percent-line">
          <input class="fr-input" type="number" id="${prefixeId}-vous-${slug}" name="${prefixeId}-vous-${slug}"
                 min="0" max="100">
        </div>
      </div>
      <div class="fr-input-group">
        <label class="fr-label" for="${prefixeId}-conjoint-${slug}">
          Conjoint / conjointe
          <span class="fr-hint-text">Exemple : 45</span>
        </label>
        <div class="fr-input-wrap fr-icon-percent-line">
          <input class="fr-input" type="number" id="${prefixeId}-conjoint-${slug}" name="${prefixeId}-conjoint-${slug}"
                 min="0" max="100">
        </div>
      </div>
    </div>
  `;
}

export function init(container) {
  function majConjoint() {
    const isMarriage = estMariagePacs();
    const conjointGroup = container.querySelector('#csg-conjoint-group');
    if (conjointGroup) {
      conjointGroup.hidden = !isMarriage;
      conjointGroup.querySelectorAll('input[type="radio"]').forEach(inp => { inp.required = isMarriage; });
    }
    majFonciers();
    majLmnp();
  }

  // Complément automatique à 100% entre deux champs de répartition
  function bindComplement(sourceId, targetId) {
    const source = container.querySelector(`#${sourceId}`);
    const target = container.querySelector(`#${targetId}`);
    if (!source || !target) return;
    source.addEventListener('input', () => {
      if (document.activeElement === target) return;
      const val = parseFloat(source.value);
      target.value = (!isNaN(val) && source.value !== '') ? Math.max(0, 100 - val) : '';
    });
  }

  // Fiches d'un type de tuile donné dont le bien/logement est situé en
  // France : seuls ceux-là entrent dans la répartition CSG-CRDS Vous/Conjoint.
  // `typeLocation` filtre les biens du parcours Locations (nue / meublée).
  function fichesEnFrance(tileName, lieuChamp, typeLocation = null) {
    return [...document.querySelectorAll(`.sim-tuile-ouvert[data-tile="${tileName}"]`)]
      .filter(fiche => {
        const valeurs = fiche.dataset.formValues ? JSON.parse(fiche.dataset.formValues) : {};
        if (typeLocation && valeurs['loc-bien-type'] !== typeLocation) return false;
        return valeurs[lieuChamp] === 'france';
      });
  }

  // Synchronise un bloc Vous/Conjoint par bien/logement existant pour une
  // rubrique donnée, en conservant les valeurs déjà saisies pour les fiches
  // déjà présentes.
  function renderRepartitionParBien({ fiches, listeSelector, nomSelecteur, prefixeId, labelResume }) {
    const liste = container.querySelector(listeSelector);
    if (!liste) return;

    const noms = fiches
      .map(fiche => fiche.querySelector(nomSelecteur)?.textContent.trim())
      .filter(Boolean);

    const slugsVus = new Set();
    noms.forEach(nom => {
      let slug = slugifyNom(nom, 'bien');
      while (slugsVus.has(slug)) slug += '-bis';
      slugsVus.add(slug);

      if (liste.querySelector(`[data-bien-key="${slug}"]`)) return;

      const bloc = document.createElement('div');
      bloc.className = 'sim-repartition-logement';
      bloc.dataset.bienKey = slug;
      bloc.dataset.resumeLabel = `${labelResume} – ${nom}`;
      bloc.dataset.resumeType = 'repartition-pct';
      bloc.innerHTML = blocRepartition(nom, prefixeId, slug);
      liste.appendChild(bloc);

      bindComplement(`${prefixeId}-vous-${slug}`, `${prefixeId}-conjoint-${slug}`);
      bindComplement(`${prefixeId}-conjoint-${slug}`, `${prefixeId}-vous-${slug}`);
    });

    // Retirer les blocs des fiches qui n'existent plus
    [...liste.children].forEach(bloc => {
      if (!slugsVus.has(bloc.dataset.bienKey)) bloc.remove();
    });
  }

  function majFonciers() {
    // Parcours Fonciers + biens loués nus du parcours Locations (prototype)
    const fiches = [
      ...fichesEnFrance('fonciersBien', 'fo-bien-lieu'),
      ...fichesEnFrance('locationsBien', 'loc-bien-lieu', 'nue'),
    ];
    const isMarriage = estMariagePacs();
    const affVous = container.querySelector('input[name="csg-affiliation-vous"]:checked')?.value;
    const affConjoint = container.querySelector('input[name="csg-affiliation-conjoint"]:checked')?.value;
    const statusDifferent = isMarriage && !!affVous && !!affConjoint && affVous !== affConjoint;
    const show = fiches.length > 0 && statusDifferent;
    const fonciersGroup = container.querySelector('#csg-fonciers-group');
    if (fonciersGroup) {
      if (show) {
        renderRepartitionParBien({
          fiches,
          listeSelector: '[data-csg-fonciers-liste]',
          nomSelecteur: '[data-fo-bien-nom], [data-loc-bien-nom]',
          prefixeId: 'csg-fonciers',
          labelResume: 'Répartition revenus',
        });
      }
      fonciersGroup.hidden = !show;
      fonciersGroup.querySelectorAll('input[type="number"]').forEach(inp => { inp.required = show; });
    }
  }

  function majLmnp() {
    // Parcours Locations meublées + biens loués meublés du parcours Locations (prototype)
    const fiches = [
      ...fichesEnFrance('locationsMeubleesLogement', 'lm-logement-lieu'),
      ...fichesEnFrance('locationsBien', 'loc-bien-lieu', 'meublee'),
    ];
    const isMarriage = estMariagePacs();
    const affVous = container.querySelector('input[name="csg-affiliation-vous"]:checked')?.value;
    const affConjoint = container.querySelector('input[name="csg-affiliation-conjoint"]:checked')?.value;
    const statusDifferent = isMarriage && !!affVous && !!affConjoint && affVous !== affConjoint;
    const show = fiches.length > 0 && statusDifferent;
    const lmnpGroup = container.querySelector('#csg-lmnp-group');
    if (lmnpGroup) {
      if (show) {
        renderRepartitionParBien({
          fiches,
          listeSelector: '[data-csg-lmnp-liste]',
          nomSelecteur: '[data-lm-logement-nom], [data-loc-bien-nom]',
          prefixeId: 'csg-lmnp',
          labelResume: 'Répartition revenus',
        });
      }
      lmnpGroup.hidden = !show;
      lmnpGroup.querySelectorAll('input[type="number"]').forEach(inp => { inp.required = show; });
    }
  }

  majConjoint();
  majFonciers();
  majLmnp();

  container.addEventListener('change', (e) => {
    if (e.target.name === 'csg-affiliation-vous' || e.target.name === 'csg-affiliation-conjoint') {
      majFonciers();
      majLmnp();
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.name === 'situation-familiale') majConjoint();
  });

  // Re-vérifie à chaque réouverture du sous-formulaire
  const panel = container.closest('.sim-sous-formulaire, .sim-tuile-ouvert');
  if (panel) {
    new MutationObserver(() => {
      if (!panel.hidden) {
        majConjoint();
        majFonciers();
        majLmnp();
      }
    }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  }
}
