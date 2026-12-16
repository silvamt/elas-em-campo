// Gera os dados FICTÍCIOS de teste do protótipo (etapa 1).
//
// ATENÇÃO: nada aqui é real. Seleções, atletas, estatísticas, grupos e ranking
// são inventados para validar a mecânica e o motor. Todo registro sai com
// "ficticio": true e a interface mostra um aviso visível.
// Os dados reais (etapa 3) virão de fontes oficiais, com "fontes" preenchidas.
//
// Uso: node scripts/gerar-dados-ficticios.js [semente]

import { writeFileSync } from 'node:fs';
import { criarRng, escolher, embaralhar, inteiro, poisson } from '../js/aleatorio.js';

const semente = Number(process.argv[2] ?? 20270624);
const rng = criarRng(semente);

const AVISO = 'DADOS FICTÍCIOS DE TESTE — seleções, atletas e números inventados para o protótipo. Não representam nenhuma pessoa ou seleção real.';

// Edições reais da Copa (só os anos; as seleções abaixo são inventadas).
const EDICOES = [1991, 1995, 1999, 2003, 2007, 2011, 2015, 2019, 2023];

// Nomes de países inventados. Os 12 primeiros têm elencos históricos fictícios.
const PAISES = [
  ['ARV', 'Arvoredo'], ['BRL', 'Borélia'], ['CLM', 'Calmária'], ['DNV', 'Dunávia'],
  ['ESM', 'Esmérya'], ['FRQ', 'Faráquia'], ['GLV', 'Galvânia'], ['HRT', 'Hortênsia'],
  ['ISL', 'Isolda'], ['JCR', 'Jacarandá'], ['LMN', 'Lumenor'], ['MRV', 'Marévia'],
  ['NRT', 'Nortúria'], ['PRD', 'Pradária'], ['QLN', 'Quelônia'], ['RBN', 'Rubínia'],
  ['SLR', 'Solária'], ['TLS', 'Tálassa'], ['UMB', 'Umbrália'], ['VNT', 'Ventúria'],
  ['XVR', 'Xavéria'], ['ZFR', 'Zefíria'], ['BRM', 'Brumária'], ['CRL', 'Cerúlea'],
  ['DRL', 'Dorália'], ['STL', 'Estelária'], ['FLR', 'Florânia'], ['GRN', 'Granítia'],
  ['ILH', 'Ilhéria'], ['JDR', 'Jadeira'], ['KRM', 'Karmélia'], ['LZR', 'Lazúria'],
  ['MNT', 'Montávia'], ['NVR', 'Nevária'], ['OPL', 'Opalina'], ['PLM', 'Palmíria'],
  ['QRT', 'Quartzina'], ['RVL', 'Revélia']
];
const N_HISTORICAS = 12;
const EDICOES_POR_SELECAO = 3;

// Composição de cada elenco fictício (16 atletas que entraram em campo).
const COMPOSICAO = { GOL: 2, LAT: 3, ZAG: 3, MEI: 4, ATA: 4 };
const TITULARES = { GOL: 1, LAT: 2, ZAG: 2, MEI: 3, ATA: 2 };
const SECUNDARIAS = { GOL: [], LAT: ['ZAG', 'MEI'], ZAG: ['LAT'], MEI: ['ATA', 'LAT'], ATA: ['MEI'] };

// Taxas usadas só para inventar números plausíveis (por 90 minutos).
const GOLS_90 = { GOL: 0, LAT: 0.04, ZAG: 0.05, MEI: 0.15, ATA: 0.45 };
const ASSIST_90 = { GOL: 0, LAT: 0.08, ZAG: 0.02, MEI: 0.15, ATA: 0.15 };
const AMARELOS_90 = { GOL: 0.03, LAT: 0.13, ZAG: 0.15, MEI: 0.13, ATA: 0.07 };
const FALTAS_90 = { GOL: 0.1, LAT: 1.1, ZAG: 1.4, MEI: 1.3, ATA: 1.0 };
const SOFRIDAS_90 = { GOL: 0.2, LAT: 0.9, ZAG: 0.6, MEI: 1.3, ATA: 1.6 };

// ---------- nomes inventados (sílabas) ----------
const SILABAS = ['la', 'mi', 'ra', 'no', 'te', 'vi', 'sa', 'lu', 'ne', 'ri', 'ka', 'do', 'be', 'ta',
  'li', 'mo', 'se', 'ya', 'zu', 'fe', 'ga', 'ji', 'pe', 'ro', 'na', 'vo', 'ze', 'qui', 'lo', 'ma'];
const FINAIS = ['a', 'na', 'ra', 'lia', 'ne', 'sa', 'ta', 'ny', 'el', 'is'];
const SOBRE_FINAIS = ['vez', 'lar', 'ndo', 'rim', 'tes', 'mar', 'vel', 'sko', 'dal', 'rin', 'tov', 'qués'];
const usados = new Set();

function capitalizar(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function nomeInventado() {
  for (;;) {
    const prenome = capitalizar(escolher(rng, SILABAS) + escolher(rng, SILABAS) + escolher(rng, FINAIS));
    const sobrenome = capitalizar(escolher(rng, SILABAS) + escolher(rng, SOBRE_FINAIS));
    const nome = `${prenome} ${sobrenome}`;
    if (!usados.has(nome)) { usados.add(nome); return nome; }
  }
}

function slug(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// ---------- campanhas fictícias das seleções históricas ----------
const historicas = PAISES.slice(0, N_HISTORICAS);
const edicoesDe = {};
for (const [codigo] of historicas) {
  edicoesDe[codigo] = embaralhar(rng, EDICOES).slice(0, EDICOES_POR_SELECAO).sort((a, b) => a - b);
}

// Fases possíveis. Até 2011 não havia oitavas (12 ou 16 seleções).
function temOitavas(edicao) { return edicao >= 2015; }
function jogosDaCampanha(edicao, fase) {
  const ordem = ['grupos', 'oitavas', 'quartas', 'semifinal', 'vice', 'campea'];
  const idx = ordem.indexOf(fase);
  let jogos = 3;
  if (temOitavas(edicao) && idx >= 1) jogos += 1;
  if (idx >= 2) jogos += 1;
  if (idx >= 3) jogos += 2; // semifinal + final ou disputa de 3º lugar
  return jogos;
}

const selecoes = [];
for (const edicao of EDICOES) {
  const participantes = embaralhar(rng, historicas.filter(([c]) => edicoesDe[c].includes(edicao)));
  participantes.forEach(([codigo, nome], i) => {
    let fase;
    if (i === 0 && rng() < 0.8) fase = 'campea';
    else if (i === 1 && rng() < 0.7) fase = 'vice';
    else if (i <= 3 && rng() < 0.6) fase = 'semifinal';
    else fase = escolher(rng, temOitavas(edicao) ? ['grupos', 'oitavas', 'quartas'] : ['grupos', 'quartas']);
    selecoes.push({
      id: `${codigo.toLowerCase()}-${edicao}`,
      selecao: codigo,
      nome,
      edicao,
      campanha: fase,
      jogos: jogosDaCampanha(edicao, fase),
      resultado_final: { campea: 'Campeã', vice: 'Vice-campeã', semifinal: 'Semifinal', quartas: 'Quartas de final', oitavas: 'Oitavas de final', grupos: 'Fase de grupos' }[fase],
      ficticio: true,
      fontes: []
    });
  });
}
selecoes.sort((a, b) => a.selecao.localeCompare(b.selecao) || a.edicao - b.edicao);

// ---------- elencos fictícios ----------
const atletas = [];
const anterior = {}; // último elenco de cada seleção, para repetir parte das atletas

for (const sel of selecoes) {
  const prev = anterior[sel.selecao];
  const elenco = [];
  for (const [pos, qtd] of Object.entries(COMPOSICAO)) {
    // Parte das atletas continua da edição anterior, se ela foi há no máximo 8 anos.
    const veteranas = prev && sel.edicao - prev.edicao <= 8
      ? embaralhar(rng, prev.atletas.filter((a) => a.posicao === pos)).filter(() => rng() < 0.4)
      : [];
    for (let i = 0; i < qtd; i++) {
      const vet = veteranas[i];
      elenco.push({
        pessoa_id: vet ? vet.pessoa_id : null,
        nome_esportivo: vet ? vet.nome_esportivo : nomeInventado(),
        posicao: pos,
        posicoes_secundarias: vet ? vet.posicoes_secundarias : (rng() < 0.35 ? [escolher(rng, SECUNDARIAS[pos])].filter(Boolean) : []),
        titular: i < TITULARES[pos],
        temperamento: 0.5 + rng() * 1.2 // só para variar os cartões inventados
      });
    }
  }
  const registros = elenco.map((a) => {
    const J = sel.jogos;
    const jogos = a.titular ? Math.max(1, J - inteiro(rng, 0, 1)) : inteiro(rng, 1, Math.max(1, Math.ceil(J / 2)));
    const minutos = a.titular
      ? Math.min(jogos * 90, Math.round(jogos * (80 + rng() * 10)))
      : Math.round(jogos * (15 + rng() * 30));
    const m90 = minutos / 90;
    const pessoa = a.pessoa_id ?? `${sel.selecao.toLowerCase()}-${slug(a.nome_esportivo)}`;
    const id = `${sel.selecao.toLowerCase()}-${sel.edicao}-${slug(a.nome_esportivo)}`;
    const antiga = sel.edicao < 2003;
    return {
      id,
      pessoa_id: pessoa,
      nome_esportivo: a.nome_esportivo,
      selecao: sel.selecao,
      edicao: sel.edicao,
      posicao: a.posicao,
      posicoes_secundarias: a.posicoes_secundarias,
      jogos,
      minutos: antiga && rng() < 0.3 ? null : minutos,
      gols: poisson(rng, GOLS_90[a.posicao] * m90),
      assistencias: antiga ? null : poisson(rng, ASSIST_90[a.posicao] * m90),
      premios: [],
      amarelos: poisson(rng, AMARELOS_90[a.posicao] * m90 * a.temperamento),
      vermelhos: rng() < 0.015 * a.temperamento * jogos ? 1 : 0,
      faltas_cometidas: sel.edicao >= 2011 ? poisson(rng, FALTAS_90[a.posicao] * m90 * a.temperamento) : null,
      faltas_sofridas: sel.edicao >= 2011 ? poisson(rng, SOFRIDAS_90[a.posicao] * m90) : null,
      curiosidade: null,
      fontes: [],
      ficticio: true
    };
  });
  // Alguns campos sem dado, para testar o tratamento de null.
  for (const r of registros) if (rng() < 0.04) r.amarelos = null;
  atletas.push(...registros);
  anterior[sel.selecao] = { edicao: sel.edicao, atletas: registros };
}

// ---------- prêmios fictícios por edição ----------
for (const edicao of EDICOES) {
  const daEdicao = atletas.filter((a) => a.edicao === edicao);
  if (!daEdicao.length) continue;
  const faseDe = (a) => selecoes.find((s) => s.selecao === a.selecao && s.edicao === edicao).campanha;
  const peso = { campea: 5, vice: 4, semifinal: 3, quartas: 2, oitavas: 1, grupos: 0 };
  const artilheira = [...daEdicao].sort((a, b) => b.gols - a.gols)[0];
  if (artilheira.gols > 0) artilheira.premios.push('Chuteira de Ouro');
  const melhor = [...daEdicao].filter((a) => a.posicao !== 'GOL')
    .sort((a, b) => (peso[faseDe(b)] * 2 + b.gols) - (peso[faseDe(a)] * 2 + a.gols))[0];
  melhor.premios.push('Bola de Ouro');
  const goleira = daEdicao.filter((a) => a.posicao === 'GOL').sort((a, b) => peso[faseDe(b)] - peso[faseDe(a)] || b.jogos - a.jogos)[0];
  goleira.premios.push('Luva de Ouro');
  // Seleção do torneio: atletas com mais jogos das seleções que foram mais longe.
  const candidatas = daEdicao.filter((a) => peso[faseDe(a)] >= 3 && a.jogos >= 4);
  for (const a of embaralhar(rng, candidatas).slice(0, 6)) a.premios.push('Seleção do torneio');
}

// ---------- Copa 2027 de TESTE (nada aqui é o sorteio oficial) ----------
const participantes2027 = embaralhar(rng, PAISES.slice(0, 32 + 6));
const repescagem = [];
for (let i = 0; i < 3; i++) {
  const [a, b] = [participantes2027[32 + i * 2], participantes2027[33 + i * 2]];
  repescagem.push({ vaga: `R${i + 1}`, confronto: [a[1], b[1]] });
}
const diretas = participantes2027.slice(0, 29);
const grupos = {};
const letras = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const gruposComVaga = embaralhar(rng, letras).slice(0, 3);
let k = 0;
for (const letra of letras) {
  grupos[letra] = [];
  const vaga = gruposComVaga.indexOf(letra);
  const vagas = 4 - (vaga >= 0 ? 1 : 0);
  for (let i = 0; i < vagas; i++) {
    const [codigo, nome] = diretas[k++];
    grupos[letra].push({ selecao: codigo, nome, pontos_ranking: Math.round(1450 + rng() * 650) });
  }
  if (vaga >= 0) {
    repescagem[vaga].grupo = letra;
    grupos[letra].splice(inteiro(rng, 0, 3), 0, { vaga: repescagem[vaga].vaga });
  }
}

const copa2027 = {
  ficticio: true,
  aviso: 'TESTE: grupos, repescagem, ranking e chaveamento INVENTADOS para o protótipo. Substituir pelos dados oficiais da FIFA (sorteio de 11/12/2026) na etapa 3.',
  fontes: [],
  repescagem,
  grupos,
  // Chaveamento fictício: quem enfrenta quem a partir das oitavas.
  mata_mata: {
    oitavas: [['1A', '2B'], ['1C', '2D'], ['1E', '2F'], ['1G', '2H'], ['1B', '2A'], ['1D', '2C'], ['1F', '2E'], ['1H', '2G']],
    quartas: [['O1', 'O2'], ['O3', 'O4'], ['O5', 'O6'], ['O7', 'O8']],
    semifinal: [['Q1', 'Q2'], ['Q3', 'Q4']],
    final: [['S1', 'S2']]
  }
};

const cabecalho = (lista) => ({ ficticio: true, aviso: AVISO, semente, registros: lista });
// Desde a etapa 3 os fictícios ficam em data/ficticio/ (os dados do jogo são reais).
// copa2027.json continua em data/ até entrarem os dados oficiais de 2027.
writeFileSync('data/ficticio/atletas.json', JSON.stringify(cabecalho(atletas), null, 2) + '\n');
writeFileSync('data/ficticio/selecoes.json', JSON.stringify(cabecalho(selecoes), null, 2) + '\n');
writeFileSync('data/copa2027.json', JSON.stringify(copa2027, null, 2) + '\n');
console.log(`Gerados (fictícios): ${selecoes.length} elencos, ${atletas.length} registros de atletas, ${new Set(atletas.map((a) => a.pessoa_id)).size} pessoas diferentes, Copa 2027 de teste com 8 grupos.`);
