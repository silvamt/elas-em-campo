// Organiza os dados carregados (atletas, seleções) em índices úteis para o jogo.
// Função pura: o carregamento por fetch fica em app.js e, no Node, nos scripts.

import { forcaAtleta, mediasPorEdicao, propensaoCartao } from './motor.js';

/**
 * atletasJson e selecoesJson: conteúdo de data/atletas.json e data/selecoes.json.
 * Devolve { elencos, listaElencos, atleta, atletas, forca, propensao, copasDaPessoa, elencosDaPessoa, ficticio }.
 */
export function indexarDados(atletasJson, selecoesJson, config, idades = {}) {
  const atletas = atletasJson.registros;
  const elencos = {};
  for (const s of selecoesJson.registros) {
    elencos[s.id] = { ...s, atletas: [] };
  }
  const atleta = {};
  for (const a of atletas) {
    const idElenco = `${a.selecao.toLowerCase()}-${a.edicao}`;
    if (!elencos[idElenco]) throw new Error(`Atleta ${a.id} sem seleção/edição correspondente (${idElenco}).`);
    elencos[idElenco].atletas.push(a);
    atleta[a.id] = { ...a, elenco: idElenco };
  }
  const medias = mediasPorEdicao(atletas);
  const forca = {};
  const propensao = {};
  for (const a of Object.values(atleta)) {
    forca[a.id] = forcaAtleta(a, elencos[a.elenco], config);
    propensao[a.id] = propensaoCartao(a, medias, config);
  }
  // Copas e títulos de cada pessoa (para a ficha) e elencos em que ela jogou
  // (para o Torneio das Lendas não pôr a mesma pessoa dos dois lados).
  const copasDaPessoa = {};
  const elencosDaPessoa = {};
  for (const a of Object.values(atleta)) {
    copasDaPessoa[a.pessoa_id] ??= [];
    copasDaPessoa[a.pessoa_id].push({ edicao: a.edicao, campanha: elencos[a.elenco].campanha });
    (elencosDaPessoa[a.pessoa_id] ??= []).push(a.elenco);
  }
  return {
    elencos,
    listaElencos: Object.values(elencos),
    atleta,
    atletas: Object.values(atleta), // lista, para o sorteio por vaga da montagem
    forca,
    idades,
    propensao,
    copasDaPessoa,
    elencosDaPessoa,
    ficticio: Boolean(atletasJson.ficticio || selecoesJson.ficticio)
  };
}

/** Ficha objetiva de uma atleta (só números reais do registro, nunca a força interna). */
export function fichaAtleta(dados, id) {
  const a = dados.atleta[id];
  const copas = (dados.copasDaPessoa[a.pessoa_id] || []).sort((x, y) => x.edicao - y.edicao);
  return {
    nome: a.nome_esportivo,
    posicao: a.posicao,
    posicoesSecundarias: a.posicoes_secundarias || [],
    selecao: dados.elencos[a.elenco].nome,
    edicao: a.edicao,
    copas: copas.map((c) => c.edicao),
    titulos: copas.filter((c) => c.campanha === 'campea').map((c) => c.edicao),
    jogos: a.jogos,
    minutos: a.minutos,
    gols: a.gols,
    assistencias: a.assistencias,
    amarelos: a.amarelos,
    vermelhos: a.vermelhos,
    faltasCometidas: a.faltas_cometidas,
    faltasSofridas: a.faltas_sofridas,
    premios: a.premios || [],
    curiosidade: a.curiosidade,
    fontes: a.fontes || [],
    ficticio: Boolean(a.ficticio)
  };
}
