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

/**
 * Em que ponto a montagem está. Cada atleta escolhida vai para a posição dela:
 * primeiro como titular e, com as vagas de titular dessa posição cheias, como
 * reserva do setor. Não há fases separadas para titulares e banco.
 */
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
export function elencosUsados(m, dados) {
  return new Set(escolhidas(m).map((id) => dados.atleta[id].elenco));
}

export function vagasLivres(m) {
  return vagasDaFormacao(m.formacao).filter((v) => !m.titulares[v.id]);
}

/**
 * Para onde uma atleta iria se fosse escolhida agora: a primeira vaga livre de
 * titular na posição dela; senão, a reserva do setor; senão, nenhum lugar (null).
 */
export function destinoDaAtleta(m, atleta) {
  const vaga = vagasLivres(m).find((v) => v.posicao === atleta.posicao);
  if (vaga) return { tipo: 'titular', vaga: vaga.id, posicao: atleta.posicao };
  if (!m.reservas[atleta.posicao]) return { tipo: 'reserva', setor: atleta.posicao, posicao: atleta.posicao };
  return null;
}

/**
 * Atletas de um elenco, cada uma com o destino que teria e se pode ser escolhida.
 * motivo: 'usada' (mesma pessoa já está no time, em qualquer edição) ou
 * 'posicao_cheia' (titular e reserva dessa posição já escolhidas).
 */
export function atletasDoElenco(dados, idElenco, m) {
  const usadas = pessoasUsadas(m, dados);
  return dados.elencos[idElenco].atletas.map((a) => {
    const destino = destinoDaAtleta(m, a);
    const motivo = usadas.has(a.pessoa_id) ? 'usada' : (destino ? null : 'posicao_cheia');
    return { ...a, destino, motivo, disponivel: !motivo };
  });
}

/** Sorteia seleção + edição. Só sorteia elencos com alguém que ainda cabe no time. */
export function sortearElenco(dados, m, rng) {
  const candidatos = dados.listaElencos.filter((e) => atletasDoElenco(dados, e.id, m).some((a) => a.disponivel));
  if (!candidatos.length) throw new Error('Nenhum elenco tem atleta que caiba no time.');
  const e = escolher(rng, candidatos);
  m.sorteio = e.id;
  return e;
}

/**
 * O sorteio da montagem é automático: se falta elenco sorteado (início, depois
 * de cada escolha, ao tirar alguém de um time já completo) ou se ninguém do
 * elenco atual cabe mais no time, sorteia outro. Time completo: não sorteia.
 * Devolve true quando sorteou.
 */
export function garantirSorteio(dados, m, rng) {
  if (etapaMontagem(m).tipo === 'completa') { m.sorteio = null; return false; }
  if (m.sorteio && atletasDoElenco(dados, m.sorteio, m).some((a) => a.disponivel)) return false;
  sortearElenco(dados, m, rng);
  return true;
}

/** Coloca a atleta no destino dela (titular da posição ou reserva do setor). */
export function escolherAtleta(dados, m, idAtleta) {
  const a = dados.atleta[idAtleta];
  if (pessoasUsadas(m, dados).has(a.pessoa_id)) throw new Error('Atleta já está no time.');
  const destino = destinoDaAtleta(m, a);
  if (!destino) throw new Error('Titular e reserva dessa posição já foram escolhidas.');
  if (destino.tipo === 'titular') m.titulares[destino.vaga] = idAtleta;
  else m.reservas[destino.setor] = idAtleta;
  m.sorteio = null;
  return destino;
}

/**
 * Tira uma atleta do time durante a montagem. Se ela era titular e a posição
 * tem reserva, a reserva sobe para titular (mantém a regra "primeira escolhida
 * é a titular, segunda é a reserva").
 */
export function removerAtleta(m, idAtleta) {
  const vaga = Object.keys(m.titulares).find((v) => m.titulares[v] === idAtleta);
  if (vaga) {
    const pos = vagasDaFormacao(m.formacao).find((v) => v.id === vaga).posicao;
    m.titulares[vaga] = m.reservas[pos] ?? null;
    m.reservas[pos] = null;
    return;
  }
  const setor = Object.keys(m.reservas).find((s) => m.reservas[s] === idAtleta);
  if (setor) m.reservas[setor] = null;
}

/**
 * Escolha automática dentro do elenco sorteado (botão de escalar reservas e
 * script de simulação). Usa a força interna sem exibi-la e prefere preencher
 * vagas de titular. somenteReservas: só considera quem iria para o banco.
 */
export function escolhaAutomatica(dados, m, somenteReservas = false) {
  let melhor = null;
  for (const a of atletasDoElenco(dados, m.sorteio, m)) {
    if (!a.disponivel || (somenteReservas && a.destino.tipo !== 'reserva')) continue;
    const valor = dados.forca[a.id] * (a.destino.tipo === 'titular' ? 1 : 0.5);
    if (!melhor || valor > melhor.valor) melhor = { atleta: a, valor };
  }
  return melhor;
}

/** Completa automaticamente as reservas que faltam (só depois das 11 titulares). */
export function escalarReservasAutomaticamente(dados, m, rng) {
  if (vagasLivres(m).length) throw new Error('Escolha as titulares antes.');
  while (etapaMontagem(m).tipo !== 'completa') {
    if (!m.sorteio || !escolhaAutomatica(dados, m, true)) sortearElenco(dados, m, rng);
    escolherAtleta(dados, m, escolhaAutomatica(dados, m, true).atleta.id);
  }
}

/** Completa toda a montagem automaticamente (script de simulação). */
export function montarAutomaticamente(dados, m, rng) {
  while (etapaMontagem(m).tipo !== 'completa') {
    sortearElenco(dados, m, rng);
    escolherAtleta(dados, m, escolhaAutomatica(dados, m).atleta.id);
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

