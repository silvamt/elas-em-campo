// Teste do fluxo completo, sem navegador: monta times com escolhas aleatórias
// (cada atleta vai para a posição dela: titular, depois reserva), joga campanhas nos dois modos e confere as regras.
// Também testa a montagem com UMA única edição (como será o início dos dados reais).
//
// Uso: node scripts/testar-fluxo.js [campanhas]

import { lerJson } from './carregar-node.js';
import { criarRng, escolher } from '../js/aleatorio.js';
import { indexarDados } from '../js/dados.js';
import {
  montarAoAcaso,
  FORMACOES, criarMontagem, etapaMontagem, garantirSorteio, opcoesDoSorteio, proximaVaga, paisesUsados, OPCOES_POR_SORTEIO, vagasLivres,
  escolherAtleta, escalarReservasAutomaticamente, escolhidas, elencosUsados, vagasDaFormacao,
  escalacaoDoJogo, trocarTitularReserva
} from '../js/escalacao.js';
import { iniciarCampanha, prepararProximoJogo, jogarJogoAtual, resumoCampanha } from '../js/campanha.js';
import { nomeExibicao, configurarNomes } from '../js/nomes.js';

const N = Number(process.argv[2] ?? 300);
const config = lerJson('config/motor.json');
const DIFICULDADE = 'normal';
const atletasJson = lerJson('data/atletas.json');
const selecoesJson = lerJson('data/selecoes.json');
const dados = indexarDados(atletasJson, selecoesJson, config, lerJson('data/idades.json').por_id);
const copa = lerJson('data/copa2027.json');
const rng = criarRng(777);
let falhas = 0;
const falhar = (m) => { falhas++; if (falhas <= 20) console.log('FALHA:', m); };
if (Object.keys(config.dificuldade).filter((k) => !k.startsWith('_')).join() !== DIFICULDADE) {
  falhar('a dificuldade disponível deve ser somente Normal');
}

// Faz o que a tela faz depois de cada toque: garante o sorteio da vaga da vez
// e confere as opções (posição certa, países diferentes, nenhum país já usado).
function depoisDoToque(d, m) {
  garantirSorteio(d, m, rng);
  const v = proximaVaga(m);
  if (!v) {
    if (m.sorteio) falhar('time completo com sorteio');
    return;
  }
  const ops = opcoesDoSorteio(d, m);
  if (!ops.length) { falhar('sorteio sem opções'); return; }
  if (ops.length < Math.min(OPCOES_POR_SORTEIO, 3)) falhar(`sorteio com só ${ops.length} opções`);
  if (ops.some((a) => a.posicao !== v.posicao)) falhar('opção fora da posição da vaga');
  const paises = ops.map((a) => a.selecao);
  if (new Set(paises).size !== paises.length) falhar('duas opções do mesmo país');
  const usados = paisesUsados(m, d);
  if (paises.some((p) => usados.has(p))) falhar('opção de país já usado');
}

function montarComoPessoa(d, formacao, autoBanco) {
  const m = criarMontagem(formacao);
  depoisDoToque(d, m); // ao entrar na tela o sorteio da 1ª vaga já aparece
  while (etapaMontagem(m).tipo !== 'completa') {
    if (autoBanco && !vagasLivres(m).length) { escalarReservasAutomaticamente(d, m, rng); depoisDoToque(d, m); continue; }
    // Atleta fora do sorteio não pode ser escolhida.
    const fora = d.atletas.find((a) => !m.sorteio.opcoes.includes(a.id));
    let recusou = false;
    try { escolherAtleta(d, m, fora.id); } catch { recusou = true; }
    if (!recusou) falhar('aceitou atleta fora do sorteio');
    const escolhida = escolher(rng, m.sorteio.opcoes);
    escolherAtleta(d, m, escolhida);
    depoisDoToque(d, m);
    // Toque duplo: o segundo toque no mesmo botão é recusado e não muda o time.
    if (rng() < 0.1) {
      const antes = JSON.stringify(m);
      let recusou2 = false;
      try { escolherAtleta(d, m, escolhida); } catch { recusou2 = true; }
      if (!recusou2 || JSON.stringify(m) !== antes) falhar('toque duplo mudou o time');
    }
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
  const paises = ids.map((id) => d.atleta[id].selecao);
  if (new Set(paises).size !== paises.length) falhar('dois países repetidos no time');
}

for (const modo of ['copa2027', 'lendas']) {
  for (let n = 0; n < N; n++) {
    // Um terço das montagens no modo preguiça (o jogo escolhe ao acaso).
    let m;
    if (rng() < 1 / 3) { m = criarMontagem(escolher(rng, Object.keys(FORMACOES))); montarAoAcaso(dados, m, rng); } else m = montarComoPessoa(dados, escolher(rng, Object.keys(FORMACOES)), rng() < 0.5);
    conferirMontagem(dados, m);
    const c = iniciarCampanha({ modo, dificuldade: DIFICULDADE, estilo: 'equilibrado', montagem: m, dados, copa, config, rng });
    const usados = elencosUsados(m, dados);
    while (prepararProximoJogo(c, dados, config, rng)) {
      if (rng() < 0.1) trocarTitularReserva(m, escolher(rng, Object.keys(m.titulares)), escolher(rng, Object.keys(m.reservas)));
      const susp = new Set(c.suspensas);
      const { linhas } = escalacaoDoJogo(m, susp);
      if (linhas.some((l) => susp.has(l.atleta))) falhar('suspensa escalada');
      if (new Set(linhas.map((l) => l.atleta)).size !== linhas.length) falhar('mesma atleta em duas vagas');
      const adv = c.jogoAtual.adversaria;
      if (modo === 'lendas' && usados.has(adv.elenco)) falhar(`adversária ${adv.elenco} de onde saiu atleta do time`);
      // Conferência independente: nenhuma pessoa do time joga na adversária (em nenhuma edição).
      if (modo === 'lendas') {
        const pessoasTime = new Set(escolhidas(m).map((id) => dados.atleta[id].pessoa_id));
        const repetida = dados.elencos[adv.elenco].atletas.find((a) => pessoasTime.has(a.pessoa_id));
        if (repetida) falhar(`${repetida.nome_esportivo} no time e na adversária ${adv.elenco}`);
      }
      const j = jogarJogoAtual(c, m, dados, config, rng);
      if (j.fase !== 'grupos' && j.empate) falhar('mata-mata sem vencedor');
      if (!Number.isInteger(j.acrescimos?.primeiro_tempo_segundos) ||
          !Number.isInteger(j.acrescimos?.segundo_tempo_segundos)) falhar('acréscimos ausentes do registro da campanha');
      if (j.eventos.some((ev) => !Number.isFinite(ev.tempoJogo))) falhar('evento sem tempo absoluto no registro da campanha');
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
// Fica de fora a edição que sozinha não tem laterais em países suficientes (2011:
// o FBref não separa lateral de zagueira, só quem jogou depois herda "lateral").
const puladas = [];
for (const edicao of [...new Set(selecoesJson.registros.map((s) => s.edicao))]) {
  const sel = { ...selecoesJson, registros: selecoesJson.registros.filter((s) => s.edicao === edicao) };
  const atl = { ...atletasJson, registros: atletasJson.registros.filter((a) => a.edicao === edicao) };
  if (new Set(atl.registros.filter((a) => a.posicao === 'LAT').map((a) => a.selecao)).size < 8) { puladas.push(edicao); continue; }
  const d1 = indexarDados(atl, sel, config);
  const m = montarComoPessoa(d1, '4-4-2', true);
  conferirMontagem(d1, m);
  const c = iniciarCampanha({ modo: 'copa2027', dificuldade: 'normal', estilo: 'posse', montagem: m, dados: d1, copa, config, rng });
  while (prepararProximoJogo(c, d1, config, rng)) jogarJogoAtual(c, m, d1, config, rng);
}

// Nome exibido: com a configuração do jogo, o nome aparece como está nos dados.
configurarNomes(lerJson('config/exibicao.json'));
for (const n of ['Marta', 'Débora Ônix']) if (nomeExibicao(n) !== n) falhar(`nome alterado na exibição: ${n} -> ${nomeExibicao(n)}`);
// A regra antiga (desligada) continua funcionando se for religada.
configurarNomes({ nomes_atletas: { trocar_letras_por_numeros: true, mapa: { a: '4', e: '3', i: '1', o: '0' } } });
const casos = { Marta: 'M4rt4', 'Débora Ônix': 'D3b0r4 0n1x', ÍRIS: '1R1S', 'Ãngela Grüner': '4ng3l4 Grün3r' };
for (const [entrada, esperado] of Object.entries(casos)) if (nomeExibicao(entrada) !== esperado) falhar(`nomeExibicao(${entrada}) = ${nomeExibicao(entrada)}`);
configurarNomes({ nomes_atletas: { trocar_letras_por_numeros: false, mapa: {} } });
if (nomeExibicao('Marta') !== 'Marta') falhar('regra de nomes não desliga');

if (puladas.length) console.log(`Montagem com uma edição só: pulada para ${puladas.join(', ')} (poucas laterais sozinha; no jogo as edições vêm juntas).`);
console.log(falhas ? `${falhas} falha(s).` : `OK: ${2 * N} campanhas com escolhas aleatórias, montagem com uma edição só e nomes exibidos conferidos.`);
process.exit(falhas ? 1 : 0);
