// Importa os dados reais de uma Copa do Mundo Feminina a partir do StatsBomb
// Open Data (https://github.com/statsbomb/open-data), e escreve
// data/atletas.json e data/selecoes.json.
//
// Regras do projeto (CLAUDE.md, seção 4):
// - nenhum número inventado: tudo sai dos arquivos do StatsBomb (escalações e
//   eventos de cada jogo) ou da lista de prêmios em scripts/fontes/premios.json,
//   que tem a fonte de cada prêmio;
// - campo sem dado = null;
// - só o nome esportivo, sem dado pessoal (o StatsBomb não traz data de
//   nascimento e nós não guardamos nada além do esportivo);
// - entram só as atletas que entraram em campo (escalação com posição).
//
// Como os números são derivados:
// - jogos: partidas em que a atleta entrou em campo (sem contar quem entrou só
//   para a disputa de pênaltis);
// - minutos: somados pelos horários de entrada e saída, em tempo nominal (até 45
//   e 90, e 105 e 120 na prorrogação), sem os acréscimos; trechos sobrepostos
//   no arquivo contam uma vez só;
// - gols: chutes que viraram gol no tempo normal e na prorrogação (gol contra e
//   disputa de pênaltis não contam);
// - assistências: passes marcados como assistência para gol pelo StatsBomb;
// - faltas cometidas e sofridas: eventos "Foul Committed" e "Foul Won";
// - amarelos: cartões amarelos (inclui o primeiro amarelo de quem levou o
//   segundo); vermelhos: vermelho direto ou segundo amarelo;
// - posição principal: a posição em que jogou mais minutos; as outras viram
//   posições secundárias.
//
// Uso (os arquivos do StatsBomb são baixados antes, ver README):
//   node scripts/importar-statsbomb.js <edição>=<pasta> [<edição>=<pasta> ...]
//   ex.: node scripts/importar-statsbomb.js 2023=/tmp/sb/2023 2019=/tmp/sb/2019
// Cada pasta tem matches.json, lineups/<id>.json e events/<id>.json.

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const lerArq = (p) => JSON.parse(readFileSync(p, 'utf8'));
const REPO = 'https://github.com/statsbomb/open-data';
const TEMPORADA = { 2019: 30, 2023: 107 }; // competição 72 = Women's World Cup

// Seleções: nome no StatsBomb -> código FIFA e nome em português.
const SELECOES = {
  'Argentina': ['ARG', 'Argentina'], 'Australia': ['AUS', 'Austrália'], 'Brazil': ['BRA', 'Brasil'],
  'Cameroon': ['CMR', 'Camarões'], 'Canada': ['CAN', 'Canadá'], 'Chile': ['CHI', 'Chile'],
  'China PR': ['CHN', 'China'], 'Colombia': ['COL', 'Colômbia'], 'Costa Rica': ['CRC', 'Costa Rica'],
  'Denmark': ['DEN', 'Dinamarca'], 'England': ['ENG', 'Inglaterra'], 'France': ['FRA', 'França'],
  'Germany': ['GER', 'Alemanha'], 'Haiti': ['HAI', 'Haiti'], 'Italy': ['ITA', 'Itália'],
  'Jamaica': ['JAM', 'Jamaica'], 'Japan': ['JPN', 'Japão'], 'Korea Republic': ['KOR', 'Coreia do Sul'],
  'Morocco': ['MAR', 'Marrocos'], 'Netherlands': ['NED', 'Países Baixos'], 'New Zealand': ['NZL', 'Nova Zelândia'],
  'Nigeria': ['NGA', 'Nigéria'], 'Norway': ['NOR', 'Noruega'], 'Panama': ['PAN', 'Panamá'],
  'Philippines': ['PHI', 'Filipinas'], 'Portugal': ['POR', 'Portugal'], 'Republic of Ireland': ['IRL', 'Irlanda'],
  'Scotland': ['SCO', 'Escócia'], 'South Africa': ['RSA', 'África do Sul'], 'Spain': ['ESP', 'Espanha'],
  'Sweden': ['SWE', 'Suécia'], 'Switzerland': ['SUI', 'Suíça'], 'Thailand': ['THA', 'Tailândia'],
  'United States': ['USA', 'Estados Unidos'], 'Vietnam': ['VIE', 'Vietnã'], 'Zambia': ['ZAM', 'Zâmbia']
};
const nomeBase = (t) => t.replace(/ Women's$/, '').replace(/ W$/, '');
function selecaoDe(nomeTime) {
  const s = SELECOES[nomeBase(nomeTime)];
  if (!s) throw new Error(`Seleção sem código: ${nomeTime}`);
  return s;
}

// Posição do StatsBomb -> setor do jogo.
function setorDe(pos) {
  if (pos === 'Goalkeeper') return 'GOL';
  if (/Wing Back$|(Right|Left) Back$/.test(pos)) return 'LAT';
  if (/Center Back$/.test(pos)) return 'ZAG';
  if (/Midfield$/.test(pos)) return 'MEI';
  if (/Wing$|Forward$|Striker$/.test(pos)) return 'ATA';
  throw new Error(`Posição desconhecida: ${pos}`);
}

// Tempo nominal de cada período (minutos).
const PERIODOS = { 1: [0, 45], 2: [45, 90], 3: [90, 105], 4: [105, 120] };
const relogio = (t) => { const [m, s] = t.split(':').map(Number); return m + s / 60; };
const limitar = (v, [a, b]) => Math.min(Math.max(v, a), b);

/**
 * Trecho em campo como intervalo na linha do tempo nominal (0 a 120 minutos).
 * Como o relógio do StatsBomb é contínuo (o 2º tempo começa em 45:00), basta
 * limitar cada horário à faixa nominal do seu período.
 */
function intervaloTrecho(q, ultimoPeriodo) {
  const tp = Math.min(q.to_period ?? ultimoPeriodo, 4);
  const ini = limitar(relogio(q.from), PERIODOS[q.from_period]);
  const fim = q.to && q.to_period <= 4 ? limitar(relogio(q.to), PERIODOS[tp]) : PERIODOS[tp][1];
  return [ini, Math.max(ini, fim)];
}

/** Soma de intervalos sem contar duas vezes a sobreposição (há trechos sobrepostos em alguns arquivos). */
function somaSemSobrepor(intervalos) {
  const ord = [...intervalos].sort((x, y) => x[0] - y[0]);
  let total = 0;
  let [ini, fim] = ord[0];
  for (const [a, b] of ord.slice(1)) {
    if (a > fim) { total += fim - ini; [ini, fim] = [a, b]; } else fim = Math.max(fim, b);
  }
  return total + fim - ini;
}

const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function importarEdicao(edicao, pasta, premios) {
  const partidas = lerArq(join(pasta, 'matches.json'));
  const temporada = TEMPORADA[edicao];
  const fonteJogos = `${REPO}/blob/master/data/matches/72/${temporada}.json`;
  const atletas = {}; // player_id -> acumulado
  const times = {}; // nome do time -> { jogos, fase mais longe, ... }
  const FASES = ['Group Stage', 'Round of 16', 'Quarter-finals', 'Semi-finals', '3rd Place Final', 'Final'];

  for (const partida of partidas) {
    const id = partida.match_id;
    const escalacoes = lerArq(join(pasta, 'lineups', `${id}.json`));
    const eventos = lerArq(join(pasta, 'events', `${id}.json`));
    const ultimoPeriodo = Math.min(4, Math.max(...eventos.filter((e) => e.type.name === 'Half End').map((e) => e.period)));

    // Resultado da partida (para a campanha das seleções).
    const casa = partida.home_team.home_team_name;
    const fora = partida.away_team.away_team_name;
    const golsPen = { [casa]: 0, [fora]: 0 };
    for (const e of eventos) if (e.period === 5 && e.type.name === 'Shot' && e.shot.outcome.name === 'Goal') golsPen[e.team.name]++;
    let vencedor = null;
    if (partida.home_score !== partida.away_score) vencedor = partida.home_score > partida.away_score ? casa : fora;
    else if (golsPen[casa] !== golsPen[fora]) vencedor = golsPen[casa] > golsPen[fora] ? casa : fora;
    const fase = partida.competition_stage.name;
    for (const t of [casa, fora]) {
      times[t] ??= { jogos: 0, fase: 'Group Stage', venceuFinal: false, venceuTerceiro: false };
      times[t].jogos++;
      if (FASES.indexOf(fase) > FASES.indexOf(times[t].fase)) times[t].fase = fase;
      if (fase === 'Final' && vencedor === t) times[t].venceuFinal = true;
      if (fase === '3rd Place Final' && vencedor === t) times[t].venceuTerceiro = true;
    }

    // Eventos por atleta (tempo normal e prorrogação; período 5 = pênaltis).
    const contar = (campo, cond) => {
      for (const e of eventos) {
        if (e.period > 4 || !e.player || !cond(e)) continue;
        const a = atletas[e.player.id];
        if (a && a.jogosIds.has(id)) a[campo]++;
      }
    };

    for (const time of escalacoes) {
      for (const p of time.lineup) {
        const trechos = p.positions.filter((q) => q.from_period <= 4);
        if (!trechos.length) continue; // não entrou em campo (ou só nos pênaltis)
        const a = atletas[p.player_id] ??= {
          player_id: p.player_id, nome: p.player_nickname || p.player_name, time: time.team_name,
          jogosIds: new Set(), minutos: 0, porSetor: {}, gols: 0, assistencias: 0,
          faltas_cometidas: 0, faltas_sofridas: 0, amarelos: 0, vermelhos: 0
        };
        a.jogosIds.add(id);
        const intervalos = trechos.map((q) => intervaloTrecho(q, ultimoPeriodo));
        a.minutos += somaSemSobrepor(intervalos);
        trechos.forEach((q, i) => {
          const setor = setorDe(q.position);
          // +0.001: um trecho curto (só acréscimos) ainda conta para a posição.
          a.porSetor[setor] = (a.porSetor[setor] ?? 0) + intervalos[i][1] - intervalos[i][0] + 0.001;
        });
        for (const c of p.cards) {
          if (c.card_type === 'Yellow Card') a.amarelos++;
          else if (c.card_type === 'Red Card' || c.card_type === 'Second Yellow') a.vermelhos++;
        }
      }
    }
    contar('gols', (e) => e.type.name === 'Shot' && e.shot.outcome.name === 'Goal');
    contar('assistencias', (e) => e.type.name === 'Pass' && e.pass.goal_assist === true);
    contar('faltas_cometidas', (e) => e.type.name === 'Foul Committed');
    contar('faltas_sofridas', (e) => e.type.name === 'Foul Won');
  }

  // Seleções.
  const selecoes = Object.entries(times).map(([nomeTime, t]) => {
    const [codigo, nome] = selecaoDe(nomeTime);
    let campanha = { 'Group Stage': 'grupos', 'Round of 16': 'oitavas', 'Quarter-finals': 'quartas' }[t.fase] ?? 'semifinal';
    let resultado = { grupos: 'Fase de grupos', oitavas: 'Oitavas de final', quartas: 'Quartas de final' }[campanha];
    if (t.fase === 'Final') { campanha = t.venceuFinal ? 'campea' : 'vice'; resultado = t.venceuFinal ? 'Campeã' : 'Vice-campeã'; }
    if (t.fase === '3rd Place Final') resultado = t.venceuTerceiro ? '3º lugar' : '4º lugar';
    return { id: `${codigo.toLowerCase()}-${edicao}`, selecao: codigo, nome, edicao, campanha, jogos: t.jogos, resultado_final: resultado, fontes: [fonteJogos] };
  });

  // Atletas.
  const registros = Object.values(atletas).map((a) => {
    const [codigo] = selecaoDe(a.time);
    const setores = Object.entries(a.porSetor).sort((x, y) => y[1] - x[1]).map(([s]) => s);
    const premiosDela = premios.filter((p) => p.edicao === edicao && p.statsbomb_id === a.player_id);
    const jogos = [...a.jogosIds].sort((x, y) => x - y);
    const fontes = [`StatsBomb Open Data, Copa ${edicao}, escalações e eventos dos jogos ${jogos.join(', ')}: ${REPO}/tree/master/data/lineups`];
    for (const f of new Set(premiosDela.map((p) => p.fonte))) fontes.push(f);
    return {
      id: `${codigo.toLowerCase()}-${edicao}-${slug(a.nome)}-${a.player_id}`,
      pessoa_id: `sb-${a.player_id}`,
      nome_esportivo: a.nome,
      selecao: codigo,
      edicao,
      posicao: setores[0],
      posicoes_secundarias: setores.slice(1),
      jogos: jogos.length,
      minutos: Math.round(a.minutos),
      gols: a.gols,
      assistencias: a.assistencias,
      premios: premiosDela.map((p) => p.premio),
      amarelos: a.amarelos,
      vermelhos: a.vermelhos,
      faltas_cometidas: a.faltas_cometidas,
      faltas_sofridas: a.faltas_sofridas,
      curiosidade: null,
      fontes
    };
  });
  for (const p of premios.filter((x) => x.edicao === edicao)) {
    if (!atletas[p.statsbomb_id]) throw new Error(`Prêmio sem atleta: ${p.premio} ${edicao} (${p.nome})`);
  }
  return { selecoes, registros };
}

// ---------------------------------------------------------------------------
const pares = process.argv.slice(2).map((s) => s.split('='));
if (!pares.length) { console.log('Uso: node scripts/importar-statsbomb.js 2023=/caminho/2023 [2019=/caminho/2019]'); process.exit(1); }
const premios = lerArq(join(raiz, 'scripts/fontes/premios.json')).premios;
const todasSelecoes = [];
const todasAtletas = [];
for (const [ed, pasta] of pares) {
  const r = importarEdicao(Number(ed), pasta, premios);
  todasSelecoes.push(...r.selecoes);
  todasAtletas.push(...r.registros);
  console.log(`Copa ${ed}: ${r.selecoes.length} seleções, ${r.registros.length} atletas que entraram em campo.`);
}
// A mesma pessoa usa o mesmo nome esportivo em todas as edições (o mais recente).
const nomePorPessoa = {};
for (const a of [...todasAtletas].sort((x, y) => x.edicao - y.edicao)) nomePorPessoa[a.pessoa_id] = a.nome_esportivo;
for (const a of todasAtletas) {
  a.nome_esportivo = nomePorPessoa[a.pessoa_id];
  a.id = `${a.selecao.toLowerCase()}-${a.edicao}-${slug(a.nome_esportivo)}-${a.pessoa_id.slice(3)}`;
}
const ordenar = (x, y) => y.edicao - x.edicao || x.selecao.localeCompare(y.selecao);
todasSelecoes.sort(ordenar);
todasAtletas.sort((x, y) => ordenar(x, y) || x.nome_esportivo.localeCompare(y.nome_esportivo));

const credito = 'Dados reais das Copas do Mundo Femininas. Estatísticas de jogo: StatsBomb Open Data (https://github.com/statsbomb/open-data), uso não comercial com crédito à StatsBomb. Prêmios: fontes em scripts/fontes/premios.json. Gerado por scripts/importar-statsbomb.js; não editar à mão.';
writeFileSync(join(raiz, 'data/selecoes.json'), JSON.stringify({ ficticio: false, aviso: credito, registros: todasSelecoes }, null, 1) + '\n');
// Uma atleta por linha: arquivo compacto e diffs legíveis.
writeFileSync(join(raiz, 'data/atletas.json'), `{"ficticio":false,"aviso":${JSON.stringify(credito)},"registros":[\n${todasAtletas.map((a) => JSON.stringify(a)).join(',\n')}\n]}\n`);
console.log(`Gravado: ${todasSelecoes.length} seleções e ${todasAtletas.length} registros de atletas.`);
