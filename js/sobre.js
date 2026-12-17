import { carregar, salvar } from './estado.js';
import { definirIdioma, obterIdioma, opcoesIdioma, t } from './textos.js';

const conteudo = document.getElementById('conteudo');

function selecionarIdioma() {
  const opcoes = opcoesIdioma().map(([codigo, nome]) =>
    `<option value="${codigo}"${codigo === obterIdioma() ? ' selected' : ''}>${nome}</option>`
  ).join('');
  return `<label class="idioma-controle"><span>${t('language')}</span>
    <select data-idioma aria-label="${t('language')}">${opcoes}</select></label>`;
}

function renderizar() {
  const idioma = obterIdioma();
  document.documentElement.lang = idioma;
  document.title = t('about.metadata_title');
  document.querySelector('meta[name="description"]').content = t('about.metadata_description');
  document.querySelector('.pular-link').textContent = t('skip_link');
  conteudo.innerHTML = `
    <header class="topo">
      ${selecionarIdioma()}
      <p class="marca">${t('titulo')}</p>
      <h1>${t('about.title')}</h1>
    </header>
    <p><a href="index.html">${t('about.back')}</a></p>

    <h2>${t('about.purpose_title')}</h2>
    <p>${t('about.purpose')}</p>
    <p>${t('about.education')}</p>

    <h2>${t('about.unofficial_title')}</h2>
    <ul>
      <li>${t('about.no_commercial')}</li>
      <li>${t('about.no_affiliation')}</li>
      <li>${t('about.no_logos')}</li>
      <li>${t('about.original_art')}</li>
    </ul>

    <h2>${t('about.privacy_title')}</h2>
    <ul>
      <li>${t('about.no_account')}</li>
      <li>${t('about.no_tracking')}</li>
      <li>${t('about.local_only')}</li>
      <li>${t('about.local_image')}</li>
    </ul>

    <h2>${t('about.how_title')}</h2>
    <ul>
      <li>${t('about.objective_stats')}</li>
      <li>${t('about.internal_strength')}</li>
      <li>${t('about.random_results')}</li>
      <li>${t('about.fictional_referees')}</li>
      <li>${t('about.scenario')}</li>
    </ul>

    <h2>${t('about.sources_title')}</h2>
    <p>${t('about.no_memory')}</p>
    <ul>
      <li>${t('about.source_2019_2023').replace('StatsBomb Open Data', '<a href="https://github.com/statsbomb/open-data" rel="noopener">StatsBomb Open Data</a>')}</li>
      <li>${t('about.source_2011_2015').replace('FBref', '<a href="https://fbref.com" rel="noopener">FBref</a>').replace('RSSSF', '<a href="https://rsssf.org" rel="noopener">RSSSF</a>')}</li>
      <li>${t('about.source_awards')}</li>
      <li>${t('about.source_2027')}</li>
    </ul>
    <p>${t('about.source_details')}</p>

    <h2>${t('about.corrections_title')}</h2>
    <p>${t('about.corrections')}</p>
    <p id="contato">${t('about.contact')} <a href="mailto:marcus.silva@unb.br">marcus.silva@unb.br</a>. ${t('about.contact_instructions')}</p>

    <h2>${t('about.credits_title')}</h2>
    <ul>
      <li>${t('about.font_credit')}</li>
      <li>${t('about.data_credit')}</li>
      <li>${t('about.code_license')}</li>
    </ul>

    <p><a href="index.html">${t('about.back')}</a></p>`;
}

document.addEventListener('change', (event) => {
  const seletor = event.target.closest('[data-idioma]');
  if (!seletor) return;
  definirIdioma(seletor.value);
  salvar({ ...(carregar() ?? {}), idioma: obterIdioma() });
  renderizar();
  document.querySelector('[data-idioma]')?.focus();
});

definirIdioma(carregar()?.idioma);
renderizar();
