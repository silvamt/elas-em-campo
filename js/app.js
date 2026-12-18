import { minutosDaSelecao } from './participacao.js';
// Interface do protótipo (etapa 1): telas simples, mobile first, sem o visual final.
// Toda a lógica de jogo fica nos módulos (escalacao, motor, campanha); aqui só
// desenhamos as telas e reagimos aos toques.

import { criarRng, sementeAleatoria } from './aleatorio.js';
import { indexarDados, fichaAtleta } from './dados.js';
import { descreverAdequacao } from './motor.js';
import {
  FORMACOES, criarMontagem, etapaMontagem, opcoesDoSorteio, proximaVaga, garantirSorteio as garantirSorteioMontagem,
  vagasDaFormacao, escolherAtleta, escalarReservasAutomaticamente, montarAoAcaso,
  escalacaoDoJogo, trocarTitularReserva
} from './escalacao.js';
import {
  iniciarCampanha, prepararProximoJogo, jogarJogoAtual, resumoCampanha, tabelaGrupo,
} from './campanha.js';
import { salvar, carregar, apagar } from './estado.js';
import { configurarNomes, nomeExibicao } from './nomes.js';
import {
  t, definirIdioma, obterIdioma, opcoesIdioma, traduzirNomeTime, traduzirSelecao, traduzirPremio
} from './textos.js';
import { carregarFonte, embaralhar, roleta, sorteioGrupo, partidaAnimada, titulo as animarTitulo } from './animacoes.js';
import { somLigado, ligarSom, retomarAudio, tocar } from './sons.js';
import { desenharCartao, canvasParaBlob, compartilharArquivo } from './compartilhar.js';
import { validarPerguntas, prepararPergunta, registrarResposta } from './quiz.js';

const app = document.getElementById('app');
const preferencias = carregar();
definirIdioma(preferencias?.idioma);
let config, copa, dados, rng;
let perguntasQuiz = [];
let perguntasQuizPorId = new Map();
let idadesDaCopa = null;
let estado = null;
let controleAnim = null;    // animação em canvas em curso (tem parar())

const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nome = (id) => nomeExibicao(dados.atleta[id].nome_esportivo);
// País e ano entre parênteses logo depois do nome (pedido do Marcus, 16/12/2026).
const origem = (id) => { const e = dados.elencos[dados.atleta[id].elenco]; return `(${traduzirSelecao(e.nome)}, ${e.edicao})`; };
// Nome + origem em HTML, com a origem num tom mais suave para caber no celular.
const nomeHtml = (id, { mostrarIdade = false } = {}) => {
  const idade = mostrarIdade ? idadesDaCopa?.por_id?.[id] : null;
  let linha = origem(id);
  if (Number.isInteger(idade)) {
    const { nome: pais, edicao } = dados.elencos[dados.atleta[id].elenco];
    // Espaços inseparáveis mantêm o ano e a idade juntos em cards estreitos.
    linha = `${traduzirSelecao(pais)} · ${edicao}\u00a0·\u00a0${t('age_years', { n: idade })}`;
  }
  return `${esc(nome(id))} <span class="origem">${esc(linha)}</span>`;
};
// Nome + origem em texto puro (para <option>, que não aceita HTML).
const nomeTexto = (id) => `${nome(id)} ${origem(id)}`;
const valor = (v) => (v == null ? t('no_data') : v);
const chavesConfig = (obj) => Object.keys(obj).filter((k) => !k.startsWith('_'));
const posicao = (codigo) => t(`positions.${codigo}`);
const fase = (codigo) => t(`phases.${codigo}`);

function seletorIdioma() {
  const opcoes = opcoesIdioma().map(([codigo, rotulo]) =>
    `<option value="${esc(codigo)}"${codigo === obterIdioma() ? ' selected' : ''}>${esc(rotulo)}</option>`
  ).join('');
  return `<label class="idioma-controle"><span>${esc(t('language'))}</span>
    <select data-idioma aria-label="${esc(t('language'))}">${opcoes}</select></label>`;
}

function atualizarDocumento() {
  document.documentElement.lang = obterIdioma();
  document.title = t('titulo');
  const descricao = document.querySelector('meta[name="description"]');
  if (descricao) descricao.content = t('subtitulo');
  const rodape = document.querySelector('.rodape');
  if (rodape) rodape.innerHTML = `<p>${esc(t('titulo'))} · ${esc(t('footer'))} · <a href="sobre.html">${esc(t('sobre_link'))}</a></p>`;
  const pular = document.querySelector('.pular-link');
  if (pular) pular.textContent = t('skip_link');
}

// Só as preferências de animação, som e idioma ficam no aparelho: não há mais
// "continuar de onde parei" (decisão do Marcus, 16/12/2026).
function guardar() {
  salvar({ animacoes: estado?.animacoes, som: somLigado(), idioma: obterIdioma() });
}

let imagemResumo = null;    // { blob, url } da última imagem de compartilhamento

function botaoSom() {
  return `<button class="botao secundario" data-acao="som" aria-pressed="${somLigado()}">${esc(somLigado() ? t('som_on') : t('som_off'))}</button>`;
}

function ir(tela) {
  pararAnimacao();
  estado.tela = tela;
  garantirSorteio();
  guardar();
  desenhar();
}

/** Na montagem, a seleção + edição já aparece sorteada (sem botão de dado). */
function garantirSorteio() {
  if (estado?.tela === 'montagem' && estado.montagem) garantirSorteioMontagem(dados, estado.montagem, rng);
}

function pararAnimacao() {
  // Parada vinda de fora (pular ou troca de tela): quem parou decide o que vem depois.
  if (controleAnim) { const c = controleAnim; controleAnim = null; c.cancelado = true; c.parar(); }
}

/** Roda uma animação em canvas e chama `depois` quando acabar ou for pulada. */
function rodarAnimacao(controle, depois) {
  controleAnim = controle;
  controle.fim.then(() => {
    if (controle.cancelado) return;
    controleAnim = null;
    depois();
  });
}

function animacoesLigadas() { return estado?.animacoes ?? !reduzirMovimento; }

function marcaFicticio() {
  return dados.ficticio ? ` <span class="selo-ficticio">${esc(t('fictional'))}</span>` : '';
}

/** Selo da adversária: na Copa 2027 depende de copa2027.json (ainda de teste). */
function marcaAdversaria(c) {
  if (c.modo !== 'copa2027') return marcaFicticio();
  return copa.ficticio ? ` <span class="selo-ficticio">${esc(t('test'))}</span>` : '';
}

function cabecalho(titulo, extra = '', { mostrarMarca = true } = {}) {
  return `<header class="topo">
    ${mostrarMarca ? `<p class="marca">${esc(t('titulo'))}</p>` : ''}
    <h1 tabindex="-1" id="titulo-tela">${titulo}</h1>
    ${extra}
  </header>`;
}

function desenhar(focarTitulo = true) {
  const telas = { abertura, config: telaConfig, montagem, vaga: telaVaga, prejogo, partida, fim };
  atualizarDocumento();
  app.innerHTML = (telas[estado.tela] ?? abertura)();
  const h1 = document.getElementById('titulo-tela');
  if (h1 && focarTitulo) h1.focus({ preventScroll: false });
  if (estado.tela === 'vaga') iniciarRoleta();
  if (estado.tela === 'montagem') iniciarEmbaralhar();
  if (estado.tela === 'partida') iniciarAnimacaoPartida();
  if (estado.tela === 'fim') iniciarTitulo();
}

// ---------------------------------------------------------------------------
// Abertura
// ---------------------------------------------------------------------------

// Torneio das Lendas: ficou desligado de manhã e foi religado no mesmo dia, a
// pedido do Marcus (16/12/2026), com as seleções reais de 2011 a 2023. A Copa
// 2027 continua como o modo em destaque. Para esconder de novo, trocar para false.
const MODO_LENDAS_LIGADO = true;

// Aviso de protótipo (dados de teste ou mata-mata de 2027 provisório), mostrado na abertura.
let avisoPrototipo = '';

function abertura() {
  // Sem o botão "Continuar de onde parei" (pedido do Marcus, 16/12/2026):
  // cada visita começa na abertura. O aparelho só guarda as preferências locais.
  return `${cabecalho(esc(t('titulo')), `<p>${esc(t('subtitulo'))}</p>`, { mostrarMarca: false })}
  <section class="modos" aria-label="${esc(t('choose_mode'))}">
    <button class="botao modo principal" data-acao="modo" data-valor="copa2027">
      <span class="modo-nome">${esc(t('modo_copa'))}</span>
      <span class="modo-desc">${esc(t('modo_copa_desc'))}</span>
    </button>
    ${MODO_LENDAS_LIGADO ? `<button class="botao modo" data-acao="modo" data-valor="lendas">
      <span class="modo-nome">${esc(t('modo_lendas'))}</span>
      <span class="modo-desc">${esc(t('modo_lendas_desc'))}</span>
    </button>` : ''}
  </section>
  <section class="opcoes">
    <button class="botao secundario" data-acao="animacoes" aria-pressed="${animacoesLigadas()}">${esc(animacoesLigadas() ? t('animacoes_on') : t('animacoes_off'))}</button>
    ${botaoSom()}
  </section>
  <p class="nota">${esc(t('aviso_nao_oficial'))} <a href="sobre.html">${esc(t('sobre_link'))}</a></p>
  ${avisoPrototipo ? `<p class="nota">${esc(t(avisoPrototipo))}</p>` : ''}
  ${seletorIdioma()}`;
}

// ---------------------------------------------------------------------------
// Configuração
// ---------------------------------------------------------------------------

// Configuração em passo a passo (pedido do Marcus, 16/12/2026): uma tela por
// opção, com botões grandes. Tocar numa opção avança; "Voltar" recua um passo.
// Em 17/12/2026 a tela da dificuldade saiu (fica fixa no normal) e entrou no
// lugar dela a escolha das atletas: a pessoa escolhe ou usa o modo preguiça.
const PASSOS_CONFIG = ['formacao', 'estilo', 'escolha'];
const DIFICULDADE_FIXA = 'normal';

function descreverFormacao(f) {
  return Object.entries(FORMACOES[f]).map(([s, n]) =>
    `${n} ${t(`sectors.${s}.${n > 1 ? 'plural' : 'singular'}`)}`
  ).join(', ');
}

function opcoesDoPasso(passo) {
  if (passo === 'formacao') return Object.keys(FORMACOES).map((f) => [f, f, descreverFormacao(f)]);
  if (passo === 'estilo') return chavesConfig(config.estilos).map((e) => [e, t(`estilos.${e}`), t(`estilos_desc.${e}`)]);
  return [['eu', t('escolha_eu'), t('escolha_eu_desc')], ['preguica', t('escolha_preguica'), t('escolha_preguica_desc')]];
}

function telaConfig() {
  const i = estado.passoConfig ?? 0;
  const passo = PASSOS_CONFIG[i];
  const atual = estado[passo];
  const botoes = opcoesDoPasso(passo).map(([v, rot, desc]) => `<button class="botao modo${v === atual ? ' principal' : ''}" data-acao="config-opcao" data-valor="${esc(v)}" aria-pressed="${v === atual}">
      <span class="modo-nome">${esc(rot)}</span>
      ${desc ? `<span class="modo-desc">${esc(desc)}</span>` : ''}
    </button>`).join('');
  return `${cabecalho(t('configure'), `<p class="progresso" aria-live="polite">${esc(t('step', { n: i + 1, total: PASSOS_CONFIG.length }))}</p>`)}
  <h2>${esc(t(passo))}</h2>
  <section class="modos" aria-label="${esc(t(passo))}">${botoes}</section>
  <button class="botao secundario" data-acao="config-voltar">${esc(t('back'))}</button>`;
}

// ---------------------------------------------------------------------------
// Montagem do time
// ---------------------------------------------------------------------------

// A escolha de cada atleta é definitiva: não há botão para tirar ninguém
// (pedido do Marcus, 16/12/2026), para não dar para refazer o time até o ideal.
function listaDoTime(m) {
  const linhas = vagasDaFormacao(m.formacao).map((v) => {
    const id = m.titulares[v.id];
    return `<li><span class="pos">${esc(posicao(v.posicao))}</span> ${id ? nomeHtml(id) : `<em>${esc(t('vacancy'))}</em>`}</li>`;
  });
  const reservas = Object.entries(m.reservas).map(([s, id]) => `<li><span class="pos">${esc(posicao(s))}</span> ${id ? nomeHtml(id) : `<em>${esc(t('to_be_drawn'))}</em>`}</li>`);
  return `<details class="time-atual"><summary>${esc(t('until_now'))}</summary>
    <h3>${esc(t('starters'))}</h3><ul class="lista-time">${linhas.join('')}</ul>
    <h3>${esc(t('bench'))}</h3><ul class="lista-time">${reservas.join('')}</ul>
  </details>`;
}

// Uma fonte pode ser só o endereço ou um texto que termina com ele: o link vai no endereço.
function linkFonte(texto) {
  const m = texto.match(/https:\/\/\S+$/);
  if (!m) return esc(texto);
  const antes = texto.slice(0, m.index);
  return `${esc(antes)}<a href="${esc(m[0])}" rel="noopener" target="_blank">${esc(m[0])}</a>`;
}

function fichaHtml(id) {
  const f = fichaAtleta(dados, id);
  const idade = idadesDaCopa?.por_id?.[id];
  const fonteIdade = idadesDaCopa?.fontes_por_id?.[id] ?? idadesDaCopa?.fontes?.[f.edicao];
  const idadeHtml = !f.ficticio && Number.isInteger(idade)
    ? `<dt>${esc(t('player_age'))}</dt><dd>${esc(t('age_years', { n: idade }))}${typeof fonteIdade === 'string' && fonteIdade.startsWith('https://')
      ? ` (<a href="${esc(fonteIdade)}" rel="noopener" target="_blank">${esc(t('age_source'))}</a>)` : ''}</dd>` : '';
  const premios = f.premios.length ? f.premios.map(traduzirPremio).join(', ') : t('no_titles');
  const fontes = f.fontes.length
    ? f.fontes.map(linkFonte).join('<br>')
    : (f.ficticio ? t('fictional_source') : t('no_source'));
  return `<dl class="ficha">
    <dt>${esc(t('position'))}</dt><dd>${esc(posicao(f.posicao))}${f.posicoesSecundarias.length ? ` (${esc(t('also'))} ${esc(f.posicoesSecundarias.map(posicao).join(', '))})` : ''}</dd>
    <dt>${esc(t('world_cups_played'))}</dt><dd>${esc(f.copas.join(', '))}</dd>
    ${idadeHtml}
    <dt>${esc(t('titles'))}</dt><dd>${esc(f.titulos.length ? f.titulos.join(', ') : t('no_titles'))}</dd>
    <dt>${esc(t('minutes'))}</dt><dd>${esc(valor(f.minutos))}</dd>
    <dt>${esc(t('games_in_edition', { year: f.edicao }))}</dt><dd>${esc(valor(f.jogos))}</dd>
    <dt>${esc(t('goals'))}</dt><dd>${esc(valor(f.gols))}</dd>
    <dt>${esc(t('assists'))}</dt><dd>${esc(valor(f.assistencias))}</dd>
    <dt>${esc(t('cards'))}</dt><dd>${esc(valor(f.amarelos))} / ${esc(valor(f.vermelhos))}</dd>
    <dt>${esc(t('fouls'))}</dt><dd>${esc(valor(f.faltasCometidas))} / ${esc(valor(f.faltasSofridas))}</dd>
    <dt>${esc(t('awards'))}</dt><dd>${esc(premios)}</dd>
    <dt>${esc(t('curiosity'))}</dt><dd>${esc(f.curiosidade ?? (f.ficticio ? t('fictional_curiosity') : t('no_curiosity')))}</dd>
    <dt>${esc(t('source'))}</dt><dd>${fontes}</dd>
  </dl>`;
}

function resumoCardEscolha(a) {
  const total = minutosDaSelecao(a, dados.elencos[a.elenco]);
  const gols = t(a.gols === 1 ? 'goal_one' : 'goal_many', { n: esc(valor(a.gols)) });
  const amarelos = t(a.amarelos === 1 ? 'yellow_one' : 'yellow_many', { n: esc(valor(a.amarelos)) });
  const lances = `${gols} · ${amarelos}`;
  const jogos = `${esc(valor(a.jogos))}&nbsp;${esc(t('games_short'))}`;
  if (total === null) return `${jogos} · ${lances}`;
  return `<span class="minutos-card" aria-label="${esc(t('minutes_aria', { played: a.minutos, total }))}">${jogos}&nbsp;·&nbsp;${a.minutos}/${total}&nbsp;${esc(t('minutes_short'))}</span><br>${lances}`;
}

function montagem() {
  const m = estado.montagem;
  const etapa = etapaMontagem(m);
  if (etapa.tipo === 'completa') {
    const preguica = estado.escolha === 'preguica' ? `<p class="nota">${esc(t('preguica_pronto'))}</p>` : '';
    return `${cabecalho(t('team_complete'), `<p class="progresso">${esc(t('players_count', { n: 16, total: 16 }))}</p>`)}
    ${preguica}
    ${listaDoTime(m).replace('<details class="time-atual">', '<details class="time-atual" open>')}
    <button class="botao destaque" data-acao="iniciar-campanha">${esc(t('start_campaign'))}</button>`;
  }
  const progresso = `${t('starters_progress', { done: etapa.titulares.feitas, total: etapa.titulares.total })} · ${t('bench_progress', { done: etapa.reservas.feitas, total: etapa.reservas.total })}`;
  // Sorteio por vaga: 4 atletas da posição, de países diferentes; o país da
  // escolhida sai dos sorteios seguintes. Ordem alfabética, nunca por força.
  const vaga = proximaVaga(m);
  const opcoes = opcoesDoSorteio(dados, m).sort((x, y) => x.nome_esportivo.localeCompare(y.nome_esportivo, 'pt-BR'));
  const tipoVaga = vaga.tipo === 'titular' ? t('starter').toLowerCase() : t('reserve').toLowerCase();
  const embaralhando = animacoesLigadas() && estado.embaralhado !== chaveVaga(m);
  const corpo = `<p class="sorteado">${esc(t('slot_label', { position: posicao(vaga.posicao), kind: tipoVaga }))}${marcaFicticio()}</p>
    <p class="nota">${esc(t('pick_country_note'))}</p>
    ${embaralhando ? `<div id="palco-embaralhar" class="palco-caixa"></div>
    <button class="botao secundario" id="pular-embaralhar" data-acao="pular-embaralhar">${esc(t('pular'))}</button>` : ''}
    <ul class="atletas grade" id="lista-sorteadas"${embaralhando ? ' hidden' : ''}>${opcoes.map((a) => `<li class="atleta">
        <p class="atleta-nome">${nomeHtml(a.id, { mostrarIdade: true })}</p>
        <p class="resumo-atleta">${resumoCardEscolha(a)}</p>
        <details><summary>${esc(t('card'))}</summary>${fichaHtml(a.id)}</details>
        <button class="botao escolher" data-acao="escolher" data-valor="${esc(a.id)}">${esc(t('choose'))}</button>
      </li>`).join('')}</ul>`;
  const atalho = etapa.titulares.feitas === etapa.titulares.total
    ? `<button class="botao secundario" data-acao="auto-reservas">${esc(t('auto_bench'))}</button>` : '';
  return `${cabecalho(t('build_team'), `<p class="progresso" aria-live="polite">${esc(progresso)}</p>`)}
    ${corpo}
    ${atalho}
    ${listaDoTime(m)}`;
}

/** Identifica a vaga atual, para embaralhar uma vez só por vaga. */
function chaveVaga(m) {
  const etapa = etapaMontagem(m);
  return `${etapa.titulares.feitas}-${etapa.reservas.feitas}`;
}

function iniciarEmbaralhar() {
  const palco = document.getElementById('palco-embaralhar');
  if (!palco) return;
  rodarAnimacao(embaralhar(palco, 4), mostrarSorteadas);
}

function mostrarSorteadas() {
  estado.embaralhado = chaveVaga(estado.montagem);
  document.getElementById('palco-embaralhar')?.remove();
  document.getElementById('pular-embaralhar')?.remove();
  const lista = document.getElementById('lista-sorteadas');
  if (lista) { lista.hidden = false; lista.querySelector('button')?.focus({ preventScroll: true }); }
}

// ---------------------------------------------------------------------------
// Sorteio da vaga (Copa 2027) ou do grupo (Lendas)
// ---------------------------------------------------------------------------

function listaGrupo(c) {
  return `<ul class="grupo">${c.grupo.times.map((x) => `<li>${x.usuario ? `<strong>${esc(traduzirNomeTime(c.nomeTime))}</strong>` : esc(traduzirNomeTime(x.nome))}</li>`).join('')}</ul>`;
}

function telaVaga() {
  const c = estado.campanha;
  if (c.modo === 'copa2027') {
    const revelado = estado.vagaRevelada;
    return `${cabecalho(t('draw_slot'), `<p>${esc(t('draw_slot_desc'))}</p>`)}
      ${copa.ficticio ? `<p class="aviso">${esc(t('test_2027'))}</p>` : ''}
      <div id="roleta" class="roleta palco-caixa" aria-live="polite">${revelado ? esc(c.vaga.confronto.map(traduzirSelecao).join(' x ')) : esc(t('draw_in_progress'))}</div>
      <div id="revelacao" ${revelado ? '' : 'hidden'}>
        <p class="pergunta">${esc(t('what_if'))}</p>
        <p>${esc(t('scenario_2027', { match: c.vaga.confronto.map(traduzirSelecao).join(' x '), group: c.vaga.grupo }))}</p>
        ${listaGrupo(c)}
        <button class="botao destaque" data-acao="ir-prejogo">${esc(t('first_match'))}</button>
      </div>
      ${revelado ? '' : `<button class="botao secundario" data-acao="pular-roleta">${esc(t('pular'))}</button>`}`;
  }
  // Torneio das Lendas: as três adversárias aparecem uma a uma.
  const revelado = estado.vagaRevelada;
  return `${cabecalho(t('your_group'), `<p>${esc(t('legends_group_desc'))}</p>`)}
    <div id="roleta" class="roleta palco-caixa" aria-live="polite" ${revelado ? 'hidden' : ''}>${esc(t('draw_in_progress'))}</div>
    <div id="revelacao" ${revelado ? '' : 'hidden'}>
      ${listaGrupo(c)}
      <button class="botao destaque" data-acao="ir-prejogo">${esc(t('first_match'))}</button>
    </div>
    ${revelado ? '' : `<button class="botao secundario" data-acao="pular-roleta">${esc(t('pular'))}</button>`}`;
}

function iniciarRoleta() {
  const c = estado.campanha;
  if (estado.vagaRevelada) return;
  if (!animacoesLigadas()) { revelarVaga(); return; }
  const el = document.getElementById('roleta');
  if (c.modo === 'lendas') {
    const adversarias = c.grupo.times.filter((x) => !x.usuario);
    const finais = adversarias.map((x) => traduzirNomeTime(x.nome));
    // Nomes que piscam antes de parar: outras seleções históricas (só ilustração).
    const outras = dados.listaElencos.map((e) => traduzirNomeTime(`${e.nome} ${e.edicao}`)).filter((n) => !finais.includes(n));
    const candidatas = outras.sort(() => Math.random() - 0.5).slice(0, 12);
    rodarAnimacao(sorteioGrupo(el, finais, candidatas), () => { tocar('sorteio'); revelarVaga(); });
    return;
  }
  const opcoes = copa.repescagem.map((r) => r.confronto.map(traduzirSelecao).join(' x '));
  const escolhida = Math.max(0, opcoes.indexOf(c.vaga.confronto.map(traduzirSelecao).join(' x ')));
  rodarAnimacao(roleta(el, opcoes, escolhida), () => { tocar('sorteio'); revelarVaga(); });
}

function revelarVaga() {
  pararAnimacao();
  estado.vagaRevelada = true;
  guardar();
  desenhar();
}

// ---------------------------------------------------------------------------
// Pré-jogo
// ---------------------------------------------------------------------------

function tabelaHtml(c) {
  let tab = tabelaGrupo(c.grupo.times, c.jogosGrupo);
  // Depois da 3ª rodada, mostra a ordem final já decidida (inclui desempate por sorteio).
  const ordemFinal = c.classificacaoFinal?.[c.grupo.letra];
  if (ordemFinal) tab = [...tab].sort((x, y) => ordemFinal.indexOf(x.id) - ordemFinal.indexOf(y.id));
  return `<table class="tabela">
    <caption>${esc(t('group'))} ${esc(c.grupo.letra)}</caption>
    <thead><tr><th scope="col">${esc(t('selection'))}</th><th scope="col"><abbr title="${esc(t('points'))}">P</abbr></th><th scope="col"><abbr title="${esc(t('games'))}">${esc(t('game_abbr'))}</abbr></th><th scope="col"><abbr title="${esc(t('wins'))}">${esc(t('win_abbr'))}</abbr></th><th scope="col"><abbr title="${esc(t('draws'))}">${esc(t('draw_abbr'))}</abbr></th><th scope="col"><abbr title="${esc(t('losses'))}">${esc(t('loss_abbr'))}</abbr></th><th scope="col"><abbr title="${esc(t('goal_difference'))}">${esc(t('goal_difference_abbr'))}</abbr></th></tr></thead>
    <tbody>${tab.map((l) => `<tr class="${l.usuario ? 'usuario' : ''}"><th scope="row">${esc(traduzirNomeTime(l.usuario ? c.nomeTime : l.nome))}</th><td>${l.pts}</td><td>${l.j}</td><td>${l.v}</td><td>${l.e}</td><td>${l.d}</td><td>${l.gp - l.gc}</td></tr>`).join('')}</tbody>
  </table>`;
}

function prejogo() {
  const c = estado.campanha;
  const jogo = prepararProximoJogo(c, dados, config, rng);
  guardar();
  if (!jogo) return fim();
  const quizJogo = prepararPergunta(c, perguntasQuiz, rng);
  const perguntaQuiz = perguntasQuizPorId.get(quizJogo.id);
  if (!perguntaQuiz) throw new Error(`Pergunta ausente: ${quizJogo.id}`);
  const idiomaQuiz = obterIdioma();
  const alternativasQuiz = perguntaQuiz.alternativas[idiomaQuiz];
  const respostaRegistrada = quizJogo.correta !== null;
  const quizHtml = `<section class="quiz">
    <h2>${esc(t('quiz_title'))}</h2>
    <p class="nota">${esc(t('quiz_bonus_rule', { percent: Math.round(config.quiz.bonus_forca_acerto * 100) }))}</p>
    <p class="pergunta">${esc(perguntaQuiz.enunciado[idiomaQuiz])}</p>
    ${respostaRegistrada
      ? `<p class="quiz-feedback" role="status">${esc(t(quizJogo.correta ? 'quiz_correct' : 'quiz_incorrect', { percent: Math.round(config.quiz.bonus_forca_acerto * 100) }))}</p>`
      : `<form id="form-quiz">
        <fieldset class="escolha"><legend>${esc(t('quiz_select'))}</legend>
          ${alternativasQuiz.map((alternativa, indice) => `<label class="opcao"><input type="radio" name="resposta" value="${indice}" required> ${esc(alternativa)}</label>`).join('')}
        </fieldset>
        <button type="submit" class="botao destaque">${esc(t('quiz_submit'))}</button>
      </form>`}
    </section>`;
  const m = estado.montagem;
  const susp = new Set(c.suspensas);
  const { linhas, vazias } = escalacaoDoJogo(m, susp);
  const limite = config.suspensao.amarelos_para_suspensao;
  const escalacao = linhas.map((l) => {
    const pend = (c.amarelos[l.atleta] ?? 0) === limite - 1 ? ` <span class="pendurada">${esc(t('one_yellow_from_ban'))}</span>` : '';
    const sub = l.substituiu ? ` <span class="nota">${esc(t('replaces_suspended', { name: nome(l.substituiu) }))}</span>` : '';
    const adeq = descreverAdequacao(dados.atleta[l.atleta], l.posicao, config);
    const fora = adeq.nivel !== 'ok' ? ` <span class="adequacao nivel-${adeq.nivel}">${esc(t(`fit.${adeq.nivel}`, { position: posicao(l.posicao) }))}</span>` : '';
    return `<li><span class="pos">${esc(posicao(l.posicao))}</span> ${nomeHtml(l.atleta)}${pend}${sub}${fora}</li>`;
  }).join('');
  const opcoesTitular = vagasDaFormacao(m.formacao).map((v) => `<option value="${esc(v.id)}">${esc(posicao(v.posicao))}: ${esc(nomeTexto(m.titulares[v.id]))}</option>`).join('');
  const opcoesReserva = Object.entries(m.reservas).map(([s, id]) => `<option value="${esc(s)}">${esc(posicao(s))}: ${esc(nomeTexto(id))}${susp.has(id) ? ` (${esc(t('suspended_f'))})` : ''}</option>`).join('');
  const aviso = config.suspensao.provisorio
    ? `<p class="nota">${esc(t('provisional_suspension'))}</p>` : '';
  return `${cabecalho(t('match_of', { n: jogo.numero }), `<p class="progresso">${esc(fase(jogo.fase))}</p>`)}
    <section class="confronto">
      <p class="versus"><strong>${esc(traduzirNomeTime(c.nomeTime))}</strong> x <strong>${esc(traduzirNomeTime(jogo.adversaria.nome))}</strong>${marcaAdversaria(c)}</p>
      <p class="arbitra">${esc(t('referee'))}: <strong>${esc(jogo.arbitra.nome)}</strong> <span class="nota">(${esc(t('fictional_name'))})</span><br>
      <span class="perfil perfil-${esc(jogo.arbitra.perfil)}">${esc(t(`perfil_dica.${jogo.arbitra.perfil}`))}</span></p>
    </section>
    ${quizHtml}
    ${respostaRegistrada ? `<button class="botao destaque" data-acao="jogar">${esc(t('play'))}</button>` : ''}
    ${botaoSom()}
    <section>
      <h2>${esc(t('lineup_this_match'))}</h2>
      ${vazias.length ? `<p class="aviso">${esc(t('no_bench_available', { n: 11 - vazias.length }))}</p>` : ''}
      <ul class="lista-time">${escalacao}</ul>
      ${c.suspensas.length ? `<p>${esc(t('suspended', { names: c.suspensas.map(nome).join(', ') }))}</p>` : ''}
      ${aviso}
      <details class="troca"><summary>${esc(t('swap_starter'))}</summary>
        <form id="form-troca" class="pilha">
          <label>${esc(t('starter'))} <select name="vaga">${opcoesTitular}</select></label>
          <label>${esc(t('reserve'))} <select name="setor">${opcoesReserva}</select></label>
          <button type="submit" class="botao secundario">${esc(t('swap'))}</button>
        </form>
      </details>
    </section>
    ${jogo.fase === 'grupos' ? tabelaHtml(c) : ''}`;
}

// ---------------------------------------------------------------------------
// Partida
// ---------------------------------------------------------------------------

function descreverEvento(ev, c, jogo) {
  const minuto = ev.acrescimo ? `${ev.minuto}+${ev.acrescimo}` : ev.minuto;
  if (ev.tipo === 'substituicao') {
    const sai = ev.saiu && dados.atleta[ev.saiu] ? nome(ev.saiu) : ev.nomeSaiu;
    const entra = ev.entrou && dados.atleta[ev.entrou] ? nome(ev.entrou) : ev.nomeEntrou;
    const time = traduzirNomeTime(ev.lado === 0 ? c.nomeTime : jogo.adversaria.nome);
    return `<li class="evento ev-substituicao lado-${ev.lado}"><span class="minuto">${minuto}′</span>
      <span>${esc(t('substitution_record', { out: sai, in: entra }))}</span>
      <span class="sr-only">${esc(t('team_label', { name: time }))}</span></li>`;
  }
  const time = traduzirNomeTime(ev.lado === 0 ? c.nomeTime : jogo.adversaria.nome);
  const quem = ev.jogadora && dados.atleta[ev.jogadora] ? nome(ev.jogadora) : null;
  const icone = {
    gol: '<span class="icone gol" aria-hidden="true">⚽</span>',
    gol_penalti: '<span class="icone gol" aria-hidden="true">⚽</span>',
    penalti_perdido: '<span class="icone perdido" aria-hidden="true">✕</span>',
    amarelo: '<span class="cartao amarelo" aria-hidden="true"></span>',
    segundo_amarelo: '<span class="cartao amarelo" aria-hidden="true"></span><span class="cartao vermelho" aria-hidden="true"></span>',
    vermelho: '<span class="cartao vermelho" aria-hidden="true"></span>'
  }[ev.tipo];
  const placar = ev.placar ? ` <strong>${ev.placar[0]} x ${ev.placar[1]}</strong>` : '';
  return `<li class="evento ev-${ev.tipo} lado-${ev.lado}"><span class="minuto">${minuto}'</span> ${icone} <span>${esc(t(`eventos.${ev.tipo}`))}: ${esc(quem ?? '')}${quem ? ' ' : ''}(${esc(time)})${placar}</span></li>`;
}

function partida() {
  const c = estado.campanha;
  const jogo = c.jogos[c.jogos.length - 1];
  const final = estado.partidaCompleta || !animacoesLigadas();
  const eventos = jogo.eventos.map((ev) => descreverEvento(ev, c, jogo)).join('');
  const pen = jogo.penaltis ? `<section class="penaltis"><h2>${esc(t('penalties'))}</h2><ol>${jogo.penaltis.cobrancas.map((k) => `<li>${esc(traduzirNomeTime(k.lado === 0 ? c.nomeTime : jogo.adversaria.nome))}: ${esc(k.nome ? nomeExibicao(k.nome) : t('kicker'))} ${k.convertido ? `<strong>${esc(t('scored'))}</strong>` : `<strong>${esc(t('missed'))}</strong>`} (${k.placar[0]} x ${k.placar[1]})</li>`).join('')}</ol>
    <p><strong>${esc(t('penalty_score', { a: jogo.penaltis.gols[0], b: jogo.penaltis.gols[1] }))}</strong></p></section>` : '';
  const resultado = jogo.venceu ? t('victory') : jogo.empate ? t('draw') : t('defeat');
  const rotuloFimTempo = (minuto, segundos) => segundos
    ? `${minuto}+${Math.ceil(segundos / 60)}′`
    : `${minuto}′`;
  const acrescimosFinais = final ? `<p class="nota">${esc(t('added_time_summary', {
    first: rotuloFimTempo(45, jogo.acrescimos?.primeiro_tempo_segundos ?? 0),
    second: rotuloFimTempo(90, jogo.acrescimos?.segundo_tempo_segundos ?? 0)
  }))}</p>` : '';
  const proximo = c.situacao === 'em_andamento'
    ? `<button class="botao destaque" data-acao="ir-prejogo">${esc(t('next_match'))}</button>`
    : `<button class="botao destaque" data-acao="ir-fim">${esc(t('campaign_summary'))}</button>`;
  return `${cabecalho(t('match_of', { n: jogo.numero }), `<p class="progresso">${esc(fase(jogo.fase))} · ${esc(t('referee'))} ${esc(jogo.arbitra.nome)} (${esc(t(`profile.${jogo.arbitra.perfil}`))})</p>`)}
    ${final ? '' : '<div id="palco-partida" class="palco-caixa"></div>'}
    <p class="placar" id="placar" aria-live="polite">${final ? `${esc(traduzirNomeTime(c.nomeTime))} <strong>${jogo.placar[0]} x ${jogo.placar[1]}</strong> ${esc(traduzirNomeTime(jogo.adversaria.nome))}` : `${esc(traduzirNomeTime(c.nomeTime))} <strong>0 x 0</strong> ${esc(traduzirNomeTime(jogo.adversaria.nome))}`}</p>
    <p class="relogio" id="relogio">${final ? esc(t('final_whistle')) : "0'"}</p>
    <ol class="eventos" id="eventos" aria-live="polite">${final ? eventos : ''}</ol>
    ${final ? `${pen}<p class="resultado">${resultado}</p>
      <p class="nota">${esc(t('fouls_score', { a: jogo.faltas[0], b: jogo.faltas[1] }))}</p>
      ${acrescimosFinais}
      ${c.situacao === 'em_andamento' && jogo.fase === 'grupos' ? tabelaHtml(c) : ''}
      ${situacaoTexto(c, jogo)}
      ${proximo}` : `<button class="botao secundario" data-acao="pular-partida">${esc(t('pular'))}</button>`}`;
}

function situacaoTexto(c, jogo) {
  if (c.eliminadaNoGrupo) return `<p class="aviso">${esc(t('eliminated_groups'))}</p>`;
  if (jogo.numero === 3 && c.situacao === 'em_andamento') return `<p>${esc(t('qualified_round_of_16'))}</p>`;
  if (c.situacao === 'campea') return `<p class="resultado">${esc(t('champion'))}</p>`;
  return '';
}

function iniciarAnimacaoPartida() {
  if (estado.partidaCompleta || !animacoesLigadas()) return;
  const c = estado.campanha;
  const jogo = c.jogos[c.jogos.length - 1];
  const lista = document.getElementById('eventos');
  const relogio = document.getElementById('relogio');
  const placar = document.getElementById('placar');
  // O canvas ilustra; o texto abaixo dele conta os mesmos lances, para leitores de tela.
  const controle = partidaAnimada(document.getElementById('palco-partida'), jogo, {
    aoMinuto(m) { relogio.textContent = `${m}'`; },
    aoEvento(ev) {
      if (ev.tipo !== 'substituicao') tocar({ gol: 'gol', gol_penalti: 'gol', penalti_perdido: 'perdido' }[ev.tipo] ?? 'cartao');
      lista.insertAdjacentHTML('beforeend', descreverEvento(ev, c, jogo));
      if (ev.placar) placar.innerHTML = `${esc(traduzirNomeTime(c.nomeTime))} <strong>${ev.placar[0]} x ${ev.placar[1]}</strong> ${esc(traduzirNomeTime(jogo.adversaria.nome))}`;
    },
    aoFimTempo() { tocar('apito'); relogio.textContent = jogo.penaltis ? t('penalties') : t('final_whistle'); },
    aoCobranca(k) {
      tocar(k.convertido ? 'sorteio' : 'perdido');
      const time = traduzirNomeTime(k.lado === 0 ? c.nomeTime : jogo.adversaria.nome);
      lista.insertAdjacentHTML('beforeend', `<li class="evento lado-${k.lado}"><span class="minuto">${esc(t('penalties_short'))}</span> <span>${esc(t('penalty_event', { team: time, player: k.nome ? nomeExibicao(k.nome) : t('kicker'), result: k.convertido ? t('scored') : t('missed'), score: `${k.placar[0]} x ${k.placar[1]}` }))}</span></li>`);
    }
  });
  tocar('apito');
  rodarAnimacao(controle, terminarPartida);
}

function terminarPartida() {
  pararAnimacao();
  estado.partidaCompleta = true;
  guardar();
  desenhar();
}

// ---------------------------------------------------------------------------
// Fim da campanha
// ---------------------------------------------------------------------------

function resultadoCampanha(c) {
  const ultimo = c.jogos[c.jogos.length - 1];
  if (c.situacao === 'campea') return t('result_champion');
  if (c.situacao === 'em_andamento') return t('result_in_progress');
  if (c.eliminadaNoGrupo) return t('result_eliminated_groups');
  if (ultimo?.fase === 'final') return t('result_runner_up');
  return t('result_eliminated', { phase: fase(ultimo?.fase ?? 'grupos').toLowerCase() });
}

function textoResumo(c, r) {
  const prototipo = dados.ficticio ? t('share_prototype_fictional') : copa.ficticio ? t('share_prototype_2027') : '';
  const linhas = [t('share_campaign_title', { mode: c.modo === 'copa2027' ? t('modo_copa') : t('modo_lendas'), prototype: prototipo })];
  linhas.push(t('share_result', { result: resultadoCampanha(c), perfect: r.perfeita ? t('share_perfect') : '' }));
  for (const j of c.jogos) {
    linhas.push(t('share_match', {
      n: j.numero, phase: fase(j.fase), team: traduzirNomeTime(c.nomeTime), a: j.placar[0], b: j.placar[1],
      opponent: traduzirNomeTime(j.adversaria.nome),
      penalties: j.penaltis ? ` (${t('penalty_score', { a: j.penaltis.gols[0], b: j.penaltis.gols[1] })})` : ''
    }));
  }
  if (r.artilheiras.length) linhas.push(t('share_top_scorer', { name: nomeExibicao(r.artilheiras[0].nome), n: r.artilheiras[0].gols }));
  linhas.push(t('share_cards', { yellow: r.amarelos, red: r.vermelhos }));
  if (r.maisRigorosa) linhas.push(t('share_referee', { name: r.maisRigorosa.nome, cards: r.maisRigorosa.cartoes, match: r.maisRigorosa.jogo }));
  const m = estado.montagem;
  linhas.push(t('share_lineup', { formation: m.formacao, names: vagasDaFormacao(m.formacao).map((v) => nome(m.titulares[v.id])).join(', ') }));
  return linhas.join('\n');
}

function fim() {
  const c = estado.campanha;
  const r = resumoCampanha(c, dados);
  const campea = c.situacao === 'campea';
  const idiomaQuiz = obterIdioma();
  const revisaoQuiz = c.jogos.filter((jogo) => jogo.quiz).map((jogo) => {
    const pergunta = perguntasQuizPorId.get(jogo.quiz.id);
    if (!pergunta) throw new Error(`Pergunta ausente: ${jogo.quiz.id}`);
    const respostaCorreta = pergunta.alternativas[idiomaQuiz][pergunta.resposta_correta];
    return `<li>
      <p><strong>${esc(t('match_of', { n: jogo.numero }))}:</strong> ${esc(pergunta.enunciado[idiomaQuiz])}</p>
      <p><strong>${esc(t('quiz_correct_answer'))}:</strong> ${esc(respostaCorreta)}</p>
      <p><strong>${esc(t('quiz_explanation'))}:</strong> ${esc(pergunta.explicacao[idiomaQuiz])}</p>
      <p><strong>${esc(t('quiz_source'))}:</strong> <a href="${esc(pergunta.fonte.url)}" rel="noopener" target="_blank">${esc(pergunta.fonte.titulo)}</a></p>
    </li>`;
  }).join('');
  const trofeu = campea ? `<div id="palco-titulo" class="palco-caixa"></div>
    ${animacoesLigadas() && !estado.tituloVisto ? `<button class="botao secundario" id="pular-titulo" data-acao="pular-titulo">${esc(t('pular'))}</button>` : ''}` : '';
  return `${cabecalho(esc(resultadoCampanha(c)), r.perfeita ? `<p class="destaque-texto">${esc(t('campaign_perfect'))}</p>` : '')}
    ${trofeu}
    <section>
      <h2>${esc(t('matches'))}</h2>
      <ol class="jogos">${c.jogos.map((j) => `<li>${esc(fase(j.fase))}: ${esc(traduzirNomeTime(c.nomeTime))} <strong>${j.placar[0]} x ${j.placar[1]}</strong> ${esc(traduzirNomeTime(j.adversaria.nome))}${j.penaltis ? ` (${esc(t('penalty_score', { a: j.penaltis.gols[0], b: j.penaltis.gols[1] }))})` : ''}</li>`).join('')}</ol>
      <h2>${esc(t('team_top_scorers'))}</h2>
      ${r.artilheiras.length ? `<ol>${r.artilheiras.map((a) => `<li>${esc(t(a.gols === 1 ? 'scorer_one' : 'scorer_many', { name: nomeExibicao(a.nome), n: a.gols }))}</li>`).join('')}</ol>` : `<p>${esc(t('no_goals'))}</p>`}
      <h2>${esc(t('discipline'))}</h2>
      <p>${esc(t('team_cards', { yellow: r.amarelos, red: r.vermelhos }))}</p>
      ${r.maisRigorosa ? `<p>${esc(t('strictest_referee'))}: <strong>${esc(r.maisRigorosa.nome)}</strong> (${esc(t(`profile.${r.maisRigorosa.perfil}`))}), ${esc(t('cards_in_match', { cards: r.maisRigorosa.cartoes, match: r.maisRigorosa.jogo }))}</p>` : ''}
      <p>${esc(t('goals_for_against', { for: r.golsPro, against: r.golsContra }))}</p>
    </section>
    ${revisaoQuiz ? `<section class="quiz-resumo"><h2>${esc(t('quiz_review_title'))}</h2><ol>${revisaoQuiz}</ol></section>` : ''}
    <label class="pilha">${esc(t('share_summary_text'))}
      <textarea id="resumo-texto" rows="8" readonly>${esc(textoResumo(c, r))}</textarea>
    </label>
    <button class="botao secundario" data-acao="copiar">${esc(t('copy_summary'))}</button>
    <p id="copiado" class="nota" aria-live="polite"></p>
    <section class="compartilhar">
      <h2>${esc(t('share_image'))}</h2>
      <p class="nota">${esc(t('image_local'))}</p>
      <button class="botao secundario" data-acao="gerar-imagem">${esc(t('generate_image'))}</button>
      <div id="area-imagem" aria-live="polite"></div>
    </section>
    <button class="botao destaque" data-acao="novo-jogo">${esc(t('play_again'))}</button>`;
}

function iniciarTitulo() {
  const el = document.getElementById('palco-titulo');
  if (!el) return;
  if (!animacoesLigadas() || estado.tituloVisto) { animarTitulo(el, false); return; }
  estado.tituloVisto = true;
  tocar('titulo');
  rodarAnimacao(animarTitulo(el, true), () => document.getElementById('pular-titulo')?.remove());
}

/** Dados da campanha para a imagem de compartilhamento. */
function infoCartao(c, r) {
  const nomeFase = (j) => (j.fase === 'grupos' ? t('group_match', { ordinal: j.numero }) : fase(j.fase));
  const m = estado.montagem;
  return {
    cenario: c.modo === 'copa2027' ? t('what_if') : t('modo_lendas'),
    resultado: resultadoCampanha(c),
    perfeita: r.perfeita,
    jogos: c.jogos.map((j) => ({ fase: nomeFase(j), placar: j.placar, adversaria: traduzirNomeTime(j.adversaria.nome), penaltis: j.penaltis?.gols, venceu: j.venceu, empate: j.empate })),
    artilheira: r.artilheiras.length ? t('top_scorer_value', { name: nomeExibicao(r.artilheiras[0].nome), n: r.artilheiras[0].gols }) : t('no_goals'),
    cartoes: t('card_counts', { yellow: r.amarelos, red: r.vermelhos }),
    arbitra: r.maisRigorosa ? t('strictest_referee_value', { name: r.maisRigorosa.nome, cards: r.maisRigorosa.cartoes }) : '',
    formacao: m.formacao,
    escalacao: vagasDaFormacao(m.formacao).map((v) => nome(m.titulares[v.id])),
    aviso: t('aviso_nao_oficial'),
    textos: {
      perfect: t('campaign_perfect').toUpperCase(),
      matches: t('matches').toUpperCase(),
      topScorer: t('team_top_scorers').toUpperCase(),
      cards: t('share_cards_label').toUpperCase(),
      strictestReferee: t('strictest_referee').toUpperCase(),
      lineup: t('lineup_label').toUpperCase(),
      penaltyAbbr: t('penalties_short')
    }
  };
}

// ---------------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------------

function novoEstado(modo) {
  return {
    versao: 1,
    tela: 'config',
    modo,
    formacao: '4-4-2',
    estilo: 'equilibrado',
    dificuldade: DIFICULDADE_FIXA,
    escolha: 'eu',
    passoConfig: 0,
    animacoes: estado?.animacoes ?? !reduzirMovimento,
    montagem: null,
    campanha: null
  };
}

const acoes = {
  modo(v) { rng = criarRng(sementeAleatoria()); estado = novoEstado(v); ir('config'); },
  animacoes() {
    const ligar = !animacoesLigadas();
    estado = estado ?? { tela: 'abertura' };
    estado.animacoes = ligar;
    desenhar();
  },
  'voltar-abertura'() { ir('abertura'); },
  'config-opcao'(v) {
    const i = estado.passoConfig ?? 0;
    const passo = PASSOS_CONFIG[i];
    if (!opcoesDoPasso(passo).some(([valor]) => valor === v)) return desenhar();
    estado[passo] = v;
    if (i < PASSOS_CONFIG.length - 1) { estado.passoConfig = i + 1; ir('config'); return; }
    estado.montagem = criarMontagem(estado.formacao);
    // Modo preguiça: o jogo escolhe ao acaso uma das 4 sorteadas em cada vaga
    // e a pessoa vai direto para o time completo.
    if (estado.escolha === 'preguica') montarAoAcaso(dados, estado.montagem, rng);
    ir('montagem');
  },
  'config-voltar'() {
    const i = estado.passoConfig ?? 0;
    if (i === 0) { ir('abertura'); return; }
    estado.passoConfig = i - 1;
    ir('config');
  },
  escolher(id) { escolherAtleta(dados, estado.montagem, id); ir('montagem'); },
  'auto-reservas'() { escalarReservasAutomaticamente(dados, estado.montagem, rng); ir('montagem'); },
  'iniciar-campanha'() {
    estado.campanha = iniciarCampanha({
      modo: estado.modo, dificuldade: DIFICULDADE_FIXA, estilo: estado.estilo,
      montagem: estado.montagem, dados, copa, config, rng
    });
    estado.vagaRevelada = false;
    ir('vaga');
  },
  'pular-roleta'() { revelarVaga(); },
  'pular-embaralhar'() { pararAnimacao(); mostrarSorteadas(); },
  'ir-prejogo'() { ir(estado.campanha.situacao === 'em_andamento' ? 'prejogo' : 'fim'); },
  jogar() {
    if (estado.campanha.jogoAtual?.quiz?.correta == null) return;
    jogarJogoAtual(estado.campanha, estado.montagem, dados, config, rng);
    estado.partidaCompleta = false;
    ir('partida');
  },
  'pular-partida'() { terminarPartida(); },
  'ir-fim'() { ir('fim'); },
  async copiar() {
    const txt = document.getElementById('resumo-texto').value;
    try { await navigator.clipboard.writeText(txt); document.getElementById('copiado').textContent = t('copied'); } catch {
      document.getElementById('resumo-texto').select();
      document.getElementById('copiado').textContent = t('copy_manually');
    }
  },
  'novo-jogo'() { apagar(); estado = { tela: 'abertura', animacoes: estado.animacoes }; guardar(); desenhar(); },
  som() {
    ligarSom(!somLigado());
    guardar();
    tocar('apito');
    // Troca só o botão, para não reiniciar a tela (e as animações) inteira.
    document.querySelectorAll('[data-acao="som"]').forEach((b) => {
      b.setAttribute('aria-pressed', String(somLigado()));
      b.textContent = somLigado() ? t('som_on') : t('som_off');
    });
  },
  'pular-titulo'() {
    pararAnimacao();
    const el = document.getElementById('palco-titulo');
    if (el) animarTitulo(el, false);
    document.getElementById('pular-titulo')?.remove();
  },
  async 'gerar-imagem'() {
    const c = estado.campanha;
    const area = document.getElementById('area-imagem');
    const info = infoCartao(c, resumoCampanha(c, dados));
    let blob;
    try { blob = await canvasParaBlob(desenharCartao(info)); } catch {
      area.innerHTML = `<p class="aviso">${esc(t('image_error'))}</p>`;
      return;
    }
    if (imagemResumo) URL.revokeObjectURL(imagemResumo.url);
    imagemResumo = { blob, url: URL.createObjectURL(blob) };
    const alt = t('share_image_alt', {
      result: info.resultado,
      matches: info.jogos.map((j) => `${j.fase}: ${j.placar[0]} x ${j.placar[1]} ${t('versus')} ${j.adversaria}`).join('; ')
    });
    const podeCompartilhar = Boolean(navigator.canShare) && typeof File === 'function';
    area.innerHTML = `<img class="imagem-resumo" src="${imagemResumo.url}" alt="${esc(alt)}">
      ${podeCompartilhar ? `<button class="botao destaque" data-acao="compartilhar-imagem">${esc(t('share_image_button'))}</button>` : ''}
      <a class="botao secundario" href="${imagemResumo.url}" download="elas-em-campo.png">${esc(t('download_image'))}</a>`;
  },
  async 'compartilhar-imagem'() {
    if (!imagemResumo) return;
    const ok = await compartilharArquivo(imagemResumo.blob, document.getElementById('resumo-texto')?.value ?? '');
    if (!ok) document.getElementById('copiado').textContent = t('share_failed');
  }
};

app.addEventListener('click', (e) => {
  const alvo = e.target.closest('[data-acao]');
  if (!alvo) return;
  const fn = acoes[alvo.dataset.acao];
  if (!fn) return;
  retomarAudio();
  // Toque duplo ou tela desatualizada: em vez de travar, redesenha a tela atual.
  try { fn(alvo.dataset.valor); } catch (erro) { console.warn(erro); desenhar(); }
});

app.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  if (e.target.id === 'form-quiz') {
    const jogo = estado.campanha.jogoAtual;
    const pergunta = perguntasQuizPorId.get(jogo?.quiz?.id);
    const resposta = f.get('resposta');
    if (!jogo || !pergunta || typeof resposta !== 'string') {
      e.target.reportValidity();
      return;
    }
    registrarResposta(estado.campanha, pergunta, Number(resposta));
    desenhar();
    return;
  }
  if (e.target.id === 'form-troca') {
    trocarTitularReserva(estado.montagem, f.get('vaga'), f.get('setor'));
    ir('prejogo');
  }
});

app.addEventListener('change', (e) => {
  const seletor = e.target.closest('[data-idioma]');
  if (!seletor) return;
  definirIdioma(seletor.value);
  guardar();
  desenhar(false);
  document.querySelector('[data-idioma]')?.focus();
});

// ---------------------------------------------------------------------------
// Início
// ---------------------------------------------------------------------------

async function lerJson(caminho) {
  const r = await fetch(caminho);
  if (!r.ok) throw new Error(t('could_not_load_file', { path: caminho }));
  return r.json();
}

async function iniciar() {
  const salvo = preferencias;
  try {
    const [cfg, exib, atletas, selecoes, cp, idades, quiz] = await Promise.all([
      lerJson('config/motor.json'), lerJson('config/exibicao.json'),
      lerJson('data/atletas.json'), lerJson('data/selecoes.json'), lerJson('data/copa2027.json'),
      lerJson('data/idades.json').catch(() => null), lerJson('data/quiz.json')
    ]);
    config = cfg;
    copa = cp;
    idadesDaCopa = idades;
    configurarNomes(exib);
    dados = indexarDados(atletas, selecoes, config, idades?.por_id);
    validarPerguntas(quiz.registros);
    perguntasQuiz = quiz.registros;
    perguntasQuizPorId = new Map(perguntasQuiz.map((pergunta) => [pergunta.id, pergunta]));
    // Aviso de protótipo: antes era uma faixa verde no alto de todas as telas;
    // a pedido do Marcus (16/12/2026, "atrapalhando a jogatina") virou uma nota
    // discreta só na abertura.
    if (dados.ficticio || copa.ficticio || copa.provisorio) {
      avisoPrototipo = dados.ficticio ? 'aviso_ficticio' : (copa.ficticio ? 'aviso_copa_teste' : 'aviso_copa_provisorio');
    }
    await carregarFonte();
    rng = criarRng(sementeAleatoria());
    ligarSom(salvo?.som ?? false);   // começa sem som; só liga se a pessoa ligou antes
    estado = { tela: 'abertura', animacoes: salvo?.animacoes ?? !reduzirMovimento };
    desenhar();
  } catch (err) {
    atualizarDocumento();
    app.innerHTML = `<p class="aviso">${esc(t('load_error', { message: err.message }))}</p>`;
  }
}

iniciar();

