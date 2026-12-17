// Montagem do time (titulares e banco) e escalação de cada jogo.
// O estado da montagem é um objeto simples, que pode ser salvo no navegador.

import { adequacao } from './motor.js';
import { escolher } from './aleatorio.js';

export const NOMES_POSICAO = { GOL: 'Goleira', LAT: 'Lateral', ZAG: 'Zagueira', MEI: 'Meio-campista', ATA: 'Atacante' };

// Formações: quantas atletas de cada posição.
export const FORMACOES = {
  '4-4-2': { GOL: 1, LAT: 2, ZAG: 2, MEI: 4, ATA: 2 },
  '4-3-3': { GOL: 1, LAT: 2, ZAG: 2, MEI: 3, ATA: 3 },
  '3-5-2': { GOL: 1, LAT: 2, ZAG: 3, MEI: 3, ATA: 2 },
  '4-5-1': { GOL: 1, LAT: 2, ZAG: 2, MEI: 5, ATA: 1 }
};

// Setores do banco: uma reserva por setor.
export const SETORES_BANCO = ['GOL', 'LAT', 'ZAG', 'MEI', 'ATA'];

/** Lista de vagas (slots) de uma formação, ex.: [{id:'LAT1', posicao:'LAT'}, ...]. */
export function vagasDaFormacao(formacao) {
  const vagas = [];
  for (const [pos, qtd] of Object.entries(FORMACOES[formacao])) {
    for (let i = 1; i <= qtd; i++) vagas.push({ id: qtd > 1 ? `${pos}${i}` : pos, posicao: pos });
  }
  return vagas;
}

export function criarMontagem(formacao) {
  const titulares = {};
  for (const v of vagasDaFormacao(formacao)) titulares[v.id] = null;
  return { formacao, titulares, reservas: { GOL: null, LAT: null, ZAG: null, MEI: null, ATA: null }, sorteio: null };
}

/** Em que ponto a montagem está (titulares primeiro, depois o banco). */
export function etapaMontagem(m) {
  const vagas = Object.keys(m.titulares);
  const titulares = vagas.filter((v) => m.titulares[v]).length;
  const reservas = SETORES_BANCO.filter((s) => m.reservas[s]).length;
  const total = vagas.length + SETORES_BANCO.length;
  if (titulares + reservas === total) return { tipo: 'completa' };
  return {
    tipo: 'montando',
    numero: titulares + reservas + 1,
    total,
    titulares: { feitas: titulares, total: vagas.length },
    reservas: { feitas: reservas, total: SETORES_BANCO.length }
  };
}

/** Ids de atletas e de pessoas já escolhidas (para não repetir a mesma atleta). */
export function escolhidas(m) {
  return [...Object.values(m.titulares), ...Object.values(m.reservas)].filter(Boolean);
}

export function pessoasUsadas(m, dados) {
  return new Set(escolhidas(m).map((id) => dados.atleta[id].pessoa_id));
}

/** Elencos (seleção + edição) de onde saiu alguma atleta do time. */
/**
 * Elencos (seleção + edição) de onde saíram as atletas do time: o da edição
 * escolhida e também os das outras Copas que a mesma pessoa jogou, para o
 * Torneio das Lendas nunca sortear uma adversária com uma atleta do time.
 */
export function elencosUsados(m, dados) {
  const usados = new Set();
  for (const id of escolhidas(m)) {
    const a = dados.atleta[id];
    usados.add(a.elenco);
    for (const e of dados.elencosDaPessoa?.[a.pessoa_id] ?? []) usados.add(e);
  }
  return usados;
}

export function vagasLivres(m) {
  return vagasDaFormacao(m.formacao).filter((v) => !m.titulares[v.id]);
}

/**
 * Montagem por vaga (pedido do Marcus, 16/12/2026): para cada vaga sorteiam-se
 * OPCOES_POR_SORTEIO atletas da posição, cada uma de um país diferente, e a
 * pessoa escolhe uma. O país da atleta escolhida sai dos sorteios seguintes
 * (o país inteiro, em todas as edições), para o time ficar misturado.
 * Ordem das vagas: titulares na ordem da formação, depois o banco.
 */
export const OPCOES_POR_SORTEIO = 4;

/** Próxima vaga a preencher, ou null com o time completo. */
export function proximaVaga(m) {
  const livre = vagasLivres(m)[0];
  if (livre) return { tipo: 'titular', vaga: livre.id, posicao: livre.posicao };
  const setor = SETORES_BANCO.find((s) => !m.reservas[s]);
  return setor ? { tipo: 'reserva', setor, posicao: setor } : null;
}

/** Países (código da seleção) de onde já saiu alguma atleta do time. */
export function paisesUsados(m, dados) {
  return new Set(escolhidas(m).map((id) => dados.atleta[id].selecao));
}

/**
 * Para onde uma atleta iria se fosse escolhida agora: a vaga da vez, se ela é
 * da posição dessa vaga; senão, nenhum lugar (null).
 */
export function destinoDaAtleta(m, atleta) {
  const v = proximaVaga(m);
  if (!v || v.posicao !== atleta.posicao) return null;
  return v;
}

/** Atletas que podem sair no sorteio da vaga da vez. */
export function candidatasDaVaga(dados, m) {
  const v = proximaVaga(m);
  if (!v) return [];
  const pessoas = pessoasUsadas(m, dados);
  const paises = paisesUsados(m, dados);
  return dados.atletas.filter((a) => a.posicao === v.posicao && !pessoas.has(a.pessoa_id) && !paises.has(a.selecao));
}

/**
 * Sorteia as opções da vaga da vez: países diferentes, uma atleta de cada
 * (qualquer edição). Guarda em m.sorteio = { vaga, posicao, opcoes: [ids] }.
 * A força interna não entra no sorteio.
 */
export function sortearOpcoes(dados, m, rng, quantidade = OPCOES_POR_SORTEIO) {
  const v = proximaVaga(m);
  const porPais = new Map();
  for (const a of candidatasDaVaga(dados, m)) {
    if (!porPais.has(a.selecao)) porPais.set(a.selecao, []);
    porPais.get(a.selecao).push(a);
  }
  if (!porPais.size) throw new Error(`Nenhuma atleta disponível para a vaga de ${NOMES_POSICAO[v.posicao]}.`);
  const paises = [...porPais.keys()];
  const opcoes = [];
  while (opcoes.length < quantidade && paises.length) {
    const pais = paises.splice(Math.floor(rng() * paises.length), 1)[0];
    opcoes.push(escolher(rng, porPais.get(pais)).id);
  }
  m.sorteio = { vaga: v.tipo === 'titular' ? v.vaga : `banco-${v.setor}`, posicao: v.posicao, opcoes };
  return m.sorteio;
}

/** Chave da vaga da vez, no mesmo formato de m.sorteio.vaga. */
function chaveDaVaga(v) { return v.tipo === 'titular' ? v.vaga : `banco-${v.setor}`; }

/**
 * O sorteio é automático: ao entrar na tela e depois de cada escolha sai um
 * novo sorteio para a vaga da vez. Time completo: não sorteia.
 * Um sorteio salvo (formato antigo ou de outra vaga) é refeito.
 * Devolve true quando sorteou.
 */
export function garantirSorteio(dados, m, rng) {
  const v = proximaVaga(m);
  if (!v) { m.sorteio = null; return false; }
  const s = m.sorteio;
  if (s && typeof s === 'object' && s.vaga === chaveDaVaga(v) && s.opcoes?.length) return false;
  sortearOpcoes(dados, m, rng);
  return true;
}

/** Opções do sorteio atual, com os dados de cada atleta. */
export function opcoesDoSorteio(dados, m) {
  return (m.sorteio?.opcoes ?? []).map((id) => dados.atleta[id]);
}

/** Coloca a atleta escolhida na vaga da vez. Só aceita uma das opções sorteadas. */
export function escolherAtleta(dados, m, idAtleta) {
  const a = dados.atleta[idAtleta];
  if (!m.sorteio?.opcoes?.includes(idAtleta)) throw new Error('Essa atleta não está no sorteio desta vaga.');
  if (pessoasUsadas(m, dados).has(a.pessoa_id)) throw new Error('Atleta já está no time.');
  const destino = destinoDaAtleta(m, a);
  if (!destino) throw new Error('Essa atleta não é da posição desta vaga.');
  if (destino.tipo === 'titular') m.titulares[destino.vaga] = idAtleta;
  else m.reservas[destino.setor] = idAtleta;
  m.sorteio = null;
  return destino;
}

/**
 * Escolha automática entre as opções sorteadas (botão de escalar reservas e
 * script de simulação). Usa a força interna sem exibi-la.
 */
export function escolhaAutomatica(dados, m) {
  let melhor = null;
  for (const a of opcoesDoSorteio(dados, m)) {
    if (!melhor || dados.forca[a.id] > dados.forca[melhor.id]) melhor = a;
  }
  return melhor;
}

/** Completa automaticamente as reservas que faltam (só depois das 11 titulares). */
export function escalarReservasAutomaticamente(dados, m, rng) {
  if (vagasLivres(m).length) throw new Error('Escolha as titulares antes.');
  while (proximaVaga(m)) {
    garantirSorteio(dados, m, rng);
    escolherAtleta(dados, m, escolhaAutomatica(dados, m).id);
  }
}

/** Completa toda a montagem automaticamente (script de simulação). */
export function montarAutomaticamente(dados, m, rng) {
  while (proximaVaga(m)) {
    garantirSorteio(dados, m, rng);
    escolherAtleta(dados, m, escolhaAutomatica(dados, m).id);
  }
}

/**
 * Montagem ao acaso (modo preguiça, pedido do Marcus em 17/12/2026): em cada
 * vaga sai o sorteio normal de 4 atletas e o jogo escolhe qualquer uma delas,
 * sem olhar a força. Também serve ao script de simulação para comparar.
 */
export function montarAoAcaso(dados, m, rng) {
  while (proximaVaga(m)) {
    garantirSorteio(dados, m, rng);
    const ops = m.sorteio.opcoes;
    escolherAtleta(dados, m, ops[Math.floor(rng() * ops.length)]);
  }
}

/** Troca manual permanente entre uma titular e a reserva de um setor. */
export function trocarTitularReserva(m, idVaga, setorReserva) {
  const t = m.titulares[idVaga];
  m.titulares[idVaga] = m.reservas[setorReserva];
  m.reservas[setorReserva] = t;
}

// Quando falta a reserva do mesmo setor, a ordem de preferência das outras.
const ALTERNATIVAS = {
  GOL: ['ZAG', 'LAT', 'MEI', 'ATA'],
  LAT: ['ZAG', 'MEI', 'ATA', 'GOL'],
  ZAG: ['LAT', 'MEI', 'ATA', 'GOL'],
  MEI: ['LAT', 'ATA', 'ZAG', 'GOL'],
  ATA: ['MEI', 'LAT', 'ZAG', 'GOL']
};

/**
 * Escalação de um jogo considerando suspensas.
 * Titular suspensa -> reserva do mesmo setor; se ela já estiver em campo ou
 * suspensa, entra reserva de outro setor (com penalidade de posição).
 * Devolve [{ vaga, posicao, atleta, substituiu|null }] e as vagas que ficaram sem ninguém.
 */
export function escalacaoDoJogo(m, suspensas) {
  const usadas = new Set();
  const linhas = [];
  const vazias = [];
  for (const v of vagasDaFormacao(m.formacao)) {
    const t = m.titulares[v.id];
    if (t && !suspensas.has(t)) { linhas.push({ vaga: v.id, posicao: v.posicao, atleta: t, substituiu: null }); continue; }
    const ordem = [v.posicao, ...ALTERNATIVAS[v.posicao]];
    const setor = ordem.find((s) => m.reservas[s] && !suspensas.has(m.reservas[s]) && !usadas.has(s));
    if (setor) {
      usadas.add(setor);
      linhas.push({ vaga: v.id, posicao: v.posicao, atleta: m.reservas[setor], substituiu: t, setorReserva: setor });
    } else {
      vazias.push(v.id);
    }
  }
  return { linhas, vazias };
}

/** Converte a escalação num "lado" do motor (força multiplicada pela adequação). */
export function jogadorasDoLado(dados, linhas, config) {
  return linhas.map((l) => {
    const a = dados.atleta[l.atleta];
    return {
      id: a.id,
      nome: a.nome_esportivo,
      posicaoCampo: l.posicao,
      forca: dados.forca[a.id] * adequacao(a, l.posicao, config),
      propensao: dados.propensao[a.id],
      idade: dados.idades?.[a.id]
    };
  });
}

/** Reservas elegíveis, sem duplicar quem está em campo ou está suspensa. */
export function bancoDoLado(dados, ids, linhas, config, suspensas = new Set(), umaPorPosicao = true) {
  const escaladas = new Set(linhas.map((l) => l.atleta));
  const banco = new Map();
  for (const id of ids) {
    const a = dados.atleta[id];
    if (!a || escaladas.has(id) || suspensas.has(id)) continue;
    if (!umaPorPosicao) {
      banco.set(id, { atleta: id, posicao: a.posicao });
      continue;
    }
    const anterior = banco.get(a.posicao);
    if (!anterior || dados.forca[id] > dados.forca[anterior.atleta]) {
      banco.set(a.posicao, { atleta: id, posicao: a.posicao });
    }
  }
  return jogadorasDoLado(dados, [...banco.values()], config);
}

/** Melhor onze de um elenco histórico adversário (para o Torneio das Lendas). */
export function melhorOnze(dados, idElenco, config, formacao = '4-4-2') {
  const disponiveis = [...dados.elencos[idElenco].atletas];
  const linhas = [];
  // Preenche primeiro as vagas com quem é da posição, por força.
  for (const v of vagasDaFormacao(formacao)) {
    disponiveis.sort((a, b) => dados.forca[b.id] * adequacao(b, v.posicao, config) - dados.forca[a.id] * adequacao(a, v.posicao, config));
    const a = disponiveis.shift();
    linhas.push({ vaga: v.id, posicao: v.posicao, atleta: a.id, substituiu: null });
  }
  return linhas;
}

