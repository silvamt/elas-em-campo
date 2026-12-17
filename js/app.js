import { minutosDaSelecao } from './participacao.js';
// Interface do protótipo (etapa 1): telas simples, mobile first, sem o visual final.
// Toda a lógica de jogo fica nos módulos (escalacao, motor, campanha); aqui só
// desenhamos as telas e reagimos aos toques.

import { criarRng, sementeAleatoria } from './aleatorio.js';
import { indexarDados, fichaAtleta } from './dados.js';
import { descreverAdequacao } from './motor.js';
import {
  FORMACOES, NOMES_POSICAO, criarMontagem, etapaMontagem, opcoesDoSorteio, proximaVaga, garantirSorteio as garantirSorteioMontagem,
  vagasDaFormacao, escolherAtleta, escalarReservasAutomaticamente, montarAoAcaso,
  escalacaoDoJogo, trocarTitularReserva
} from './escalacao.js';
import {
  iniciarCampanha, prepararProximoJogo, jogarJogoAtual, resumoCampanha, tabelaGrupo,
  NOMES_FASE
} from './campanha.js';
import { salvar, carregar, apagar } from './estado.js';
import { configurarNomes, nomeExibicao } from './nomes.js';
import { t } from './textos.js';
import { carregarFonte, embaralhar, roleta, sorteioGrupo, partidaAnimada, titulo as animarTitulo } from './animacoes.js';
import { somLigado, ligarSom, retomarAudio, tocar } from './sons.js';
import { desenharCartao, canvasParaBlob, compartilharArquivo } from './compartilhar.js';

const app = document.getElementById('app');
let config, copa, dados, rng;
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
const origem = (id) => { const e = dados.elencos[dados.atleta[id].elenco]; return `(${e.nome}, ${e.edicao})`; };
// Nome + origem em HTML, com a origem num tom mais suave para caber no celular.
const nomeHtml = (id, { mostrarIdade = false } = {}) => {
  const idade = mostrarIdade ? idadesDaCopa?.por_id?.[id] : null;
  let linha = origem(id);
  if (Number.isInteger(idade)) {
    const { nome: pais, edicao } = dados.elencos[dados.atleta[id].elenco];
    // Espaços inseparáveis mantêm o ano e a idade juntos em cards estreitos.
    linha = `${pais} · ${edicao}\u00a0·\u00a0${idade}\u00a0anos`;
  }
  return `${esc(nome(id))} <span class="origem">${esc(linha)}</span>`;
};
// Nome + origem em texto puro (para <option>, que não aceita HTML).
const nomeTexto = (id) => `${nome(id)} ${origem(id)}`;
const valor = (v) => (v == null ? 'sem dado' : v);
const chavesConfig = (obj) => Object.keys(obj).filter((k) => !k.startsWith('_'));

// Só as preferências de animação e de som ficam no aparelho: não há mais
// "continuar de onde parei" (decisão do Marcus, 16/12/2026).
function guardar() {
  salvar({ animacoes: estado.animacoes, som: somLigado() });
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
  return dados.ficticio ? ' <span class="selo-ficticio">fictício</span>' : '';
}

/** Selo da adversária: na Copa 2027 depende de copa2027.json (ainda de teste). */
function marcaAdversaria(c) {
  if (c.modo !== 'copa2027') return marcaFicticio();
  return copa.ficticio ? ' <span class="selo-ficticio">teste</span>' : '';
}

function cabecalho(titulo, extra = '', { mostrarMarca = true } = {}) {
  return `<header class="topo">
    ${mostrarMarca ? `<p class="marca">${esc(t('titulo'))}</p>` : ''}
    <h1 tabindex="-1" id="titulo-tela">${titulo}</h1>
    ${extra}
  </header>`;
}

function desenhar() {
  const telas = { abertura, config: telaConfig, montagem, vaga: telaVaga, prejogo, partida, fim };
  app.innerHTML = (telas[estado.tela] ?? abertura)();
  const h1 = document.getElementById('titulo-tela');
  if (h1) h1.focus({ preventScroll: false });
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
  // cada visita começa na abertura. O aparelho só guarda a preferência de animação.
  return `${cabecalho(esc(t('titulo')), `<p>${esc(t('subtitulo'))}</p>`, { mostrarMarca: false })}
  <section class="modos" aria-label="Escolha o modo">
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
  ${avisoPrototipo ? `<p class="nota">${esc(avisoPrototipo)}</p>` : ''}`;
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

const PLURAL_SETOR = { GOL: ['goleira', 'goleiras'], LAT: ['lateral', 'laterais'], ZAG: ['zagueira', 'zagueiras'], MEI: ['meio-campista', 'meio-campistas'], ATA: ['atacante', 'atacantes'] };

function descreverFormacao(f) {
  return Object.entries(FORMACOES[f]).map(([s, n]) => `${n} ${PLURAL_SETOR[s][n > 1 ? 1 : 0]}`).join(', ');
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
  return `${cabecalho('Configure seu time', `<p class="progresso" aria-live="polite">Passo ${i + 1} de ${PASSOS_CONFIG.length}</p>`)}
  <h2>${esc(t(passo))}</h2>
  <section class="modos" aria-label="${esc(t(passo))}">${botoes}</section>
  <button class="botao secundario" data-acao="config-voltar">Voltar</button>`;
}

// ---------------------------------------------------------------------------
// Montagem do time
// ---------------------------------------------------------------------------

// A escolha de cada atleta é definitiva: não há botão para tirar ninguém
// (pedido do Marcus, 16/12/2026), para não dar para refazer o time até o ideal.
function listaDoTime(m) {
  const linhas = vagasDaFormacao(m.formacao).map((v) => {
    const id = m.titulares[v.id];
    return `<li><span class="pos">${esc(NOMES_POSICAO[v.posicao])}</span> ${id ? nomeHtml(id) : '<em>vaga</em>'}</li>`;
  });
  const reservas = Object.entries(m.reservas).map(([s, id]) => `<li><span class="pos">${esc(NOMES_POSICAO[s])}</span> ${id ? nomeHtml(id) : '<em>a sortear</em>'}</li>`);
  return `<details class="time-atual"><summary>Ver o time até agora</summary>
    <h3>Titulares</h3><ul class="lista-time">${linhas.join('')}</ul>
    <h3>Banco</h3><ul class="lista-time">${reservas.join('')}</ul>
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
    ? `<dt>Idade na abertura da Copa</dt><dd>${idade} anos${typeof fonteIdade === 'string' && fonteIdade.startsWith('https://')
      ? ` (<a href="${esc(fonteIdade)}" rel="noopener" target="_blank">fonte da idade</a>)` : ''}</dd>` : '';
  const premios = f.premios.length ? f.premios.join(', ') : 'nenhum';
  const fontes = f.fontes.length
    ? f.fontes.map(linkFonte).join('<br>')
    : (f.ficticio ? 'dado fictício de teste (sem fonte)' : 'sem fonte');
  return `<dl class="ficha">
    <dt>Posição</dt><dd>${esc(NOMES_POSICAO[f.posicao])}${f.posicoesSecundarias.length ? ` (também ${esc(f.posicoesSecundarias.map((p) => NOMES_POSICAO[p]).join(', '))})` : ''}</dd>
    <dt>Copas no jogo</dt><dd>${esc(f.copas.join(', '))}</dd>
    ${idadeHtml}
    <dt>Títulos</dt><dd>${esc(f.titulos.length ? f.titulos.join(', ') : 'nenhum')}</dd>
    <dt>Jogos em ${f.edicao}</dt><dd>${esc(valor(f.jogos))}</dd>
    <dt>Minutos</dt><dd>${esc(valor(f.minutos))}</dd>
    <dt>Gols</dt><dd>${esc(valor(f.gols))}</dd>
    <dt>Assistências</dt><dd>${esc(valor(f.assistencias))}</dd>
    <dt>Amarelos / vermelhos</dt><dd>${esc(valor(f.amarelos))} / ${esc(valor(f.vermelhos))}</dd>
    <dt>Faltas cometidas / sofridas</dt><dd>${esc(valor(f.faltasCometidas))} / ${esc(valor(f.faltasSofridas))}</dd>
    <dt>Prêmios</dt><dd>${esc(premios)}</dd>
    <dt>Curiosidade</dt><dd>${esc(f.curiosidade ?? (f.ficticio ? 'sem curiosidade (atleta fictícia)' : 'sem curiosidade registrada'))}</dd>
    <dt>Fonte</dt><dd>${fontes}</dd>
  </dl>`;
}

function resumoCardEscolha(a) {
  const total = minutosDaSelecao(a, dados.elencos[a.elenco]);
  const gols = a.gols === 1 ? '1 gol' : `${esc(valor(a.gols))} gols`;
  const amarelos = a.amarelos === 1 ? '1 amarelo' : `${esc(valor(a.amarelos))} amarelos`;
  const lances = `${gols} · ${amarelos}`;
  if (total === null) return `${esc(valor(a.jogos))} jogos · ${lances}`;
  return `<span class="minutos-card" aria-label="${a.minutos} de ${total} minutos">${a.minutos}/${total}&nbsp;min</span><br>${lances}`;
}

function montagem() {
  const m = estado.montagem;
  const etapa = etapaMontagem(m);
  if (etapa.tipo === 'completa') {
    const preguica = estado.escolha === 'preguica' ? `<p class="nota">${esc(t('preguica_pronto'))}</p>` : '';
    return `${cabecalho('Time completo!', '<p class="progresso">16 de 16 atletas</p>')}
    ${preguica}
    ${listaDoTime(m).replace('<details class="time-atual">', '<details class="time-atual" open>')}
    <button class="botao destaque" data-acao="iniciar-campanha">Começar a campanha</button>`;
  }
  const progresso = `Titulares ${etapa.titulares.feitas} de ${etapa.titulares.total} · reservas ${etapa.reservas.feitas} de ${etapa.reservas.total}`;
  // Sorteio por vaga: 4 atletas da posição, de países diferentes; o país da
  // escolhida sai dos sorteios seguintes. Ordem alfabética, nunca por força.
  const vaga = proximaVaga(m);
  const opcoes = opcoesDoSorteio(dados, m).sort((x, y) => x.nome_esportivo.localeCompare(y.nome_esportivo, 'pt-BR'));
  const tipoVaga = vaga.tipo === 'titular' ? 'titular' : 'reserva';
  const embaralhando = animacoesLigadas() && estado.embaralhado !== chaveVaga(m);
  const corpo = `<p class="sorteado">Vaga: <strong>${esc(NOMES_POSICAO[vaga.posicao])}</strong> (${tipoVaga})${marcaFicticio()}</p>
    <p class="nota">O país da escolhida sai dos próximos sorteios.</p>
    ${embaralhando ? `<div id="palco-embaralhar" class="palco-caixa"></div>
    <button class="botao secundario" id="pular-embaralhar" data-acao="pular-embaralhar">${esc(t('pular'))}</button>` : ''}
    <ul class="atletas grade" id="lista-sorteadas"${embaralhando ? ' hidden' : ''}>${opcoes.map((a) => `<li class="atleta">
        <p class="atleta-nome">${nomeHtml(a.id, { mostrarIdade: true })}</p>
        <p class="resumo-atleta">${resumoCardEscolha(a)}</p>
        <details><summary>Ficha</summary>${fichaHtml(a.id)}</details>
        <button class="botao escolher" data-acao="escolher" data-valor="${esc(a.id)}">Escolher</button>
      </li>`).join('')}</ul>`;
  const atalho = etapa.titulares.feitas === etapa.titulares.total
    ? '<button class="botao secundario" data-acao="auto-reservas">Escalar reservas automaticamente</button>' : '';
  return `${cabecalho('Monte seu time', `<p class="progresso" aria-live="polite">${esc(progresso)}</p>`)}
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
  return `<ul class="grupo">${c.grupo.times.map((x) => `<li>${x.usuario ? `<strong>${esc(c.nomeTime)}</strong>` : esc(x.nome)}</li>`).join('')}</ul>`;
}

function telaVaga() {
  const c = estado.campanha;
  if (c.modo === 'copa2027') {
    const revelado = estado.vagaRevelada;
    return `${cabecalho('Sorteio da vaga', '<p>Seu time ocupa uma das três vagas da repescagem intercontinental.</p>')}
      ${copa.ficticio ? '<p class="aviso">Grupos, repescagem e ranking de TESTE, inventados. Os dados oficiais da FIFA para 2027 ainda vão entrar.</p>' : ''}
      <div id="roleta" class="roleta palco-caixa" aria-live="polite">${revelado ? esc(`${c.vaga.confronto[0]} x ${c.vaga.confronto[1]}`) : 'Sorteando...'}</div>
      <div id="revelacao" ${revelado ? '' : 'hidden'}>
        <p class="pergunta">E se o seu time tivesse ficado com essa vaga?</p>
        <p>Seu time entra no lugar da vencedora de <strong>${esc(c.vaga.confronto.join(' x '))}</strong>, no <strong>Grupo ${esc(c.vaga.grupo)}</strong>. É só um cenário: a seleção real não é eliminada.</p>
        ${listaGrupo(c)}
        <button class="botao destaque" data-acao="ir-prejogo">Ir para o primeiro jogo</button>
      </div>
      ${revelado ? '' : `<button class="botao secundario" data-acao="pular-roleta">${esc(t('pular'))}</button>`}`;
  }
  // Torneio das Lendas: as três adversárias aparecem uma a uma.
  const revelado = estado.vagaRevelada;
  return `${cabecalho('Seu grupo', '<p>Três seleções históricas completas, sorteadas. Nenhuma tem atleta do seu time.</p>')}
    <div id="roleta" class="roleta palco-caixa" aria-live="polite" ${revelado ? 'hidden' : ''}>Sorteando...</div>
    <div id="revelacao" ${revelado ? '' : 'hidden'}>
      ${listaGrupo(c)}
      <button class="botao destaque" data-acao="ir-prejogo">Ir para o primeiro jogo</button>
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
    const finais = adversarias.map((x) => x.nome);
    // Nomes que piscam antes de parar: outras seleções históricas (só ilustração).
    const outras = dados.listaElencos.map((e) => `${e.nome} ${e.edicao}`).filter((n) => !finais.includes(n));
    const candidatas = outras.sort(() => Math.random() - 0.5).slice(0, 12);
    rodarAnimacao(sorteioGrupo(el, finais, candidatas), () => { tocar('sorteio'); revelarVaga(); });
    return;
  }
  const opcoes = copa.repescagem.map((r) => `${r.confronto[0]} x ${r.confronto[1]}`);
  const escolhida = Math.max(0, opcoes.indexOf(`${c.vaga.confronto[0]} x ${c.vaga.confronto[1]}`));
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
    <caption>Grupo ${esc(c.grupo.letra)}</caption>
    <thead><tr><th scope="col">Seleção</th><th scope="col"><abbr title="Pontos">P</abbr></th><th scope="col"><abbr title="Jogos">J</abbr></th><th scope="col"><abbr title="Vitórias">V</abbr></th><th scope="col"><abbr title="Empates">E</abbr></th><th scope="col"><abbr title="Derrotas">D</abbr></th><th scope="col"><abbr title="Saldo de gols">SG</abbr></th></tr></thead>
    <tbody>${tab.map((l) => `<tr class="${l.usuario ? 'usuario' : ''}"><th scope="row">${esc(l.usuario ? c.nomeTime : l.nome)}</th><td>${l.pts}</td><td>${l.j}</td><td>${l.v}</td><td>${l.e}</td><td>${l.d}</td><td>${l.gp - l.gc}</td></tr>`).join('')}</tbody>
  </table>`;
}

function prejogo() {
  const c = estado.campanha;
  const jogo = prepararProximoJogo(c, dados, config, rng);
  guardar();
  if (!jogo) return fim();
  const m = estado.montagem;
  const susp = new Set(c.suspensas);
  const { linhas, vazias } = escalacaoDoJogo(m, susp);
  const limite = config.suspensao.amarelos_para_suspensao;
  const escalacao = linhas.map((l) => {
    const pend = (c.amarelos[l.atleta] ?? 0) === limite - 1 ? ' <span class="pendurada">pendurada</span>' : '';
    const sub = l.substituiu ? ` <span class="nota">(entra no lugar de ${esc(nome(l.substituiu))}, suspensa)</span>` : '';
    const adeq = descreverAdequacao(dados.atleta[l.atleta], l.posicao, config);
    const fora = adeq.nivel !== 'ok' ? ` <span class="adequacao nivel-${adeq.nivel}">${esc(adeq.texto)}</span>` : '';
    return `<li><span class="pos">${esc(NOMES_POSICAO[l.posicao])}</span> ${nomeHtml(l.atleta)}${pend}${sub}${fora}</li>`;
  }).join('');
  const opcoesTitular = vagasDaFormacao(m.formacao).map((v) => `<option value="${esc(v.id)}">${esc(NOMES_POSICAO[v.posicao])}: ${esc(nomeTexto(m.titulares[v.id]))}</option>`).join('');
  const opcoesReserva = Object.entries(m.reservas).map(([s, id]) => `<option value="${esc(s)}">${esc(NOMES_POSICAO[s])}: ${esc(nomeTexto(id))}${susp.has(id) ? ' (suspensa)' : ''}</option>`).join('');
  const aviso = config.suspensao.provisorio
    ? '<p class="nota">Regra de suspensão provisória: vermelho suspende 1 jogo; 2 amarelos suspendem. A regra oficial ainda será conferida no regulamento.</p>' : '';
  return `${cabecalho(`Jogo ${jogo.numero} de 7`, `<p class="progresso">${esc(NOMES_FASE[jogo.fase])}</p>`)}
    <section class="confronto">
      <p class="versus"><strong>${esc(c.nomeTime)}</strong> x <strong>${esc(jogo.adversaria.nome)}</strong>${marcaAdversaria(c)}</p>
      <p class="arbitra">Árbitra: <strong>${esc(jogo.arbitra.nome)}</strong> <span class="nota">(nome inventado)</span><br>
      <span class="perfil perfil-${esc(jogo.arbitra.perfil)}">${esc(t(`perfil_dica.${jogo.arbitra.perfil}`))}</span></p>
    </section>
    <button class="botao destaque" data-acao="jogar">Jogar</button>
    ${botaoSom()}
    <section>
      <h2>Escalação deste jogo</h2>
      ${vazias.length ? `<p class="aviso">Sem reserva disponível: o time joga com ${11 - vazias.length}.</p>` : ''}
      <ul class="lista-time">${escalacao}</ul>
      ${c.suspensas.length ? `<p>Suspensas: ${esc(c.suspensas.map(nome).join(', '))}.</p>` : ''}
      ${aviso}
      <details class="troca"><summary>Trocar uma titular por uma reserva</summary>
        <form id="form-troca" class="pilha">
          <label>Titular <select name="vaga">${opcoesTitular}</select></label>
          <label>Reserva <select name="setor">${opcoesReserva}</select></label>
          <button type="submit" class="botao secundario">Trocar</button>
        </form>
      </details>
    </section>
    ${jogo.fase === 'grupos' ? tabelaHtml(c) : ''}`;
}

// ---------------------------------------------------------------------------
// Partida
// ---------------------------------------------------------------------------

function descreverEvento(ev, c, jogo) {
  if (ev.tipo === 'substituicao') {
    const sai = ev.saiu && dados.atleta[ev.saiu] ? nome(ev.saiu) : ev.nomeSaiu;
    const entra = ev.entrou && dados.atleta[ev.entrou] ? nome(ev.entrou) : ev.nomeEntrou;
    const time = ev.lado === 0 ? c.nomeTime : jogo.adversaria.nome;
    return `<li class="evento ev-substituicao lado-${ev.lado}"><span class="minuto">${ev.minuto}′</span>
      <span>Sai <strong>${esc(sai)}</strong>, entra <strong>${esc(entra)}</strong></span>
      <span class="sr-only">Time: ${esc(time)}</span></li>`;
  }
  const time = ev.lado === 0 ? c.nomeTime : jogo.adversaria.nome;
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
  return `<li class="evento ev-${ev.tipo} lado-${ev.lado}"><span class="minuto">${ev.minuto}'</span> ${icone} <span>${esc(t(`eventos.${ev.tipo}`))}: ${esc(quem ?? '')}${quem ? ' ' : ''}(${esc(time)})${placar}</span></li>`;
}

function partida() {
  const c = estado.campanha;
  const jogo = c.jogos[c.jogos.length - 1];
  const final = estado.partidaCompleta || !animacoesLigadas();
  const eventos = jogo.eventos.map((ev) => descreverEvento(ev, c, jogo)).join('');
  const pen = jogo.penaltis ? `<section class="penaltis"><h2>Disputa de pênaltis</h2><ol>${jogo.penaltis.cobrancas.map((k) => `<li>${esc(k.lado === 0 ? c.nomeTime : jogo.adversaria.nome)}: ${esc(k.nome ? nomeExibicao(k.nome) : 'cobradora')} ${k.convertido ? '<strong>converteu</strong>' : '<strong>perdeu</strong>'} (${k.placar[0]} x ${k.placar[1]})</li>`).join('')}</ol>
    <p><strong>Pênaltis: ${jogo.penaltis.gols[0]} x ${jogo.penaltis.gols[1]}</strong></p></section>` : '';
  const resultado = jogo.venceu ? 'Vitória!' : jogo.empate ? 'Empate' : 'Derrota';
  const proximo = c.situacao === 'em_andamento'
    ? '<button class="botao destaque" data-acao="ir-prejogo">Próximo jogo</button>'
    : '<button class="botao destaque" data-acao="ir-fim">Ver resumo da campanha</button>';
  return `${cabecalho(`Jogo ${jogo.numero} de 7`, `<p class="progresso">${esc(NOMES_FASE[jogo.fase])} · árbitra ${esc(jogo.arbitra.nome)} (${esc(jogo.arbitra.perfil)})</p>`)}
    ${final ? '' : '<div id="palco-partida" class="palco-caixa"></div>'}
    <p class="placar" id="placar" aria-live="polite">${final ? `${esc(c.nomeTime)} <strong>${jogo.placar[0]} x ${jogo.placar[1]}</strong> ${esc(jogo.adversaria.nome)}` : `${esc(c.nomeTime)} <strong>0 x 0</strong> ${esc(jogo.adversaria.nome)}`}</p>
    <p class="relogio" id="relogio">${final ? 'Fim de jogo' : "0'"}</p>
    <ol class="eventos" id="eventos" aria-live="polite">${final ? eventos : ''}</ol>
    ${final ? `${pen}<p class="resultado">${resultado}</p>
      <p class="nota">Faltas: ${jogo.faltas[0]} x ${jogo.faltas[1]}</p>
      ${c.situacao === 'em_andamento' && jogo.fase === 'grupos' ? tabelaHtml(c) : ''}
      ${situacaoTexto(c, jogo)}
      ${proximo}` : `<button class="botao secundario" data-acao="pular-partida">${esc(t('pular'))}</button>`}`;
}

function situacaoTexto(c, jogo) {
  if (c.eliminadaNoGrupo) return '<p class="aviso">Seu time não passou da fase de grupos.</p>';
  if (jogo.numero === 3 && c.situacao === 'em_andamento') return '<p>Classificada para as oitavas de final!</p>';
  if (c.situacao === 'campea') return '<p class="resultado">Campeã!</p>';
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
      if (ev.placar) placar.innerHTML = `${esc(c.nomeTime)} <strong>${ev.placar[0]} x ${ev.placar[1]}</strong> ${esc(jogo.adversaria.nome)}`;
    },
    aoFimTempo() { tocar('apito'); relogio.textContent = jogo.penaltis ? 'Disputa de pênaltis' : 'Fim de jogo'; },
    aoCobranca(k) {
      tocar(k.convertido ? 'sorteio' : 'perdido');
      const time = k.lado === 0 ? c.nomeTime : jogo.adversaria.nome;
      lista.insertAdjacentHTML('beforeend', `<li class="evento lado-${k.lado}"><span class="minuto">pên.</span> <span>${esc(time)}: ${esc(k.nome ? nomeExibicao(k.nome) : 'cobradora')} ${k.convertido ? 'converteu' : 'perdeu'} (${k.placar[0]} x ${k.placar[1]})</span></li>`);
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

function textoResumo(c, r) {
  const linhas = [`Elas em Campo — ${c.modo === 'copa2027' ? 'Copa 2027' : 'Torneio das Lendas'}${dados.ficticio ? ' (protótipo, dados fictícios)' : (copa.ficticio ? ' (protótipo, grupos de 2027 de teste)' : '')}`];
  linhas.push(`Resultado: ${r.resultado}${r.perfeita ? ' — CAMPANHA PERFEITA!' : ''}`);
  for (const j of c.jogos) {
    linhas.push(`Jogo ${j.numero} (${NOMES_FASE[j.fase]}): ${c.nomeTime} ${j.placar[0]} x ${j.placar[1]} ${j.adversaria.nome}${j.penaltis ? ` (pênaltis ${j.penaltis.gols[0]} x ${j.penaltis.gols[1]})` : ''}`);
  }
  if (r.artilheiras.length) linhas.push(`Artilheira: ${nomeExibicao(r.artilheiras[0].nome)} (${r.artilheiras[0].gols} gols)`);
  linhas.push(`Cartões: ${r.amarelos} amarelos, ${r.vermelhos} vermelhos`);
  if (r.maisRigorosa) linhas.push(`Árbitra mais rigorosa: ${r.maisRigorosa.nome} (${r.maisRigorosa.cartoes} cartões no jogo ${r.maisRigorosa.jogo})`);
  const m = estado.montagem;
  linhas.push(`Escalação (${m.formacao}): ${vagasDaFormacao(m.formacao).map((v) => nome(m.titulares[v.id])).join(', ')}`);
  return linhas.join('\n');
}

function fim() {
  const c = estado.campanha;
  const r = resumoCampanha(c, dados);
  const campea = c.situacao === 'campea';
  const trofeu = campea ? `<div id="palco-titulo" class="palco-caixa"></div>
    ${animacoesLigadas() && !estado.tituloVisto ? `<button class="botao secundario" id="pular-titulo" data-acao="pular-titulo">${esc(t('pular'))}</button>` : ''}` : '';
  return `${cabecalho(esc(r.resultado), r.perfeita ? '<p class="destaque-texto">Campanha perfeita: 7 vitórias!</p>' : '')}
    ${trofeu}
    <section>
      <h2>Jogos</h2>
      <ol class="jogos">${c.jogos.map((j) => `<li>${esc(NOMES_FASE[j.fase])}: ${esc(c.nomeTime)} <strong>${j.placar[0]} x ${j.placar[1]}</strong> ${esc(j.adversaria.nome)}${j.penaltis ? ` (pênaltis ${j.penaltis.gols[0]} x ${j.penaltis.gols[1]})` : ''}</li>`).join('')}</ol>
      <h2>Artilheiras do time</h2>
      ${r.artilheiras.length ? `<ol>${r.artilheiras.map((a) => `<li>${esc(nomeExibicao(a.nome))}: ${a.gols} gol${a.gols > 1 ? 's' : ''}</li>`).join('')}</ol>` : '<p>Nenhum gol.</p>'}
      <h2>Disciplina</h2>
      <p>${r.amarelos} amarelos e ${r.vermelhos} vermelhos para o seu time.</p>
      ${r.maisRigorosa ? `<p>Árbitra mais rigorosa: <strong>${esc(r.maisRigorosa.nome)}</strong> (${esc(r.maisRigorosa.perfil)}), ${r.maisRigorosa.cartoes} cartões no jogo ${r.maisRigorosa.jogo}.</p>` : ''}
      <p>Gols: ${r.golsPro} pró, ${r.golsContra} contra.</p>
    </section>
    <label class="pilha">Resumo para compartilhar (texto)
      <textarea id="resumo-texto" rows="8" readonly>${esc(textoResumo(c, r))}</textarea>
    </label>
    <button class="botao secundario" data-acao="copiar">Copiar resumo</button>
    <p id="copiado" class="nota" aria-live="polite"></p>
    <section class="compartilhar">
      <h2>Imagem para compartilhar</h2>
      <p class="nota">A imagem é feita aqui no seu aparelho, sem fotos, e nada é enviado para servidor.</p>
      <button class="botao secundario" data-acao="gerar-imagem">Gerar imagem</button>
      <div id="area-imagem" aria-live="polite"></div>
    </section>
    <button class="botao destaque" data-acao="novo-jogo">Jogar de novo</button>`;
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
  const fase = (j) => (j.fase === 'grupos' ? `Grupo, ${j.numero}º` : { oitavas: 'Oitavas', quartas: 'Quartas', semifinal: 'Semifinal', final: 'Final' }[j.fase]);
  const m = estado.montagem;
  return {
    cenario: c.modo === 'copa2027' ? 'E se o seu time tivesse ficado com a vaga?' : 'Torneio das Lendas',
    resultado: r.resultado,
    perfeita: r.perfeita,
    jogos: c.jogos.map((j) => ({ fase: fase(j), placar: j.placar, adversaria: j.adversaria.nome, penaltis: j.penaltis?.gols, venceu: j.venceu, empate: j.empate })),
    artilheira: r.artilheiras.length ? `${nomeExibicao(r.artilheiras[0].nome)}, ${r.artilheiras[0].gols} gol${r.artilheiras[0].gols > 1 ? 's' : ''}` : 'Nenhum gol',
    cartoes: `${r.amarelos} amarelos e ${r.vermelhos} vermelhos`,
    arbitra: r.maisRigorosa ? `${r.maisRigorosa.nome} (nome inventado), ${r.maisRigorosa.cartoes} cartões` : '',
    formacao: m.formacao,
    escalacao: vagasDaFormacao(m.formacao).map((v) => nome(m.titulares[v.id])),
    aviso: 'Jogo sem fins comerciais. Não é um produto oficial.'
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
    jogarJogoAtual(estado.campanha, estado.montagem, dados, config, rng);
    estado.partidaCompleta = false;
    ir('partida');
  },
  'pular-partida'() { terminarPartida(); },
  'ir-fim'() { ir('fim'); },
  async copiar() {
    const txt = document.getElementById('resumo-texto').value;
    try { await navigator.clipboard.writeText(txt); document.getElementById('copiado').textContent = 'Resumo copiado.'; } catch {
      document.getElementById('resumo-texto').select();
      document.getElementById('copiado').textContent = 'Selecione o texto e copie.';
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
      area.innerHTML = '<p class="aviso">Não consegui gerar a imagem neste navegador. O resumo em texto continua acima.</p>';
      return;
    }
    if (imagemResumo) URL.revokeObjectURL(imagemResumo.url);
    imagemResumo = { blob, url: URL.createObjectURL(blob) };
    const alt = `Resumo da campanha: ${info.resultado}. ${info.jogos.map((j) => `${j.fase}: ${j.placar[0]} x ${j.placar[1]} contra ${j.adversaria}`).join('; ')}.`;
    const podeCompartilhar = Boolean(navigator.canShare) && typeof File === 'function';
    area.innerHTML = `<img class="imagem-resumo" src="${imagemResumo.url}" alt="${esc(alt)}">
      ${podeCompartilhar ? '<button class="botao destaque" data-acao="compartilhar-imagem">Compartilhar imagem</button>' : ''}
      <a class="botao secundario" href="${imagemResumo.url}" download="elas-em-campo.png">Baixar imagem</a>`;
  },
  async 'compartilhar-imagem'() {
    if (!imagemResumo) return;
    const ok = await compartilharArquivo(imagemResumo.blob, document.getElementById('resumo-texto')?.value ?? '');
    if (!ok) document.getElementById('copiado').textContent = 'Não deu para abrir o compartilhamento. Use "Baixar imagem".';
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
  if (e.target.id === 'form-troca') {
    trocarTitularReserva(estado.montagem, f.get('vaga'), f.get('setor'));
    ir('prejogo');
  }
});

// ---------------------------------------------------------------------------
// Início
// ---------------------------------------------------------------------------

async function lerJson(caminho) {
  const r = await fetch(caminho);
  if (!r.ok) throw new Error(`Não consegui carregar ${caminho}.`);
  return r.json();
}

async function iniciar() {
  try {
    const [cfg, exib, atletas, selecoes, cp, idades] = await Promise.all([
      lerJson('config/motor.json'), lerJson('config/exibicao.json'),
      lerJson('data/atletas.json'), lerJson('data/selecoes.json'), lerJson('data/copa2027.json'),
      lerJson('data/idades.json').catch(() => null)
    ]);
    config = cfg;
    copa = cp;
    idadesDaCopa = idades;
    configurarNomes(exib);
    dados = indexarDados(atletas, selecoes, config, idades?.por_id);
    // Aviso de protótipo: antes era uma faixa verde no alto de todas as telas;
    // a pedido do Marcus (16/12/2026, "atrapalhando a jogatina") virou uma nota
    // discreta só na abertura.
    if (dados.ficticio || copa.ficticio || copa.provisorio) {
      avisoPrototipo = t(dados.ficticio ? 'aviso_ficticio' : (copa.ficticio ? 'aviso_copa_teste' : 'aviso_copa_provisorio'));
    }
    await carregarFonte();
    rng = criarRng(sementeAleatoria());
    const salvo = carregar();
    ligarSom(salvo?.som ?? false);   // começa sem som; só liga se a pessoa ligou antes
    estado = { tela: 'abertura', animacoes: salvo?.animacoes ?? !reduzirMovimento };
    desenhar();
  } catch (err) {
    app.innerHTML = `<p class="aviso">Erro ao carregar o jogo: ${esc(err.message)}. Abra por um servidor local (veja o README).</p>`;
  }
}

iniciar();

