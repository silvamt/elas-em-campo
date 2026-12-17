// Campanha de 7 jogos: 3 na fase de grupos e 4 no mata-mata.
// Dois modos: "copa2027" (vaga sorteada da repescagem) e "lendas" (Torneio das Lendas).
// O estado da campanha é um objeto simples, que pode ser salvo no navegador.

import { criarLado, ladoPorForca, simularPartida, simularRapido, avaliarLado } from './motor.js';
import { escalacaoDoJogo, jogadorasDoLado, bancoDoLado, melhorOnze, elencosUsados, vagasDaFormacao } from './escalacao.js';
import { sortearArbitra, sortearVaga, sortearAdversariasLendas } from './sorteio.js';
import { poisson } from './aleatorio.js';
import { multiplicadorQuiz } from './quiz.js';

export const USUARIO = 'USR';
export const FASES_MATA_MATA = ['oitavas', 'quartas', 'semifinal', 'final'];
export const NOMES_FASE = { grupos: 'Fase de grupos', oitavas: 'Oitavas de final', quartas: 'Quartas de final', semifinal: 'Semifinal', final: 'Final' };

// Ordem dos jogos num grupo de 4 (índices das seleções): 3 rodadas.
const RODADAS = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];

// ---------------------------------------------------------------------------
// Força de equipe das seleções controladas pelo computador
// ---------------------------------------------------------------------------

/**
 * Faixa de força das adversárias de 2027. Com "escala": "elencos", a faixa
 * segue os elencos reais do jogo: a mais fraca de 2027 fica no percentil
 * percentil_minimo das seleções históricas e a mais forte no percentil
 * percentil_maximo. Assim, ranking e atletas ficam na mesma régua.
 * Sem essa opção, usa forca_minima e forca_maxima fixas.
 */
const cacheEscala = new WeakMap();
export function escalaCopa2027(dados, config) {
  const c = config.copa2027_forca;
  if (c.escala !== 'elencos' || !dados) return { minima: c.forca_minima, maxima: c.forca_maxima };
  if (cacheEscala.has(dados)) return cacheEscala.get(dados);
  const forcas = dados.listaElencos.map((e) => forcaElenco(dados, e.id, config)).sort((a, b) => a - b);
  const em = (p) => forcas[Math.round(p * (forcas.length - 1))];
  const escala = { minima: em(c.percentil_minimo), maxima: em(c.percentil_maximo) };
  cacheEscala.set(dados, escala);
  return escala;
}

/**
 * Força de equipe de 2027 a partir do ranking FIFA feminino.
 * Com posicao_ranking (dado real): escala logarítmica da posição, porque a
 * diferença entre a 1ª e a 10ª pesa mais que entre a 60ª e a 70ª.
 * Com pontos_ranking (dados fictícios antigos): linear nos pontos.
 * referencia: todas as seleções de 2027 com ranking, para fixar os extremos.
 */
export function forcaPorRanking(time, referencia, escala) {
  const amplitude = escala.maxima - escala.minima;
  if (time.posicao_ranking != null) {
    const pos = referencia.map((t) => t.posicao_ranking).filter((p) => p != null);
    const [lo, hi] = [Math.log(Math.min(...pos)), Math.log(Math.max(...pos))];
    if (hi === lo) return escala.minima + amplitude / 2;
    return escala.maxima - amplitude * (Math.log(time.posicao_ranking) - lo) / (hi - lo);
  }
  const pts = referencia.map((t) => t.pontos_ranking).filter((p) => p != null);
  const [min, max] = [Math.min(...pts), Math.max(...pts)];
  if (max === min) return escala.minima + amplitude / 2;
  return escala.minima + amplitude * (time.pontos_ranking - min) / (max - min);
}

/** Força de equipe de um elenco histórico, a partir das próprias atletas. */
export function forcaElenco(dados, idElenco, config) {
  const lado = criarLado({ nome: idElenco, jogadoras: jogadorasDoLado(dados, melhorOnze(dados, idElenco, config), config) });
  const av = avaliarLado(lado, config);
  return (av.ataque + av.defesa + av.meio) / 3;
}

// ---------------------------------------------------------------------------
// Criação
// ---------------------------------------------------------------------------

/**
 * Cria a campanha. No modo Copa 2027 a vaga é sorteada aqui.
 * Devolve o estado inicial.
 */
export function criarCampanha({ modo, dificuldade, estilo, montagem, dados, copa, config, rng }) {
  const c = {
    modo, dificuldade, estilo,
    nomeTime: 'Seu time',
    vaga: null,
    grupo: null,          // { letra, times: [ {id, nome, forca, elenco?} ] }
    outrosGrupos: {},     // só no modo Copa 2027
    jogosGrupo: [],       // todos os jogos do grupo da pessoa: { rodada, a, b, placar }
    classificacaoFinal: {},
    chave: {},            // fase -> [{ a, b, placar, vencedor, penaltis }]
    jogos: [],            // jogos da pessoa: { numero, fase, adversaria, arbitra, resultado }
    jogoAtual: null,
    suspensas: [],        // ids suspensas no próximo jogo
    amarelos: {},         // amarelos acumulados por atleta
    enfrentadas: [],      // elencos já enfrentados (modo Lendas)
    situacao: 'em_andamento'
  };
  const usuario = { id: USUARIO, nome: c.nomeTime, usuario: true };

  if (modo === 'copa2027') {
    const vaga = sortearVaga(copa, rng);
    c.vaga = { vaga: vaga.vaga, grupo: vaga.grupo, confronto: vaga.confronto };
    // Referência do ranking: as seleções dos grupos e as da repescagem.
    const referencia = [
      ...Object.values(copa.grupos).flat().filter((t) => !t.vaga),
      ...copa.repescagem.flatMap((r) => r.selecoes ?? [])
    ];
    const escala = escalaCopa2027(dados, config);
    for (const [letra, times] of Object.entries(copa.grupos)) {
      const lista = times.map((t) => {
        if (t.vaga === vaga.vaga) return usuario;
        if (t.vaga) {
          // Outra vaga da repescagem: força média das duas seleções do confronto
          // (ou, sem ranking delas, um pouco acima da mínima).
          const r = copa.repescagem.find((x) => x.vaga === t.vaga);
          const forca = r.selecoes?.length
            ? r.selecoes.reduce((s, x) => s + forcaPorRanking(x, referencia, escala), 0) / r.selecoes.length
            : escala.minima + config.copa2027_forca.bonus_repescagem;
          return { id: t.vaga, nome: `Vencedora ${r.confronto.join('/')}`, forca };
        }
        return { id: t.selecao, nome: t.nome, forca: forcaPorRanking(t, referencia, escala) };
      });
      if (letra === vaga.grupo) c.grupo = { letra, times: lista };
      else c.outrosGrupos[letra] = lista;
    }
  } else {
    // Torneio das Lendas: 3 seleções históricas completas no grupo.
    const proibidos = elencosUsados(montagem, dados);
    const adv = sortearAdversariasLendas(dados, proibidos, 3, rng);
    c.enfrentadas = adv.map((e) => e.id);
    c.grupo = {
      letra: 'A',
      times: [usuario, ...adv.map((e) => ({ id: e.id, nome: `${e.nome} ${e.edicao}`, elenco: e.id, forca: forcaElenco(dados, e.id, config) }))]
    };
  }

  // Coloca a pessoa na posição 0 do grupo e monta os jogos.
  const t = c.grupo.times;
  const iu = t.findIndex((x) => x.usuario);
  [t[0], t[iu]] = [t[iu], t[0]];
  RODADAS.forEach((pares, rodada) => {
    for (const [i, j] of pares) c.jogosGrupo.push({ rodada, a: t[i].id, b: t[j].id, placar: null });
  });
  return c;
}

// ---------------------------------------------------------------------------
// Tabela do grupo
// ---------------------------------------------------------------------------

export function tabelaGrupo(times, jogos) {
  const linhas = Object.fromEntries(times.map((t) => [t.id, { id: t.id, nome: t.nome, usuario: !!t.usuario, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, pts: 0 }]));
  for (const jg of jogos) {
    if (!jg.placar) continue;
    const [ga, gb] = jg.placar;
    const a = linhas[jg.a];
    const b = linhas[jg.b];
    a.j++; b.j++; a.gp += ga; a.gc += gb; b.gp += gb; b.gc += ga;
    if (ga > gb) { a.v++; b.d++; a.pts += 3; } else if (gb > ga) { b.v++; a.d++; b.pts += 3; } else { a.e++; b.e++; a.pts++; b.pts++; }
  }
  // Critérios do protótipo: pontos, saldo, gols pró. (Confronto direto e
  // demais critérios oficiais ficam para quando houver o regulamento conferido.)
  return Object.values(linhas).sort((x, y) => y.pts - x.pts || (y.gp - y.gc) - (x.gp - x.gc) || y.gp - x.gp);
}

/** Ordem final, com desempate aleatório quando tudo é igual. */
function classificar(times, jogos, rng) {
  const tab = tabelaGrupo(times, jogos);
  const chave = (l) => `${l.pts}|${l.gp - l.gc}|${l.gp}`;
  const desempate = Object.fromEntries(tab.map((l) => [l.id, rng()]));
  return tab.sort((x, y) => (chave(x) === chave(y) ? desempate[x.id] - desempate[y.id] : 0) || y.pts - x.pts || (y.gp - y.gc) - (x.gp - x.gc) || y.gp - x.gp);
}

// ---------------------------------------------------------------------------
// Próximo jogo
// ---------------------------------------------------------------------------

function timePorId(c, id) {
  for (const t of c.grupo.times) if (t.id === id) return t;
  for (const g of Object.values(c.outrosGrupos)) for (const t of g) if (t.id === id) return t;
  for (const fase of Object.values(c.chave)) for (const p of fase) for (const t of [p.timeA, p.timeB]) if (t?.id === id) return t;
  return null;
}

/** Prepara o próximo jogo da pessoa (adversária e árbitra). Devolve null se a campanha acabou. */
export function prepararProximoJogo(c, dados, config, rng) {
  if (c.situacao !== 'em_andamento') return null;
  if (c.jogoAtual) return c.jogoAtual;
  const numero = c.jogos.length + 1;
  let fase;
  let adversaria;
  if (numero <= 3) {
    fase = 'grupos';
    const jg = c.jogosGrupo.find((j) => j.rodada === numero - 1 && (j.a === USUARIO || j.b === USUARIO));
    adversaria = timePorId(c, jg.a === USUARIO ? jg.b : jg.a);
  } else {
    fase = FASES_MATA_MATA[numero - 4];
    const par = c.chave[fase].find((p) => p.a === USUARIO || p.b === USUARIO);
    adversaria = par.a === USUARIO ? par.timeB : par.timeA;
  }
  c.jogoAtual = { numero, fase, adversaria, arbitra: sortearArbitra(config, rng) };
  return c.jogoAtual;
}

// ---------------------------------------------------------------------------
// Jogar
// ---------------------------------------------------------------------------

/** Lado da adversária para a partida da pessoa. */
function ladoAdversaria(c, adversaria, dados, config) {
  // No Torneio das Lendas as adversárias são elencos completos (e no mata-mata
  // as mais fortes do sorteio): um ajuste próprio deixa a dificuldade parecida
  // com a da Copa 2027 (config/motor.json, "lendas_forca").
  const extra = c.modo === 'lendas' ? (config.lendas_forca?.multiplicador ?? 1) : 1;
  const mult = config.dificuldade[c.dificuldade].forca_adversaria * extra;
  if (adversaria.elenco) {
    const linhas = melhorOnze(dados, adversaria.elenco, config);
    const ids = dados.elencos[adversaria.elenco].atletas.map((a) => a.id);
    const banco = bancoDoLado(dados, ids, linhas, config);
    return criarLado({ nome: adversaria.nome, jogadoras: jogadorasDoLado(dados, linhas, config), banco, multiplicador: mult });
  }
  return ladoPorForca(adversaria.nome, adversaria.forca, mult);
}

/**
 * Joga o jogo atual da pessoa. montagem: time montado. Devolve o registro do jogo.
 * Depois atualiza suspensões, simula os outros jogos da rodada e avança a campanha.
 */
export function jogarJogoAtual(c, montagem, dados, config, rng) {
  const jogo = c.jogoAtual;
  if (!jogo) throw new Error('Nenhum jogo preparado.');
  const bonusQuiz = multiplicadorQuiz(jogo.quiz?.correta, config.quiz.bonus_forca_acerto);
  const suspensas = new Set(c.suspensas);
  const { linhas, vazias } = escalacaoDoJogo(montagem, suspensas);
  const ladoUsuario = criarLado({
    nome: c.nomeTime,
    jogadoras: jogadorasDoLado(dados, linhas, config),
    banco: bancoDoLado(dados, Object.values(montagem.reservas), linhas, config, suspensas, false),
    estilo: c.estilo,
    formacao: montagem.formacao,
    multiplicador: bonusQuiz,
    ehUsuario: true,
    vagasVazias: vazias.map((id) => vagasDaFormacao(montagem.formacao).find((v) => v.id === id).posicao)
  });
  const ladoAdv = ladoAdversaria(c, jogo.adversaria, dados, config);
  const mataMata = jogo.fase !== 'grupos';
  const r = simularPartida(ladoUsuario, ladoAdv, {
    arbitra: jogo.arbitra,
    ruido: config.dificuldade[c.dificuldade].ruido,
    mataMata
  }, config, rng);

  const registro = {
    ...jogo,
    bonusQuiz,
    escalacao: linhas.map((l) => ({ atleta: l.atleta, vaga: l.vaga, substituiu: l.substituiu })),
    vagasSemJogadora: vazias,
    suspensasNoJogo: [...suspensas],
    placar: r.placar,
    eventos: r.eventos,
    acrescimos: r.acrescimos,
    faltas: r.faltas,
    penaltis: r.penaltis,
    venceu: r.vencedor === 0,
    empate: r.vencedor === null
  };
  c.jogos.push(registro);
  c.jogoAtual = null;

  atualizarSuspensoes(c, registro, config);

  if (!mataMata) {
    const jg = c.jogosGrupo.find((j) => j.rodada === jogo.numero - 1 && (j.a === USUARIO || j.b === USUARIO));
    jg.placar = jg.a === USUARIO ? r.placar : [r.placar[1], r.placar[0]];
    // O outro jogo da mesma rodada do grupo.
    for (const outro of c.jogosGrupo.filter((j) => j.rodada === jogo.numero - 1 && j !== jg)) {
      outro.placar = simularRapido(timePorId(c, outro.a).forca, timePorId(c, outro.b).forca, false, config, rng, poisson).placar;
    }
    if (jogo.numero === 3) encerrarFaseDeGrupos(c, dados, config, rng);
  } else {
    const par = c.chave[jogo.fase].find((p) => p.a === USUARIO || p.b === USUARIO);
    const usuarioEhA = par.a === USUARIO;
    par.placar = usuarioEhA ? r.placar : [r.placar[1], r.placar[0]];
    par.penaltis = r.penaltis ? (usuarioEhA ? r.penaltis.gols : [r.penaltis.gols[1], r.penaltis.gols[0]]) : null;
    par.vencedor = registro.venceu ? USUARIO : (usuarioEhA ? par.b : par.a);
    if (!registro.venceu) {
      c.situacao = 'eliminada';
    } else if (jogo.fase === 'final') {
      c.situacao = 'campea';
    } else {
      avancarMataMata(c, jogo.fase, dados, config, rng);
    }
  }
  return registro;
}

/** Vermelho suspende; acúmulo de amarelos também (regra provisória em config.suspensao). */
function atualizarSuspensoes(c, registro, config) {
  const s = config.suspensao;
  // Quem cumpriu suspensão neste jogo volta.
  const novas = new Set();
  const porAtleta = {};
  for (const ev of registro.eventos) {
    if (ev.lado !== 0 || !ev.jogadora || ev.tipo === 'substituicao') continue;
    porAtleta[ev.jogadora] ??= [];
    porAtleta[ev.jogadora].push(ev.tipo);
  }
  for (const [id, tipos] of Object.entries(porAtleta)) {
    if (tipos.includes('vermelho') || tipos.includes('segundo_amarelo')) {
      if (s.jogos_por_vermelho > 0) novas.add(id);
      // Os dois amarelos que viraram vermelho não entram no acúmulo.
      if (tipos.includes('vermelho') && tipos.includes('amarelo')) c.amarelos[id] = (c.amarelos[id] ?? 0) + 1;
    } else if (tipos.includes('amarelo')) {
      c.amarelos[id] = (c.amarelos[id] ?? 0) + 1;
    }
    if ((c.amarelos[id] ?? 0) >= s.amarelos_para_suspensao) {
      novas.add(id);
      c.amarelos[id] = 0;
    }
  }
  c.suspensas = [...novas];
  if (registro.fase === s.zerar_amarelos_depois_da_fase) c.amarelos = {};
}

function encerrarFaseDeGrupos(c, dados, config, rng) {
  // Classificação do grupo da pessoa.
  const ordem = classificar(c.grupo.times, c.jogosGrupo, rng);
  c.classificacaoFinal[c.grupo.letra] = ordem.map((l) => l.id);
  const pos = ordem.findIndex((l) => l.id === USUARIO);
  if (pos > 1) { c.situacao = 'eliminada'; c.eliminadaNoGrupo = true; return; }

  if (c.modo === 'copa2027') {
    // Simula os outros grupos inteiros.
    for (const [letra, times] of Object.entries(c.outrosGrupos)) {
      const jogos = [];
      RODADAS.forEach((pares, rodada) => {
        for (const [i, j] of pares) {
          jogos.push({ rodada, a: times[i].id, b: times[j].id, placar: simularRapido(times[i].forca, times[j].forca, false, config, rng, poisson).placar });
        }
      });
      c.classificacaoFinal[letra] = classificar(times, jogos, rng).map((l) => l.id);
      c.outrosGrupos[letra] = times;
      c.jogosOutrosGrupos ??= {};
      c.jogosOutrosGrupos[letra] = jogos;
    }
    c.chave.oitavas = c.copa.mata_mata.oitavas.map(([x, y]) => {
      const id = (cod) => c.classificacaoFinal[cod[1]][Number(cod[0]) - 1];
      return parDe(c, id(x), id(y));
    });
  } else {
    c.chave.oitavas = [novoParLendas(c, 'oitavas', dados, config, rng)];
  }
}

function parDe(c, a, b) {
  return { a, b, timeA: timePorId(c, a), timeB: timePorId(c, b), placar: null, vencedor: null, penaltis: null };
}

function novoParLendas(c, fase, dados, config, rng) {
  // Mata-mata das Lendas: nova adversária a cada fase, das mais fortes do sorteio.
  const proibidos = new Set([...c.enfrentadas, ...c.elencosDoTime]);
  const [e] = sortearAdversariasLendas(dados, proibidos, 1, rng, true, (id) => forcaElenco(dados, id, config));
  c.enfrentadas.push(e.id);
  const adv = { id: e.id, nome: `${e.nome} ${e.edicao}`, elenco: e.id, forca: forcaElenco(dados, e.id, config) };
  return { a: USUARIO, b: e.id, timeA: { id: USUARIO, nome: c.nomeTime, usuario: true }, timeB: adv, placar: null, vencedor: null, penaltis: null };
}

function avancarMataMata(c, faseAtual, dados, config, rng) {
  const proxima = FASES_MATA_MATA[FASES_MATA_MATA.indexOf(faseAtual) + 1];
  if (c.modo === 'lendas') {
    c.chave[proxima] = [novoParLendas(c, proxima, dados, config, rng)];
    return;
  }
  // Simula os outros jogos da fase.
  for (const p of c.chave[faseAtual]) {
    if (p.vencedor) continue;
    const r = simularRapido(p.timeA.forca, p.timeB.forca, true, config, rng, poisson);
    p.placar = r.placar;
    p.penaltis = r.penaltis;
    p.vencedor = r.vencedor === 0 ? p.a : p.b;
  }
  const prefixo = { oitavas: 'O', quartas: 'Q', semifinal: 'S' }[faseAtual];
  c.chave[proxima] = c.copa.mata_mata[proxima].map(([x, y]) => {
    const v = (cod) => c.chave[faseAtual][Number(cod.slice(prefixo.length)) - 1].vencedor;
    return parDe(c, v(x), v(y));
  });
}

// ---------------------------------------------------------------------------
// Resumo
// ---------------------------------------------------------------------------

export function resumoCampanha(c, dados) {
  const artilharia = {};
  let amarelos = 0;
  let vermelhos = 0;
  let maisRigorosa = null;
  for (const j of c.jogos) {
    let cartoesNoJogo = 0;
    for (const ev of j.eventos) {
      if (['amarelo', 'segundo_amarelo', 'vermelho'].includes(ev.tipo)) cartoesNoJogo++;
      if (ev.lado !== 0) continue;
      if ((ev.tipo === 'gol' || ev.tipo === 'gol_penalti') && ev.jogadora) artilharia[ev.jogadora] = (artilharia[ev.jogadora] ?? 0) + 1;
      // Segundo amarelo = mais um amarelo mostrado e uma expulsão (o acúmulo
      // para suspensão é tratado à parte, em atualizarSuspensoes).
      if (ev.tipo === 'amarelo' || ev.tipo === 'segundo_amarelo') amarelos++;
      if (ev.tipo === 'segundo_amarelo' || ev.tipo === 'vermelho') vermelhos++;
    }
    const ordemPerfil = { rigorosa: 3, equilibrada: 2, permissiva: 1 };
    if (!maisRigorosa || cartoesNoJogo > maisRigorosa.cartoes
      || (cartoesNoJogo === maisRigorosa.cartoes && ordemPerfil[j.arbitra.perfil] > ordemPerfil[maisRigorosa.perfil])) {
      maisRigorosa = { ...j.arbitra, cartoes: cartoesNoJogo, jogo: j.numero };
    }
  }
  const artilheiras = Object.entries(artilharia)
    .map(([id, gols]) => ({ id, nome: dados.atleta[id].nome_esportivo, gols }))
    .sort((a, b) => b.gols - a.gols);
  const vitorias = c.jogos.filter((j) => j.venceu && !j.penaltis).length;
  const ultimo = c.jogos[c.jogos.length - 1];
  let resultado;
  if (c.situacao === 'campea') resultado = 'Campeã';
  else if (c.situacao === 'eliminada') resultado = ultimo.fase === 'grupos' ? 'Eliminada na fase de grupos' : ultimo.fase === 'final' ? 'Vice-campeã' : `Eliminada: ${NOMES_FASE[ultimo.fase].toLowerCase()}`;
  else resultado = 'Em andamento';
  return {
    resultado,
    jogos: c.jogos.length,
    vitorias,
    golsPro: c.jogos.reduce((s, j) => s + j.placar[0], 0),
    golsContra: c.jogos.reduce((s, j) => s + j.placar[1], 0),
    artilheiras,
    amarelos,
    vermelhos,
    maisRigorosa,
    // Campanha perfeita: 7 vitórias no tempo normal (vitória nos pênaltis não conta).
    perfeita: c.situacao === 'campea' && vitorias === 7
  };
}

/** Ponto de entrada usado pela interface e pelos scripts. */
export function iniciarCampanha(opcoes) {
  const c = criarCampanha(opcoes);
  // Guarda dados auxiliares necessários depois (cópia leve, serializável).
  c.copa = opcoes.modo === 'copa2027' ? { mata_mata: opcoes.copa.mata_mata } : null;
  c.elencosDoTime = [...elencosUsados(opcoes.montagem, opcoes.dados)];
  return c;
}
