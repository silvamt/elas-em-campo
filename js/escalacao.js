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

// Ordem das rodadas do banco: uma por setor.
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

/** Em que ponto a montagem está. */
export function etapaMontagem(m) {
  const vagas = Object.keys(m.titulares);
  const preenchidas = vagas.filter((v) => m.titulares[v]).length;
  if (preenchidas < vagas.length) return { tipo: 'titular', numero: preenchidas + 1, total: vagas.length };
  const setor = SETORES_BANCO.find((s) => !m.reservas[s]);
  if (setor) return { tipo: 'reserva', numero: SETORES_BANCO.indexOf(setor) + 1, total: SETORES_BANCO.length, setor };
  return { tipo: 'completa' };
}

/** Ids de atletas e de pessoas já escolhidas (para não repetir a mesma atleta). */
export function escolhidas(m) {
  return [...Object.values(m.titulares), ...Object.values(m.reservas)].filter(Boolean);
}

export function pessoasUsadas(m, dados) {
  return new Set(escolhidas(m).map((id) => dados.atleta[id].pessoa_id));
}

/** Elencos (seleção + edição) de onde saiu alguma atleta do time. */
export function elencosUsados(m, dados) {
  return new Set(escolhidas(m).map((id) => dados.atleta[id].elenco));
}

/** Atletas de um elenco, marcando quem já foi escolhida (mesma pessoa, qualquer edição). */
export function atletasDoElenco(dados, idElenco, m) {
  const usadas = pessoasUsadas(m, dados);
  return dados.elencos[idElenco].atletas.map((a) => ({ ...a, disponivel: !usadas.has(a.pessoa_id) }));
}

/** Sorteia seleção + edição. Só sorteia elencos que ainda têm alguém disponível. */
export function sortearElenco(dados, m, rng) {
  const usadas = pessoasUsadas(m, dados);
  const candidatos = dados.listaElencos.filter((e) => e.atletas.some((a) => !usadas.has(a.pessoa_id)));
  const e = escolher(rng, candidatos);
  m.sorteio = e.id;
  return e;
}

export function vagasLivres(m) {
  return vagasDaFormacao(m.formacao).filter((v) => !m.titulares[v.id]);
}

export function escolherTitular(m, idAtleta, idVaga) {
  if (m.titulares[idVaga]) throw new Error('Vaga já ocupada.');
  m.titulares[idVaga] = idAtleta;
  m.sorteio = null;
}

export function escolherReserva(m, idAtleta) {
  const etapa = etapaMontagem(m);
  if (etapa.tipo !== 'reserva') throw new Error('Não é hora de escolher reserva.');
  m.reservas[etapa.setor] = idAtleta;
  m.sorteio = null;
}

/** Melhor vaga livre para uma atleta (a de maior adequação). */
export function melhorVaga(m, atleta, config) {
  const livres = vagasLivres(m);
  return livres.sort((a, b) => adequacao(atleta, b.posicao, config) - adequacao(atleta, a.posicao, config))[0];
}

/**
 * Escolha automática dentro do elenco sorteado (usada pelo botão de escalar
 * reservas e pelo script de simulação). Usa a força interna sem exibi-la.
 */
export function escolhaAutomatica(dados, m, config, setor = null) {
  const lista = atletasDoElenco(dados, m.sorteio, m).filter((a) => a.disponivel);
  let melhor = null;
  for (const a of lista) {
    const vaga = setor ? { posicao: setor } : melhorVaga(m, a, config);
    const valor = dados.forca[a.id] * adequacao(a, vaga.posicao, config);
    if (!melhor || valor > melhor.valor) melhor = { atleta: a, vaga, valor };
  }
  return melhor;
}

/** Completa automaticamente todas as rodadas de banco que faltam. */
export function escalarReservasAutomaticamente(dados, m, config, rng) {
  for (;;) {
    const etapa = etapaMontagem(m);
    if (etapa.tipo !== 'reserva') return;
    if (!m.sorteio) sortearElenco(dados, m, rng);
    const e = escolhaAutomatica(dados, m, config, etapa.setor);
    escolherReserva(m, e.atleta.id);
  }
}

/** Completa toda a montagem automaticamente (script de simulação). */
export function montarAutomaticamente(dados, m, config, rng) {
  while (etapaMontagem(m).tipo === 'titular') {
    sortearElenco(dados, m, rng);
    const e = escolhaAutomatica(dados, m, config);
    escolherTitular(m, e.atleta.id, e.vaga.id);
  }
  escalarReservasAutomaticamente(dados, m, config, rng);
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
      propensao: dados.propensao[a.id]
    };
  });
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

