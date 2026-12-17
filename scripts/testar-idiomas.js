import assert from 'node:assert/strict';
import fs from 'node:fs';
import { definirIdioma, obterIdioma, opcoesIdioma, t, temTraducao, temTraducaoSelecao, traduzirNomeTime, traduzirPremio, traduzirSelecao } from '../js/textos.js';
import { carregar, salvar } from '../js/estado.js';

const armazenamento = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (chave) => armazenamento.get(chave) ?? null,
    setItem: (chave, valor) => armazenamento.set(chave, valor),
    removeItem: (chave) => armazenamento.delete(chave)
  }
});

assert.deepEqual(opcoesIdioma().map(([codigo]) => codigo), ['pt-BR', 'en', 'es']);

const arquivos = ['js/app.js', 'js/animacoes.js', 'js/sobre.js'];
const chaves = new Set();
for (const arquivo of arquivos) {
  const codigo = fs.readFileSync(arquivo, 'utf8');
  for (const [, chave] of codigo.matchAll(/\bt\(['"]([^'"]+)['"]/g)) chaves.add(chave);
}
const codigoApp = fs.readFileSync('js/app.js', 'utf8');
const inicioCabecalho = codigoApp.indexOf('function cabecalho');
const fimCabecalho = codigoApp.indexOf('function desenhar', inicioCabecalho);
assert.ok(!codigoApp.slice(inicioCabecalho, fimCabecalho).includes('seletorIdioma'), 'O seletor não deve aparecer no topo de todas as telas.');
const inicioAbertura = codigoApp.indexOf('function abertura()');
const fimAbertura = codigoApp.indexOf('// Configuração', inicioAbertura);
const telaInicial = codigoApp.slice(inicioAbertura, fimAbertura);
assert.ok(telaInicial.includes('seletorIdioma()'), 'O seletor deve aparecer na tela inicial.');
assert.ok(telaInicial.lastIndexOf('seletorIdioma()') > telaInicial.lastIndexOf('avisoPrototipo'), 'O seletor deve ficar no fim da tela inicial.');
assert.ok(telaInicial.includes('t(avisoPrototipo)'), 'O aviso de protótipo deve ser traduzido a cada renderização.');
assert.ok(!fs.readFileSync('js/sobre.js', 'utf8').includes('data-idioma'), 'A página Sobre não deve exibir o seletor.');
const css = fs.readFileSync('css/estilo.css', 'utf8');
assert.ok(css.includes('grid-template-columns: 1fr'), 'O controle deve ocupar uma coluna em telas estreitas.');
assert.ok(css.includes('min-height: 3rem'), 'O controle deve ter área confortável para toque.');
for (const idioma of ['pt-BR', 'en', 'es']) {
  definirIdioma(idioma);
  for (const chave of chaves) {
    assert.ok(temTraducao(chave), `Chave sem tradução em ${idioma}: ${chave}`);
  }
  for (const posicao of ['GOL', 'LAT', 'ZAG', 'MEI', 'ATA']) assert.notEqual(t(`positions.${posicao}`), `positions.${posicao}`);
  for (const fase of ['grupos', 'oitavas', 'quartas', 'semifinal', 'final']) assert.notEqual(t(`phases.${fase}`), `phases.${fase}`);
  for (const perfil of ['rigorosa', 'equilibrada', 'permissiva']) assert.notEqual(t(`profile.${perfil}`), `profile.${perfil}`);
  for (const perfil of ['rigorosa', 'equilibrada', 'permissiva']) assert.ok(temTraducao(`perfil_dica.${perfil}`));
  for (const nivel of ['leve', 'media', 'forte']) assert.ok(temTraducao(`fit.${nivel}`));
  for (const evento of ['gol', 'gol_penalti', 'penalti_perdido', 'amarelo', 'segundo_amarelo', 'vermelho']) assert.ok(temTraducao(`eventos.${evento}`));
  for (const aviso of ['aviso_copa_provisorio', 'aviso_copa_teste', 'aviso_ficticio']) assert.ok(temTraducao(aviso));
  for (const estilo of ['ofensivo', 'equilibrado', 'defensivo', 'posse']) {
    assert.ok(temTraducao(`estilos.${estilo}`));
    assert.ok(temTraducao(`estilos_desc.${estilo}`));
  }
  for (const chave of ['goal_one', 'goal_many', 'yellow_one', 'yellow_many', 'scorer_one', 'scorer_many']) assert.ok(temTraducao(chave));
  for (const passo of ['formacao', 'estilo', 'escolha']) assert.ok(temTraducao(passo));
  for (const setor of ['GOL', 'LAT', 'ZAG', 'MEI', 'ATA']) {
    assert.ok(temTraducao(`sectors.${setor}.singular`));
    assert.ok(temTraducao(`sectors.${setor}.plural`));
  }
}

const atletas = JSON.parse(fs.readFileSync('data/atletas.json', 'utf8')).registros;
const premios = [...new Set(atletas.flatMap((atleta) => atleta.premios ?? []))];
const selecoes = JSON.parse(fs.readFileSync('data/selecoes.json', 'utf8')).registros;
const copa = JSON.parse(fs.readFileSync('data/copa2027.json', 'utf8'));
const nomesSelecoes = new Set([
  ...selecoes.map((selecao) => selecao.nome),
  ...copa.repescagem.flatMap((repescagem) => repescagem.confronto)
]);
definirIdioma('pt-BR');
assert.equal(t('step', { n: 2, total: 3 }), 'Passo 2 de 3');
const avisoCopaPt = t('aviso_copa_provisorio');
definirIdioma('en');
assert.notEqual(t('aviso_copa_provisorio'), avisoCopaPt, 'O aviso de protótipo deve mudar para inglês.');
definirIdioma('es');
assert.notEqual(t('aviso_copa_provisorio'), avisoCopaPt, 'O aviso de protótipo deve mudar para espanhol.');
definirIdioma('pt-BR');
assert.equal(traduzirSelecao('Alemanha'), 'Alemanha');
definirIdioma('en');
assert.equal(traduzirSelecao('Alemanha'), 'Germany');
assert.equal(traduzirNomeTime('Brasil 2019'), 'Brazil 2019');
assert.equal(traduzirNomeTime('Vencedora Áustria/El Salvador'), 'Winner of Austria/El Salvador');
assert.equal(traduzirPremio('Bola de Ouro'), 'Golden Ball');
assert.equal(t('modo_copa'), '2027 Women’s World Cup');
for (const premio of premios) assert.notEqual(traduzirPremio(premio), premio, `Premio sem tradução: ${premio}`);
for (const selecao of nomesSelecoes) assert.ok(temTraducaoSelecao(selecao), `Seleção sem tradução: ${selecao}`);
definirIdioma('es');
assert.equal(traduzirSelecao('Brasil'), 'Brasil');
assert.equal(traduzirNomeTime('Vencedora Áustria/El Salvador'), 'Ganadora de Austria/El Salvador');
assert.equal(t('modo_copa'), 'Copa Mundial Femenina 2027');
assert.equal(t('penalties'), 'Tanda de penales');
assert.equal(t('bench'), 'Suplentes');
assert.equal(t('sectors.MEI.singular'), 'mediocampista');
assert.match(t('draw_slot_desc'), /repechaje intercontinental/);
for (const clave of ['aviso_copa_teste', 'modo_copa_desc', 'draw_slot_desc', 'penalties', 'penalty_score', 'canvas.penalty', 'canvas.penalties', 'bench']) {
  assert.doesNotMatch(t(clave), /\brepesca\b|\bpenaltis\b|\bbanquillo\b|\bcentrocampista\b/i, `${clave} usa un término no elegido para español latinoamericano`);
}
for (const selecao of nomesSelecoes) assert.ok(temTraducaoSelecao(selecao), `Selección sin traducción: ${selecao}`);
const idiomaAnterior = obterIdioma();
definirIdioma('fr');
assert.equal(obterIdioma(), idiomaAnterior);

salvar({ idioma: 'es', som: false });
assert.equal(carregar().idioma, 'es');

const main = { innerHTML: '' };
const description = { content: '' };
const skipLink = { textContent: '' };
globalThis.document = {
  documentElement: { lang: '' },
  title: '',
  getElementById: () => main,
  querySelector: (seletor) => {
    if (seletor === 'meta[name="description"]') return description;
    return skipLink;
  },
};
for (const [idioma, titulo] of [['pt-BR', 'Sobre o jogo'], ['en', 'About the game'], ['es', 'Sobre el juego']]) {
  salvar({ idioma, som: false });
  await import(`../js/sobre.js?language=${idioma}`);
  assert.equal(document.documentElement.lang, idioma);
  assert.equal(document.title, t('about.metadata_title'));
  assert.equal(description.content, t('about.metadata_description'));
  assert.ok(main.innerHTML.includes(`<h1>${titulo}</h1>`));
  assert.ok(!main.innerHTML.includes('data-idioma'));
  assert.equal(carregar().idioma, idioma);
}

console.log(`OK: ${chaves.size} chaves estáticas, três idiomas, seletor no rodapé da abertura, layout mobile e preferência local.`);
