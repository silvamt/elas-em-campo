// Valida os dados do jogo: esquema, IDs únicos, posições válidas, fontes,
// consistência entre atletas e seleções, e a estrutura de copa2027.json.
//
// Regra do projeto: todo registro REAL precisa de pelo menos uma fonte.
// Registros fictícios (protótipo) precisam estar marcados com "ficticio": true.
//
// Uso: node scripts/validar-dados.js   (sai com código 1 se houver erro)

import { lerJson } from './carregar-node.js';

const POSICOES = ['GOL', 'LAT', 'ZAG', 'MEI', 'ATA'];
const EDICOES = [1991, 1995, 1999, 2003, 2007, 2011, 2015, 2019, 2023, 2027];
const CAMPANHAS = ['grupos', 'oitavas', 'quartas', 'semifinal', 'vice', 'campea'];
const PREMIOS = ['Bola de Ouro', 'Bola de Prata', 'Bola de Bronze', 'Chuteira de Ouro', 'Chuteira de Prata', 'Chuteira de Bronze', 'Luva de Ouro', 'Seleção do torneio', 'Melhor jovem'];
const NUMERICOS = ['jogos', 'minutos', 'gols', 'assistencias', 'amarelos', 'vermelhos', 'faltas_cometidas', 'faltas_sofridas'];
const CAMPOS_ATLETA = ['id', 'pessoa_id', 'nome_esportivo', 'selecao', 'edicao', 'posicao', 'posicoes_secundarias', ...NUMERICOS, 'premios', 'curiosidade', 'fontes'];
const PROIBIDOS = ['data_nascimento', 'nascimento', 'endereco', 'cpf', 'foto', 'imagem', 'overall', 'nota'];

const erros = [];
const avisos = [];
const erro = (m) => erros.push(m);
const aviso = (m) => avisos.push(m);

function fontesValidas(reg, rotulo) {
  if (reg.ficticio === true) return; // dado de teste, marcado como tal
  if (!Array.isArray(reg.fontes) || reg.fontes.length === 0) erro(`${rotulo}: sem fonte registrada (dado real precisa de fonte).`);
  else for (const f of reg.fontes) if (typeof f !== 'string' || !f.trim()) erro(`${rotulo}: fonte vazia ou inválida.`);
}

// ---------- seleções ----------
const selecoesJson = lerJson('data/selecoes.json');
const selecoes = selecoesJson.registros ?? [];
const idsSel = new Set();
for (const s of selecoes) {
  const r = `seleção ${s.id}`;
  if (idsSel.has(s.id)) erro(`${r}: id repetido.`);
  idsSel.add(s.id);
  if (s.id !== `${String(s.selecao).toLowerCase()}-${s.edicao}`) erro(`${r}: id deveria ser "<seleção>-<edição>".`);
  if (!EDICOES.includes(s.edicao)) erro(`${r}: edição inválida (${s.edicao}).`);
  if (!s.nome) erro(`${r}: sem nome.`);
  if (s.campanha != null && !CAMPANHAS.includes(s.campanha)) erro(`${r}: campanha inválida (${s.campanha}).`);
  if (s.jogos != null && (!Number.isInteger(s.jogos) || s.jogos < 1 || s.jogos > 7)) erro(`${r}: número de jogos inválido.`);
  fontesValidas(s, r);
}

// ---------- atletas ----------
const atletasJson = lerJson('data/atletas.json');
const atletas = atletasJson.registros ?? [];
const ids = new Set();
const nomePorPessoa = {};
const pessoaPorElenco = {};
const elencoContagem = {};
for (const a of atletas) {
  const r = `atleta ${a.id}`;
  for (const c of CAMPOS_ATLETA) if (!(c in a)) erro(`${r}: campo obrigatório ausente "${c}" (use null quando não houver dado).`);
  for (const c of PROIBIDOS) if (c in a) erro(`${r}: campo não permitido "${c}" (dados pessoais ou nota subjetiva).`);
  if (ids.has(a.id)) erro(`${r}: id repetido.`);
  ids.add(a.id);
  if (!POSICOES.includes(a.posicao)) erro(`${r}: posição inválida (${a.posicao}).`);
  for (const p of a.posicoes_secundarias ?? []) {
    if (!POSICOES.includes(p)) erro(`${r}: posição secundária inválida (${p}).`);
    if (p === a.posicao) aviso(`${r}: posição secundária igual à principal.`);
  }
  if (!EDICOES.includes(a.edicao)) erro(`${r}: edição inválida.`);
  const idElenco = `${String(a.selecao).toLowerCase()}-${a.edicao}`;
  if (!idsSel.has(idElenco)) erro(`${r}: seleção/edição ${idElenco} não existe em selecoes.json.`);
  elencoContagem[idElenco] = (elencoContagem[idElenco] ?? 0) + 1;
  for (const c of NUMERICOS) {
    const v = a[c];
    if (v !== null && v !== undefined && (!Number.isInteger(v) || v < 0)) erro(`${r}: "${c}" deve ser inteiro >= 0 ou null.`);
  }
  if (a.minutos != null && a.jogos != null && a.minutos > a.jogos * 120) erro(`${r}: minutos maior que jogos × 120.`);
  if (a.jogos === 0 && a.minutos > 0) erro(`${r}: minutos sem jogos.`);
  for (const p of a.premios ?? []) if (!PREMIOS.includes(p)) aviso(`${r}: prêmio não reconhecido "${p}".`);
  // Mesma pessoa = mesmo nome esportivo; e não pode aparecer duas vezes no mesmo elenco.
  if (nomePorPessoa[a.pessoa_id] && nomePorPessoa[a.pessoa_id] !== a.nome_esportivo) erro(`${r}: pessoa_id ${a.pessoa_id} com nomes diferentes.`);
  nomePorPessoa[a.pessoa_id] = a.nome_esportivo;
  pessoaPorElenco[idElenco] ??= new Set();
  if (pessoaPorElenco[idElenco].has(a.pessoa_id)) erro(`${r}: a mesma pessoa aparece duas vezes em ${idElenco}.`);
  pessoaPorElenco[idElenco].add(a.pessoa_id);
  if (a.curiosidade && a.ficticio !== true && !(a.fontes ?? []).length) erro(`${r}: curiosidade sem fonte.`);
  fontesValidas(a, r);
}
for (const s of selecoes) {
  const n = elencoContagem[s.id] ?? 0;
  if (n < 11) erro(`seleção ${s.id}: só ${n} atletas (mínimo 11 para montar um time adversário).`);
  const porPos = {};
  for (const a of atletas.filter((x) => `${x.selecao.toLowerCase()}-${x.edicao}` === s.id)) porPos[a.posicao] = (porPos[a.posicao] ?? 0) + 1;
  if (!porPos.GOL) erro(`seleção ${s.id}: sem goleira.`);
}

// ---------- Copa 2027 ----------
const copa = lerJson('data/copa2027.json');
const letras = Object.keys(copa.grupos ?? {});
if (letras.length !== 8) erro(`copa2027: esperava 8 grupos, encontrei ${letras.length}.`);
const vagasNosGrupos = [];
const selecoes2027 = new Set();
for (const [l, times] of Object.entries(copa.grupos ?? {})) {
  if (times.length !== 4) erro(`copa2027 grupo ${l}: ${times.length} seleções (esperava 4).`);
  for (const t of times) {
    if (t.vaga) { vagasNosGrupos.push(t.vaga); continue; }
    if (!t.selecao || !t.nome) erro(`copa2027 grupo ${l}: seleção sem código ou nome.`);
    if (selecoes2027.has(t.selecao)) erro(`copa2027: ${t.selecao} em mais de um grupo.`);
    selecoes2027.add(t.selecao);
    if (typeof t.posicao_ranking !== 'number' && typeof t.pontos_ranking !== 'number') erro(`copa2027 ${t.selecao}: sem posição nem pontos do ranking.`);
  }
}
if ((copa.repescagem ?? []).length !== 3) erro('copa2027: esperava 3 vagas de repescagem.');
for (const r of copa.repescagem ?? []) {
  if (!vagasNosGrupos.includes(r.vaga)) erro(`copa2027: vaga ${r.vaga} não aparece em nenhum grupo.`);
  if (!letras.includes(r.grupo) || !copa.grupos[r.grupo].some((t) => t.vaga === r.vaga)) erro(`copa2027: vaga ${r.vaga} indica o grupo ${r.grupo}, mas não está nele.`);
  if (!Array.isArray(r.confronto) || r.confronto.length !== 2) erro(`copa2027: vaga ${r.vaga} sem confronto de 2 seleções.`);
  for (const x of r.selecoes ?? []) if (selecoes2027.has(x.selecao)) erro(`copa2027: ${x.selecao} está num grupo e também na repescagem.`);
}
const mm = copa.mata_mata ?? {};
const tamanhos = { oitavas: 8, quartas: 4, semifinal: 2, final: 1 };
for (const [f, n] of Object.entries(tamanhos)) if ((mm[f] ?? []).length !== n) erro(`copa2027: ${f} deveria ter ${n} jogos.`);
const posicoesOitavas = (mm.oitavas ?? []).flat();
for (const l of letras) for (const p of ['1', '2']) if (!posicoesOitavas.includes(p + l)) erro(`copa2027: ${p}${l} fora das oitavas.`);
fontesValidas(copa, 'copa2027');
if (copa.ranking) fontesValidas(copa.ranking, 'copa2027 ranking');
if (copa.provisorio || copa.mata_mata?.provisorio) avisos.push('copa2027: chaveamento do mata-mata provisório, sem fonte oficial.');

// ---------- relatório ----------
const ficticios = atletas.filter((a) => a.ficticio).length + selecoes.filter((s) => s.ficticio).length + (copa.ficticio ? 1 : 0);
const comNull = {};
for (const a of atletas) for (const c of NUMERICOS) if (a[c] == null) comNull[c] = (comNull[c] ?? 0) + 1;
console.log('Validação dos dados');
console.log(`  seleções/edições: ${selecoes.length} | atletas (registros): ${atletas.length} | pessoas: ${Object.keys(nomePorPessoa).length}`);
console.log(`  edições presentes: ${[...new Set(selecoes.map((s) => s.edicao))].sort().join(', ')}`);
console.log(`  campos sem dado (null): ${Object.entries(comNull).map(([c, n]) => `${c}=${n}`).join(', ') || 'nenhum'}`);
if (ficticios) console.log(`  AVISO: ${ficticios} registro(s) marcados como FICTÍCIOS (dados de teste, sem fonte).`);
for (const a of avisos) console.log(`  aviso: ${a}`);
if (erros.length) {
  console.log(`\n${erros.length} erro(s):`);
  for (const e of erros.slice(0, 50)) console.log(`  - ${e}`);
  if (erros.length > 50) console.log(`  ... e mais ${erros.length - 50}.`);
  process.exit(1);
}
console.log('\nOK: nenhum erro encontrado.');
