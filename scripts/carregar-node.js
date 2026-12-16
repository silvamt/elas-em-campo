// Carrega dados e configuração no Node (para os scripts).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
export const lerJson = (rel) => JSON.parse(readFileSync(join(raiz, rel), 'utf8'));

// Crédito das fontes, gravado no começo de data/atletas.json e data/selecoes.json.
export const CREDITO_DADOS = 'Dados reais das Copas do Mundo Femininas. 2019 e 2023: StatsBomb Open Data (https://github.com/statsbomb/open-data), uso não comercial com crédito à StatsBomb. 2011 e 2015: FBref (https://fbref.com), com gols conferidos no RSSSF (https://rsssf.org). Prêmios: fontes em scripts/fontes/. Gerado por scripts/importar-statsbomb.js e scripts/importar-fbref.js; não editar à mão.';

// Grava os dados reais trocando só as edições importadas agora e mantendo as
// outras que já estavam nos arquivos (cada importador cuida das suas edições).
export function gravarDados(edicoes, novasSelecoes, novasAtletas) {
  const ler = (rel) => { try { return lerJson(rel).registros; } catch { return []; } };
  const manter = (r) => !edicoes.includes(r.edicao);
  const selecoes = [...ler('data/selecoes.json').filter(manter), ...novasSelecoes];
  const atletas = [...ler('data/atletas.json').filter(manter), ...novasAtletas];
  // A mesma pessoa usa o mesmo nome esportivo em todas as edições (o da edição mais recente).
  const nomePorPessoa = {};
  for (const a of [...atletas].sort((x, y) => x.edicao - y.edicao)) nomePorPessoa[a.pessoa_id] = a.nome_esportivo;
  for (const a of atletas) {
    a.nome_esportivo = nomePorPessoa[a.pessoa_id];
    // StatsBomb: o número da pessoa no fim; FBref (2015): só o nome, que já é único na seleção.
    const sufixo = a.pessoa_id.startsWith('sb-') ? `-${a.pessoa_id.slice(3)}` : '';
    a.id = `${a.selecao.toLowerCase()}-${a.edicao}-${slug(a.nome_esportivo)}${sufixo}`;
  }
  const ordenar = (x, y) => y.edicao - x.edicao || x.selecao.localeCompare(y.selecao);
  selecoes.sort(ordenar);
  atletas.sort((x, y) => ordenar(x, y) || x.nome_esportivo.localeCompare(y.nome_esportivo));
  writeFileSync(join(raiz, 'data/selecoes.json'), JSON.stringify({ ficticio: false, aviso: CREDITO_DADOS, registros: selecoes }, null, 1) + '\n');
  // Uma atleta por linha: arquivo compacto e diffs legíveis.
  writeFileSync(join(raiz, 'data/atletas.json'), `{"ficticio":false,"aviso":${JSON.stringify(CREDITO_DADOS)},"registros":[\n${atletas.map((a) => JSON.stringify(a)).join(',\n')}\n]}\n`);
  return { selecoes: selecoes.length, atletas: atletas.length };
}

export const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
