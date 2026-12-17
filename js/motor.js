// Motor de simulação do Elas em Campo.
// Funções puras: recebem dados, configuração (config/motor.json) e um gerador
// aleatório. Rodam no navegador e no Node (scripts de simulação em massa).
//
// Regra importante: a força calculada aqui é INTERNA. Nunca deve aparecer na
// interface como nota ou "overall".

import { escolherPonderado } from './aleatorio.js';

export const POSICOES = ['GOL', 'LAT', 'ZAG', 'MEI', 'ATA'];
const SETOR_DA_POSICAO = { GOL: 'GOL', LAT: 'DEF', ZAG: 'DEF', MEI: 'MEI', ATA: 'ATA' };

export function setorDaPosicao(pos) { return SETOR_DA_POSICAO[pos]; }

// ---------------------------------------------------------------------------
// Força individual
// ---------------------------------------------------------------------------

/**
 * Força interna de uma atleta numa edição, só a partir de dados objetivos:
 * participação (minutos ou jogos), campanha da seleção, gols/assistências e prêmios.
 * Campos null simplesmente não contam (não são estimados).
 */
export function forcaAtleta(atleta, elenco, config) {
  const c = config.forca_atleta;
  const jogosSelecao = Math.max(1, elenco.jogos || 1);
  let participacao;
  if (atleta.minutos != null) participacao = atleta.minutos / (90 * jogosSelecao);
  else if (atleta.jogos != null) participacao = (atleta.jogos / jogosSelecao) * 0.8;
  else participacao = 0;
  participacao = Math.min(1, Math.max(0, participacao));

  const campanha = c.valor_campanha[elenco.campanha] ?? 0;

  const jogos = Math.max(1, atleta.jogos || 1);
  const producaoBruta = ((atleta.gols ?? 0) + 0.5 * (atleta.assistencias ?? 0)) / jogos;
  const producao = Math.min(1, producaoBruta / c.producao_maxima_por_jogo);

  const premios = Math.min(c.premios_maximos_contados, (atleta.premios || []).length);

  return c.base
    + c.peso_participacao * participacao
    + c.peso_campanha * campanha
    + c.peso_producao * producao
    + c.peso_por_premio * premios;
}

/** Multiplicador por jogar na posição do campo (penalidade fora de posição). */
export function adequacao(atleta, posicaoCampo, config) {
  const c = config.adequacao_posicao;
  const pos = atleta.posicao;
  if (pos === posicaoCampo) return c.mesma;
  if (pos === 'GOL' || posicaoCampo === 'GOL') return c.goleira_fora_do_gol_ou_linha_no_gol;
  if ((atleta.posicoes_secundarias || []).includes(posicaoCampo)) return c.secundaria;
  if ((c.vizinhas[pos] || []).includes(posicaoCampo)) return c.vizinha;
  return c.distante;
}

/** Texto curto sobre a adequação, para a interface (sem números de força). */
export function descreverAdequacao(atleta, posicaoCampo, config) {
  const a = adequacao(atleta, posicaoCampo, config);
  if (a >= 1) return { nivel: 'ok', texto: 'na posição' };
  if (a >= config.adequacao_posicao.secundaria) return { nivel: 'leve', texto: 'posição secundária (pequena penalidade)' };
  if (a >= config.adequacao_posicao.vizinha) return { nivel: 'media', texto: 'fora de posição (penalidade)' };
  return { nivel: 'forte', texto: 'muito fora de posição (penalidade grande)' };
}

// ---------------------------------------------------------------------------
// Propensão a cartões (shrinkage gama-Poisson por posição e edição)
// ---------------------------------------------------------------------------

/** Médias de cartões e faltas por jogo, por posição, em cada edição. */
export function mediasPorEdicao(atletas) {
  const acc = {};
  for (const a of atletas) {
    const k = `${a.edicao}|${a.posicao}`;
    acc[k] ??= { cartoes: 0, jogosC: 0, faltas: 0, jogosF: 0 };
    const jogos = a.jogos || 0;
    if (a.amarelos != null && jogos > 0) {
      acc[k].cartoes += a.amarelos + 2 * (a.vermelhos ?? 0);
      acc[k].jogosC += jogos;
    }
    if (a.faltas_cometidas != null && jogos > 0) {
      acc[k].faltas += a.faltas_cometidas;
      acc[k].jogosF += jogos;
    }
  }
  const medias = {};
  for (const [k, v] of Object.entries(acc)) {
    medias[k] = {
      cartoes: v.jogosC > 0 ? v.cartoes / v.jogosC : null,
      faltas: v.jogosF > 0 ? v.faltas / v.jogosF : null
    };
  }
  return medias;
}

/**
 * Propensão individual (1 = igual à média da posição naquela Copa).
 * taxa suavizada = (cartões + alfa) / (jogos + beta), com alfa = média * beta.
 * Com poucos jogos, a taxa fica perto da média da posição.
 */
export function propensaoCartao(atleta, medias, config) {
  const s = config.suavizacao_cartoes;
  const f = config.faltas_e_cartoes;
  const m = medias[`${atleta.edicao}|${atleta.posicao}`];
  const jogos = atleta.jogos || 0;
  const suavizar = (obs, media) => {
    const beta = s.beta_jogos;
    const alfa = media * beta;
    return ((obs + alfa) / (jogos + beta)) / media;
  };
  let prop = 1;
  if (m && m.cartoes && atleta.amarelos != null) {
    prop = suavizar(atleta.amarelos + 2 * (atleta.vermelhos ?? 0), m.cartoes);
  }
  if (m && m.faltas && atleta.faltas_cometidas != null) {
    const pf = suavizar(atleta.faltas_cometidas, m.faltas);
    prop = (1 - s.peso_faltas_quando_existir) * prop + s.peso_faltas_quando_existir * pf;
  }
  return Math.min(f.propensao_maxima, Math.max(f.propensao_minima, prop));
}

// ---------------------------------------------------------------------------
// Força do time
// ---------------------------------------------------------------------------

/**
 * Monta um "lado" de partida. jogadoras: [{ id, nome, posicaoCampo, forca, propensao }]
 * forca já deve vir multiplicada pela adequação à posição.
 */
export function criarLado({ nome, jogadoras, estilo = 'equilibrado', formacao = '4-4-2', multiplicador = 1, ehUsuario = false, vagasVazias = [], banco = [] }) {
  // O total nominal de cada setor conta todas as vagas da formação, inclusive
  // as que ficaram sem ninguém (suspensões sem reserva): elas contribuem com zero.
  // vagasVazias: posições das vagas sem jogadora, ex.: ['ZAG'].
  const nominal = { GOL: 0, DEF: 0, MEI: 0, ATA: 0 };
  for (const j of jogadoras) nominal[setorDaPosicao(j.posicaoCampo)]++;
  for (const pos of vagasVazias) nominal[setorDaPosicao(pos)]++;
  return {
    nome, estilo, formacao, multiplicador, ehUsuario,
    nominal,
    vagasVazias: vagasVazias.length,
    banco: banco.map((j) => ({ ...j })),
    jogadoras: jogadoras.map((j) => ({ ...j, ativa: true, amarelos: 0, entrouNoMinuto: 0 }))
  };
}

/** Força com cansaço, sem alterar a força base nem acumular entre partidas. */
export function forcaEmCampo(j, estilo, minuto, regra) {
  if (!regra?.ativo) return j.forca;
  const idade = Number.isInteger(j.idade) ? j.idade : regra.idade_neutra;
  const ajuste = Math.max(-regra.limite_ajuste_idade, Math.min(
    regra.limite_ajuste_idade, (idade - regra.idade_neutra) * regra.ajuste_por_ano
  ));
  const minutos = Math.max(0, minuto - (j.entrouNoMinuto ?? 0) - regra.minutos_sem_cansaco);
  const queda = minutos * regra.queda_por_minuto * (1 + ajuste) * (regra.fator_estilo[estilo] ?? 1);
  return j.forca * Math.max(0, 1 - queda);
}

function nomeParaTroca(j, categoria) {
  return j.nome ?? (j.numero == null ? categoria : `${categoria} ${j.numero}`);
}

/** Faz no máximo uma troca neste instante, sem repor vagas vazias ou expulsas. */
export function substituirPorCansaco(lado, indiceLado, minuto, regra) {
  if (!regra?.ativo || !regra.janelas.includes(minuto)) return null;
  const eps = 1e-9;
  const opcoes = [];
  for (const sai of lado.jogadoras) {
    if (!sai.ativa) continue;
    const atual = forcaEmCampo(sai, lado.estilo, minuto, regra);
    for (const [indice, entra] of lado.banco.entries()) {
      if (entra.posicaoCampo !== sai.posicaoCampo) continue;
      const ganho = entra.forca - atual;
      if (ganho + eps >= regra.ganho_minimo) opcoes.push({ sai, entra, indice, ganho });
    }
  }
  if (!opcoes.length) return null;
  opcoes.sort((a, b) => b.ganho - a.ganho);
  const melhor = opcoes[0];
  const { sai, entra, indice } = opcoes.find((o) =>
    melhor.ganho - o.ganho <= regra.margem_desempate_amarelo + eps && o.sai.amarelos > 0
  ) ?? melhor;
  sai.ativa = false;
  sai.substituida = true;
  lado.banco.splice(indice, 1);
  lado.jogadoras.push({ ...entra, ativa: true, amarelos: 0, entrouNoMinuto: minuto });
  return { tipo: 'substituicao', minuto, lado: indiceLado,
    saiu: sai.id, entrou: entra.id,
    nomeSaiu: nomeParaTroca(sai, 'Titular'), nomeEntrou: nomeParaTroca(entra, 'Reserva')
  };
}

/** Ataque, defesa e meio atuais de um lado (considera cansaço e expulsões). */
export function avaliarLado(lado, config, ruido = 0, minuto = 0) {
  const soma = { GOL: 0, DEF: 0, MEI: 0, ATA: 0 };
  let expulsas = lado.vagasVazias ?? 0; // jogadora a menos desde o início conta como expulsão
  for (const j of lado.jogadoras) {
    if (j.ativa) soma[setorDaPosicao(j.posicaoCampo)] += forcaEmCampo(j, lado.estilo, minuto, config.substituicoes);
    else if (!j.substituida) expulsas++;
  }
  const setor = {};
  for (const s of Object.keys(soma)) setor[s] = lado.nominal[s] > 0 ? soma[s] / lado.nominal[s] : 0;

  const comb = (pesos) => Object.entries(pesos).reduce((t, [s, p]) => t + p * setor[s], 0);
  const est = config.estilos[lado.estilo] ?? config.estilos.equilibrado;
  const bonus = config.formacoes_bonus[lado.formacao]?.[lado.estilo] ?? 1;
  const geral = (1 - config.expulsao.penalidade_geral * expulsas) * lado.multiplicador * bonus;

  return {
    ataque: comb(config.setores.ataque) * est.ataque * geral + ruido,
    defesa: comb(config.setores.defesa) * est.defesa * geral + ruido,
    meio: comb(config.setores.meio) * est.meio * geral + ruido
  };
}

/** Gols esperados (por 90 minutos) de A contra B. */
export function golsEsperados(avA, avB, config) {
  const g = config.gols;
  const lambda = g.media_por_time
    * Math.exp(g.sensibilidade * (avA.ataque - avB.defesa) / 10)
    * Math.exp(g.peso_meio * (avA.meio - avB.meio) / 10);
  return Math.min(g.lambda_maximo, Math.max(g.lambda_minimo, lambda));
}

function gaussiano(rng) {
  // Box–Muller
  const u = Math.max(1e-12, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// ---------------------------------------------------------------------------
// Partida minuto a minuto
// ---------------------------------------------------------------------------

/**
 * Simula 90 minutos e acréscimos entre dois lados.
 * opcoes: { arbitra: { perfil }, ruido, mataMata }
 * Devolve placar, eventos (gols, cartões, pênaltis) e, no mata-mata empatado, a disputa de pênaltis.
 */
export function simularPartida(ladoA, ladoB, opcoes, config, rng) {
  const perfil = config.arbitragem.perfis[opcoes.arbitra?.perfil ?? 'equilibrada'];
  const fc = config.faltas_e_cartoes;
  const lados = [ladoA, ladoB];
  const ruidos = [gaussiano(rng) * (opcoes.ruido ?? 0), gaussiano(rng) * (opcoes.ruido ?? 0)];
  const placar = [0, 0];
  const faltas = [0, 0];
  const eventos = [];
  let lambdas = null;
  const regrasAcrescimos = config.acrescimos;
  const segundosPorEvento = regrasAcrescimos?.segundos_por_evento;
  const maxEventosPorTempo = regrasAcrescimos?.max_eventos_contabilizados_por_tempo;
  if (!Number.isInteger(segundosPorEvento) || segundosPorEvento <= 0 ||
      !Number.isInteger(maxEventosPorTempo) || maxEventosPorTempo <= 0) {
    throw new RangeError('Configuração de acréscimos inválida.');
  }
  const duracaoIntervalo = segundosPorEvento / 60;
  const tiposComTempoPerdido = new Set([
    'gol', 'gol_penalti', 'penalti_perdido', 'amarelo',
    'segundo_amarelo', 'vermelho', 'substituicao'
  ]);
  const contarEventosDesde = (indice) => eventos.slice(indice)
    .filter((ev) => tiposComTempoPerdido.has(ev.tipo)).length;

  const regra = config.substituicoes;
  const recalcular = (minuto) => {
    const av = lados.map((l, i) => avaliarLado(l, config, ruidos[i], minuto));
    lambdas = [golsEsperados(av[0], av[1], config), golsEsperados(av[1], av[0], config)];
  };
  recalcular(0);

  const ativas = (l) => l.jogadoras.filter((j) => j.ativa);

  const registrarEvento = (evento, marco) => eventos.push({
    ...evento,
    minuto: marco.minuto,
    acrescimo: marco.acrescimo,
    tempoJogo: marco.tempoJogo
  });

  const marcarGol = (i, marco, tipo = 'gol', autora = null) => {
    const l = lados[i];
    const quem = autora ?? escolherPonderado(rng, ativas(l),
      ativas(l).map((j) => (fc.peso_posicao_gol[j.posicaoCampo] ?? 0.1) * j.forca));
    placar[i]++;
    registrarEvento({ tipo, lado: i, jogadora: quem?.id ?? null, nome: quem?.nome ?? null, placar: [...placar] }, marco);
  };

  const simularIntervalo = (marco, duracao, minutoCalculo, permiteSubstituicao) => {
    if (regra?.ativo && minutoCalculo > regra.minutos_sem_cansaco) {
      recalcular(Math.max(0, minutoCalculo - duracao));
    }
    for (let i = 0; i < 2; i++) {
      const outro = 1 - i;
      const l = lados[i];

      // Gol em jogada normal.
      if (rng() < lambdas[i] / 90 * duracao) marcarGol(i, marco);

      // Falta cometida pelo lado i.
      const est = config.estilos[l.estilo] ?? config.estilos.equilibrado;
      let taxaFalta = (fc.faltas_por_time_por_jogo / 90) * est.faltas * duracao;
      if (minutoCalculo >= fc.contexto_perdendo_fim_de_jogo.a_partir_do_minuto && placar[i] < placar[outro]) {
        taxaFalta *= fc.contexto_perdendo_fim_de_jogo.multiplicador_faltas;
      }
      if (rng() >= taxaFalta) continue;
      const candidatas = ativas(l);
      if (!candidatas.length) continue;
      const autora = escolherPonderado(rng, candidatas,
        candidatas.map((j) => (fc.peso_posicao_falta[j.posicaoCampo] ?? 1) * Math.sqrt(j.propensao)));
      faltas[i]++;

      // Pênalti marcado contra o lado i?
      if (rng() < fc.chance_penalti_por_falta * perfil.penalti) {
        const cobradoras = ativas(lados[outro]);
        const cobradora = [...cobradoras].sort((a, b) =>
          (config.penaltis.peso_cobradora[b.posicaoCampo] * b.forca) - (config.penaltis.peso_cobradora[a.posicaoCampo] * a.forca))[0];
        if (rng() < fc.conversao_penalti) {
          marcarGol(outro, marco, 'gol_penalti', cobradora);
        } else {
          registrarEvento({ tipo: 'penalti_perdido', lado: outro, jogadora: cobradora?.id ?? null, nome: cobradora?.nome ?? null }, marco);
        }
      }

      // Cartões.
      const r = rng();
      // A propensão entra metade na escolha de quem faz a falta e metade na
      // chance de cartão (raiz quadrada em cada um), para não contar duas vezes.
      const pVermelho = fc.chance_vermelho_direto_por_falta * perfil.vermelho_direto * Math.sqrt(autora.propensao);
      const pAmarelo = fc.chance_amarelo_por_falta * perfil.amarelo * Math.sqrt(autora.propensao);
      if (r < pVermelho) {
        autora.ativa = false;
        registrarEvento({ tipo: 'vermelho', lado: i, jogadora: autora.id, nome: autora.nome }, marco);
        recalcular(Math.max(0, minutoCalculo - duracao));
      } else if (r < pVermelho + pAmarelo) {
        autora.amarelos++;
        if (autora.amarelos >= 2) {
          autora.ativa = false;
          registrarEvento({ tipo: 'segundo_amarelo', lado: i, jogadora: autora.id, nome: autora.nome }, marco);
          recalcular(Math.max(0, minutoCalculo - duracao));
        } else {
          registrarEvento({ tipo: 'amarelo', lado: i, jogadora: autora.id, nome: autora.nome }, marco);
        }
      }
    }
    if (permiteSubstituicao) {
      for (const [i, lado] of lados.entries()) {
        const troca = substituirPorCansaco(lado, i, marco.minuto, regra);
        if (troca) registrarEvento(troca, marco);
      }
    }
  };

  const simularAcrescimo = (minutoBase, tempoBase, indiceInicio) => {
    let eventosNoPeriodo = contarEventosDesde(indiceInicio);
    let intervalos = 0;
    if (eventosNoPeriodo > maxEventosPorTempo) {
      throw new RangeError('Limite de eventos contabilizados no período excedido.');
    }
    while (intervalos < eventosNoPeriodo) {
      if (intervalos >= maxEventosPorTempo) {
        throw new RangeError('Limite de eventos contabilizados no período excedido.');
      }
      intervalos++;
      const segundosCorridos = intervalos * segundosPorEvento;
      const minutosCorridos = segundosCorridos / 60;
      const minutoCalculo = minutoBase + minutosCorridos;
      const marco = {
        minuto: minutoBase,
        acrescimo: Math.ceil(minutosCorridos),
        tempoJogo: tempoBase + minutosCorridos
      };
      simularIntervalo(marco, duracaoIntervalo, minutoCalculo, false);
      eventosNoPeriodo = contarEventosDesde(indiceInicio);
      if (eventosNoPeriodo > maxEventosPorTempo) {
        throw new RangeError('Limite de eventos contabilizados no período excedido.');
      }
    }
    return eventosNoPeriodo * segundosPorEvento;
  };

  for (let minuto = 1; minuto <= 45; minuto++) {
    const marco = { minuto, acrescimo: 0, tempoJogo: minuto };
    simularIntervalo(marco, 1, minuto, true);
  }
  const primeiroTempoSegundos = simularAcrescimo(45, 45, 0);

  const inicioSegundoTempo = eventos.length;
  for (let minuto = 46; minuto <= 90; minuto++) {
    const marco = {
      minuto,
      acrescimo: 0,
      tempoJogo: minuto + primeiroTempoSegundos / 60
    };
    simularIntervalo(marco, 1, minuto, true);
  }
  const segundoTempoSegundos = simularAcrescimo(90, 90 + primeiroTempoSegundos / 60, inicioSegundoTempo);

  const resultado = {
    placar, eventos, faltas, lambdas, penaltis: null,
    acrescimos: {
      primeiro_tempo_segundos: primeiroTempoSegundos,
      segundo_tempo_segundos: segundoTempoSegundos
    }
  };
  if (opcoes.mataMata && placar[0] === placar[1]) {
    resultado.penaltis = disputaPenaltis(ladoA, ladoB, config, rng);
  }
  resultado.vencedor = placar[0] > placar[1] ? 0 : placar[1] > placar[0] ? 1
    : resultado.penaltis ? resultado.penaltis.vencedor : null;
  return resultado;
}

/** Disputa de pênaltis: 5 cobranças alternadas e depois alternadas até decidir. */
export function disputaPenaltis(ladoA, ladoB, config, rng) {
  const p = config.penaltis;
  const lados = [ladoA, ladoB];
  const ordem = lados.map((l) => [...l.jogadoras.filter((j) => j.ativa)].sort((a, b) =>
    (p.peso_cobradora[b.posicaoCampo] * b.forca) - (p.peso_cobradora[a.posicaoCampo] * a.forca)));
  const goleira = lados.map((l) => {
    const ativas = l.jogadoras.filter((j) => j.ativa);
    return ativas.find((j) => j.posicaoCampo === 'GOL') ?? { ...ativas[ativas.length - 1], forca: (ativas[ativas.length - 1]?.forca ?? 50) * 0.3 };
  });
  const gols = [0, 0];
  const cobrancas = [];
  let rodada = 0;
  for (;;) {
    for (let i = 0; i < 2; i++) {
      const fila = ordem[i];
      const quem = fila[rodada % fila.length];
      const chance = Math.min(p.conversao_maxima, Math.max(p.conversao_minima,
        p.conversao_base + p.efeito_forca * (quem.forca - goleira[1 - i].forca)));
      const convertido = rng() < chance;
      if (convertido) gols[i]++;
      cobrancas.push({ lado: i, jogadora: quem.id, nome: quem.nome, convertido, placar: [...gols] });
      // Encerra antes das 5 se uma não alcança mais a outra.
      if (rodada < 5) {
        const restantes = (lado) => 5 - (rodada + (lado <= i ? 1 : 0));
        if (gols[0] + restantes(0) < gols[1] || gols[1] + restantes(1) < gols[0]) {
          return { gols, cobrancas, vencedor: gols[0] > gols[1] ? 0 : 1 };
        }
      }
    }
    rodada++;
    if (rodada >= 5 && gols[0] !== gols[1]) {
      return { gols, cobrancas, vencedor: gols[0] > gols[1] ? 0 : 1 };
    }
  }
}

// ---------------------------------------------------------------------------
// Jogos entre seleções controladas pelo computador (só força de equipe)
// ---------------------------------------------------------------------------

/** Lado genérico com 11 jogadoras de mesma força (adversárias de 2027 sem lista). */
export function ladoPorForca(nome, forca, multiplicador = 1) {
  const posicoes = ['GOL', 'LAT', 'ZAG', 'ZAG', 'LAT', 'MEI', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA'];
  return criarLado({
    nome,
    multiplicador,
    banco: POSICOES.map((pos, n) => ({
      id: null, nome: null, numero: n + 12, posicaoCampo: pos, forca, propensao: 1
    })),
    jogadoras: posicoes.map((pos, n) => ({
      id: null, nome: null, numero: n + 1, posicaoCampo: pos, forca, propensao: 1
    }))
  });
}

/** Simulação rápida, sem eventos, para os jogos que a pessoa não disputa. */
export function simularRapido(forcaA, forcaB, mataMata, config, rng, poissonFn) {
  const av = (f) => ({ ataque: f, defesa: f, meio: f });
  const la = golsEsperados(av(forcaA), av(forcaB), config);
  const lb = golsEsperados(av(forcaB), av(forcaA), config);
  const placar = [poissonFn(rng, la), poissonFn(rng, lb)];
  let vencedor = placar[0] > placar[1] ? 0 : placar[1] > placar[0] ? 1 : null;
  let penaltis = false;
  if (mataMata && vencedor === null) {
    penaltis = true;
    vencedor = rng() < 0.5 + 0.01 * (forcaA - forcaB) ? 0 : 1;
  }
  return { placar, vencedor, penaltis };
}
