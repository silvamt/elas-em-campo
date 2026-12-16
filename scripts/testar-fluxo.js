// Teste do fluxo completo, sem navegador: monta times com escolhas aleatórias
// (cada atleta vai para a posição dela: titular, depois reserva), joga campanhas nos dois modos e confere as regras.
// Também testa a montagem com UMA única edição (como será o início dos dados reais).
//
// Uso: node scripts/testar-fluxo.js [campanhas]

import { lerJson } from './carregar-node.js';
import { criarRng, escolher } from '../js/aleatorio.js';
import { indexarDados } from '../js/dados.js';
import {
  FORMACOES, criarMontagem, etapaMontagem, garantirSorteio, atletasDoElenco, vagasLivres,
  escolherAtleta, removerAtleta, escalarReservasAutomaticamente, escolhidas, elencosUsados, vagasDaFormacao,
  escalacaoDoJogo, trocarTitularReserva
} from '../js/escalacao.js';
import { iniciarCampanha, prepararProximoJogo, jogarJogoAtual, resumoCampanha } from '../js/campanha.js';
import { nomeExibicao, configurarNomes } from '../js/nomes.js';

const N = Number(process.argv[2] ?? 300);
const config = lerJson('config/motor.json');
const atletasJson = lerJson('data/atletas.json');
const selecoesJson = lerJson('data/selecoes.json');
const dados = indexarDados(atletasJson, selecoesJson, config);
const copa = lerJson('data/copa2027.json');
const rng = criarRng(777);
let falhas = 0;
const falhar = (m) => { falhas++; if (falhas <= 20) console.log('FALHA:', m); };

// Faz o que a tela faz depois de cada toque: garante um elenco já sorteado e
// confere que ele tem alguém que cabe (a pessoa nunca vê uma lista vazia).
function depoisDoToque(d, m) {
  garantirSorteio(d, m, rng);
  if (etapaMontagem(m).tipo === 'completa') {
    if (m.sorteio) falhar('time completo com elenco sorteado');
    return;
  }
  if (!m.sorteio) falhar('montagem sem elenco sorteado');
  else if (!atletasDoElenco(d, m.sorteio, m).some((a) => a.disponivel)) falhar('elenco sorteado sem ninguém que caiba');
}

function tirarAlguem(d, m) {
  const ids = escolhidas(m);
  const tirada = escolher(rng, ids);
  const vaga = Object.keys(m.titulares).find((v) => m.titulares[v] === tirada);
  const reserva = vaga ? m.reservas[d.atleta[tirada].posicao] : null;
  removerAtleta(m, tirada);
  if (escolhidas(m).includes(tirada)) falhar('atleta tirada continua no time');
  if (reserva && m.titulares[vaga] !== reserva) falhar('reserva não subiu ao tirar a titular');
  depoisDoToque(d, m);
}

function montarComoPessoa(d, formacao, autoBanco) {
  const m = criarMontagem(formacao);
  depoisDoToque(d, m); // ao entrar na tela já aparece uma seleção sorteada
  let tiradasComTimeCompleto = 0;
  while (etapaMontagem(m).tipo !== 'completa' || (tiradasComTimeCompleto < 1 && rng() < 0.3)) {
    if (etapaMontagem(m).tipo === 'completa') { tiradasComTimeCompleto++; tirarAlguem(d, m); continue; }
    if (autoBanco && !vagasLivres(m).length) { escalarReservasAutomaticamente(d, m, rng); depoisDoToque(d, m); continue; }
    const lista = atletasDoElenco(d, m.sorteio, m);
    // Quem não cabe (posição cheia ou atleta repetida) não pode ser escolhida.
    const bloqueada = lista.find((a) => !a.disponivel);
    if (bloqueada) {
      let recusou = false;
      try { escolherAtleta(d, m, bloqueada.id); } catch { recusou = true; }
      if (!recusou) falhar(`aceitou atleta bloqueada (${bloqueada.motivo})`);
    }
    const escolhida = escolher(rng, lista.filter((a) => a.disponivel)).id;
    escolherAtleta(d, m, escolhida);
    depoisDoToque(d, m);
    // Toque duplo: o segundo toque no mesmo botão é recusado e não muda o time.
    if (rng() < 0.1) {
      const antes = JSON.stringify(m);
      let recusou = false;
      try { escolherAtleta(d, m, escolhida); } catch { recusou = true; }
      if (!recusou || JSON.stringify(m) !== antes) falhar('toque duplo mudou o time');
    }
    // De vez em quando tira alguém (como o botão "Tirar"): a reserva sobe se for titular.
    if (rng() < 0.08) tirarAlguem(d, m);
  }
  return m;
}

function conferirMontagem(d, m) {
  const ids = escolhidas(m);
  if (ids.length !== 16) falhar(`time com ${ids.length} atletas`);
  const pessoas = ids.map((id) => d.atleta[id].pessoa_id);
  if (new Set(pessoas).size !== pessoas.length) falhar('atleta repetida no time');
  for (const v of vagasDaFormacao(m.formacao)) if (d.atleta[m.titulares[v.id]].posicao !== v.posicao) falhar('titular fora da posição na montagem');
  for (const [s, id] of Object.entries(m.reservas)) if (d.atleta[id].posicao !== s) falhar('reserva fora do setor na montagem');
}

for (const modo of ['copa2027', 'lendas']) {
  for (let n = 0; n < N; n++) {
    const m = montarComoPessoa(dados, escolher(rng, Object.keys(FORMACOES)), rng() < 0.5);
    conferirMontagem(dados, m);
    const c = iniciarCampanha({ modo, dificuldade: escolher(rng, ['facil', 'normal', 'dificil']), estilo: 'equilibrado', montagem: m, dados, copa, config, rng });
    const usados = elencosUsados(m, dados);
    while (prepararProximoJogo(c, dados, config, rng)) {
      if (rng() < 0.1) trocarTitularReserva(m, escolher(rng, Object.keys(m.titulares)), escolher(rng, Object.keys(m.reservas)));
      const susp = new Set(c.suspensas);
      const { linhas } = escalacaoDoJogo(m, susp);
      if (linhas.some((l) => susp.has(l.atleta))) falhar('suspensa escalada');
      if (new Set(linhas.map((l) => l.atleta)).size !== linhas.length) falhar('mesma atleta em duas vagas');
      const adv = c.jogoAtual.adversaria;
      if (modo === 'lendas' && usados.has(adv.elenco)) falhar(`adversária ${adv.elenco} de onde saiu atleta do time`);
      const j = jogarJogoAtual(c, m, dados, config, rng);
      if (j.fase !== 'grupos' && j.empate) falhar('mata-mata sem vencedor');
      // JSON ida e volta: o estado precisa ser salvável no navegador.
      const copia = JSON.parse(JSON.stringify(c));
      if (copia.jogos.length !== c.jogos.length) falhar('estado não serializável');
    }
    if (c.situacao === 'em_andamento') falhar('campanha não terminou');
    if (modo === 'lendas' && new Set(c.enfrentadas).size !== c.enfrentadas.length) falhar('adversária repetida no Torneio das Lendas');
    const r = resumoCampanha(c, dados);
    if (r.perfeita && c.jogos.length !== 7) falhar('perfeita sem 7 jogos');
  }
}

// Uma única edição (ex.: só 2023): a montagem e o modo Copa 2027 precisam funcionar.
for (const edicao of [...new Set(selecoesJson.registros.map((s) => s.edicao))]) {
  const sel = { ...selecoesJson, registros: selecoesJson.registros.filter((s) => s.edicao === edicao) };
  const atl = { ...atletasJson, registros: atletasJson.registros.filter((a) => a.edicao === edicao) };
  const d1 = indexarDados(atl, sel, config);
  const m = montarComoPessoa(d1, '4-4-2', true);
  conferirMontagem(d1, m);
  const c = iniciarCampanha({ modo: 'copa2027', dificuldade: 'normal', estilo: 'posse', montagem: m, dados: d1, copa, config, rng });
  while (prepararProximoJogo(c, d1, config, rng)) jogarJogoAtual(c, m, d1, config, rng);
}

// Nome exibido: troca de vogais por números, com acentos e maiúsculas.
configurarNomes(lerJson('config/exibicao.json'));
const casos = { Marta: 'M4rt4', 'Débora Ônix': 'D3b0r4 0n1x', ÍRIS: '1R1S', 'Ãngela Grüner': '4ng3l4 Grün3r' };
for (const [entrada, esperado] of Object.entries(casos)) if (nomeExibicao(entrada) !== esperado) falhar(`nomeExibicao(${entrada}) = ${nomeExibicao(entrada)}`);
configurarNomes({ nomes_atletas: { trocar_letras_por_numeros: false, mapa: {} } });
if (nomeExibicao('Marta') !== 'Marta') falhar('regra de nomes não desliga');

console.log(falhas ? `${falhas} falha(s).` : `OK: ${2 * N} campanhas com escolhas aleatórias, montagem com uma edição só e nomes exibidos conferidos.`);
process.exit(falhas ? 1 : 0);
