// Importa a Copa do Mundo Feminina de 2015 (Canadá) a partir das tabelas do
// FBref transcritas em scripts/fontes/fbref-2015/ (um CSV por seleção), e grava
// em data/atletas.json e data/selecoes.json sem mexer nas outras edições.
//
// Regras do projeto (CLAUDE.md, seção 4):
// - nenhum número inventado: jogos, minutos, gols, assistências e cartões vêm do
//   CSV de cada seleção; a fonte de cada seleção está em selecoes.json;
// - campo sem dado = null (faltas não existem no FBref para 2015; o Japão não
//   tem assistências nem cartões por atleta, ver selecoes.json);
// - correções só com fonte (lista "correcoes" em selecoes.json);
// - entram só as atletas que entraram em campo (pelo menos 1 jogo).
//
// Posições: o FBref só diz GK, DF, MF ou FW. GK vira goleira, MF meio-campista,
// FW atacante. DF vira zagueira, com lateral como posição secundária, porque a
// fonte não separa zagueira de lateral. Quando a mesma pessoa jogou a Copa de
// 2019 ou 2023 (mesma seleção e nome compatível), ela herda a posição detalhada
// do StatsBomb e o mesmo pessoa_id, para a ficha juntar as Copas dela.
//
// Uso: node scripts/importar-fbref-2015.js
// (rodar depois do importar-statsbomb.js, se ele for rodado de novo)

import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerJson, gravarDados, slug } from './carregar-node.js';

const EDICAO = 2015;
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const pasta = join(raiz, 'scripts/fontes/fbref-2015');
const meta = JSON.parse(readFileSync(join(pasta, 'selecoes.json'), 'utf8'));

// CSV simples, com campos entre aspas quando têm vírgula.
function lerCsv(arquivo) {
  const linhas = readFileSync(arquivo, 'utf8').trim().split('\n');
  const campos = (l) => [...l.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].slice(0, -1).map((m) => m[2] ?? m[1]);
  const cab = campos(linhas[0]);
  return linhas.slice(1).map((l) => Object.fromEntries(campos(l).map((v, i) => [cab[i], v])));
}
const num = (v) => (v === undefined || v === '' ? null : Number(v));

const SETOR = { GK: 'GOL', DF: 'ZAG', MF: 'MEI', FW: 'ATA' };
function posicoes(pos) {
  const codigos = pos.split(',').map((s) => s.trim());
  const lista = [];
  for (const c of codigos) {
    if (!SETOR[c]) throw new Error(`Posição desconhecida: ${c}`);
    lista.push(SETOR[c]);
    if (c === 'DF') lista.push('LAT');
  }
  const unicas = [...new Set(lista)];
  return { posicao: unicas[0], posicoes_secundarias: unicas.slice(1) };
}

// Ligação com as edições do StatsBomb: mesma seleção e nome compatível.
const normal = (s) => slug(s).split('-').filter(Boolean);
const outras = lerJson('data/atletas.json').registros.filter((a) => a.edicao !== EDICAO && a.pessoa_id.startsWith('sb-'));
function pessoaLigada(codigo, nome) {
  const manual = meta.ligacoes_manuais.find((l) => l.selecao === codigo && l.fbref === nome);
  if (manual) {
    const achadas = outras.filter((a) => a.selecao === codigo && a.nome_esportivo === manual.statsbomb).sort((x, y) => y.edicao - x.edicao);
    if (!achadas.length) throw new Error(`Ligação manual sem atleta: ${codigo} ${manual.statsbomb}`);
    return achadas[0];
  }
  const t = normal(nome);
  const candidatas = new Map();
  for (const a of outras.filter((x) => x.selecao === codigo)) {
    const u = normal(a.nome_esportivo);
    const igual = t.join(' ') === u.join(' ');
    // Nome do FBref contido no do StatsBomb (ou o contrário), começando pelo mesmo nome.
    const contido = t[0] === u[0] && (t.every((p) => u.includes(p)) || u.every((p) => t.includes(p)));
    if (igual || contido) {
      const atual = candidatas.get(a.pessoa_id);
      if (!atual || a.edicao > atual.edicao) candidatas.set(a.pessoa_id, a);
    }
  }
  return candidatas.size === 1 ? [...candidatas.values()][0] : null; // ambígua = sem ligação
}

const selecoes = [];
const atletas = [];
const ligacoes = [];
const arquivos = readdirSync(pasta).filter((f) => f.endsWith('.csv')).sort();
for (const arq of arquivos) {
  const codigo = arq.slice(0, 3);
  const s = meta.selecoes[codigo];
  if (!s) throw new Error(`Seleção sem dados em selecoes.json: ${codigo}`);
  const fontesSelecao = [...[s.fonte].flat(), `Gols conferidos (soma por seleção) no RSSSF: ${meta.rsssf}`];
  selecoes.push({ id: `${codigo.toLowerCase()}-${EDICAO}`, selecao: codigo, nome: s.nome, edicao: EDICAO, campanha: s.campanha, jogos: s.jogos, resultado_final: s.resultado, fontes: [...[s.fonte].flat(), meta.rsssf] });
  for (const l of lerCsv(join(pasta, arq))) {
    if (!(num(l.mp) > 0)) continue; // não entrou em campo
    const ligada = pessoaLigada(codigo, l.player);
    if (ligada) ligacoes.push(`${codigo} ${l.player} = ${ligada.nome_esportivo} (${ligada.edicao})`);
    const pos = ligada ? { posicao: ligada.posicao, posicoes_secundarias: ligada.posicoes_secundarias } : posicoes(l.pos);
    const r = {
      id: '',
      pessoa_id: ligada ? ligada.pessoa_id : `fb-${codigo.toLowerCase()}-${slug(l.player)}`,
      nome_esportivo: l.player,
      selecao: codigo,
      edicao: EDICAO,
      ...pos,
      jogos: num(l.mp),
      minutos: num(l.min),
      gols: num(l.gls),
      assistencias: num(l.ast),
      premios: [],
      amarelos: num(l.crdy),
      vermelhos: num(l.crdr),
      faltas_cometidas: null,
      faltas_sofridas: null,
      curiosidade: null,
      fontes: [...fontesSelecao]
    };
    if (ligada) r.fontes.push(`Posição detalhada herdada da Copa de ${ligada.edicao} (StatsBomb Open Data)`);
    atletas.push(r);
  }
}

const achar = (codigo, nome) => {
  const a = atletas.find((x) => x.selecao === codigo && x.nome_esportivo === nome);
  if (!a) throw new Error(`Atleta não encontrada: ${codigo} ${nome}`);
  return a;
};
for (const c of meta.correcoes) {
  const a = achar(c.selecao, c.atleta);
  a[c.campo] = c.valor;
  a.fontes.push(`${c.campo}: ${c.fonte}`);
}
for (const p of meta.premios) {
  const a = achar(p.selecao, p.atleta);
  a.premios.push(p.premio);
  if (!a.fontes.includes(meta.fonte_premios)) a.fontes.push(meta.fonte_premios);
}

console.log(`Copa ${EDICAO}: ${selecoes.length} seleções, ${atletas.length} atletas que entraram em campo.`);
console.log(`Ligadas a 2019/2023 (${ligacoes.length}):\n  ${ligacoes.join('\n  ')}`);
const total = gravarDados([EDICAO], selecoes, atletas);
console.log(`Gravado: ${total.selecoes} seleções e ${total.atletas} registros de atletas.`);
