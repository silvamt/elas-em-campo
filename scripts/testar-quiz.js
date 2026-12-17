import assert from 'node:assert/strict';
import fs from 'node:fs';
import { criarRng } from '../js/aleatorio.js';
import { indexarDados } from '../js/dados.js';
import {
  criarMontagem, montarAutomaticamente
} from '../js/escalacao.js';
import {
  iniciarCampanha, prepararProximoJogo, jogarJogoAtual
} from '../js/campanha.js';
import {
  validarPerguntas, prepararPergunta, registrarResposta, multiplicadorQuiz
} from '../js/quiz.js';
import { lerJson } from './carregar-node.js';
import { definirIdioma, temTraducao } from '../js/textos.js';

const perguntas = lerJson('data/quiz.json').registros;
assert.equal(validarPerguntas(perguntas), true);
assert.equal(perguntas.length, 20);
assert.deepEqual([...new Set(perguntas.map((pergunta) => pergunta.edicao))].sort(), [2011, 2015, 2019, 2023]);
for (const edicao of [2011, 2015, 2019, 2023]) {
  const daEdicao = perguntas.filter((pergunta) => pergunta.edicao === edicao);
  assert.deepEqual(daEdicao.map((pergunta) => pergunta.categoria).sort(),
    ['artilheira', 'campea', 'sede', 'terceiro', 'vice']);
}

const rngPerguntas = criarRng(12345);
const campanhaTeste = { jogos: [], jogoAtual: {} };
const ids = new Set();
for (let i = 0; i < 7; i++) {
  const estadoQuiz = prepararPergunta(campanhaTeste, perguntas, rngPerguntas);
  assert.ok(!ids.has(estadoQuiz.id), `Pergunta repetida: ${estadoQuiz.id}`);
  ids.add(estadoQuiz.id);
  const pergunta = perguntas.find((item) => item.id === estadoQuiz.id);
  registrarResposta(campanhaTeste, pergunta, pergunta.resposta_correta);
  campanhaTeste.jogos.push({ quiz: estadoQuiz });
  campanhaTeste.jogoAtual = {};
}
assert.equal(ids.size, 7);
assert.equal(multiplicadorQuiz(true), 1.02);
assert.equal(multiplicadorQuiz(false), 1);
assert.equal(multiplicadorQuiz(null), 1);
assert.throws(() => validarPerguntas(perguntas.slice(0, 19)), /exatamente 20/);
const edicaoInvalida = structuredClone(perguntas);
edicaoInvalida[0].edicao = 2007;
assert.throws(() => validarPerguntas(edicaoInvalida), /Edição ou categoria inválida/);
const categoriaInvalida = structuredClone(perguntas);
categoriaInvalida[0].categoria = 'placar';
assert.throws(() => validarPerguntas(categoriaInvalida), /Edição ou categoria inválida/);
const categoriaRepetida = structuredClone(perguntas);
categoriaRepetida[0].categoria = categoriaRepetida[1].categoria;
assert.throws(() => validarPerguntas(categoriaRepetida), /repetidas/);
const perguntaComContagem = structuredClone(perguntas);
perguntaComContagem[0].enunciado['pt-BR'] = 'Quantos gols foram marcados na edição de 2011?';
assert.throws(() => validarPerguntas(perguntaComContagem), /fora do escopo/);
const perguntaComPlacar = structuredClone(perguntas);
perguntaComPlacar[0].alternativas['en'][0] = 'Germany 2-1';
assert.throws(() => validarPerguntas(perguntaComPlacar), /fora do escopo/);
const perguntaComPlacarPorExtenso = structuredClone(perguntas);
perguntaComPlacarPorExtenso[0].enunciado.en = 'What was the score in the 2011 edition?';
assert.throws(() => validarPerguntas(perguntaComPlacarPorExtenso), /fora do escopo/);
for (const idioma of ['pt-BR', 'en', 'es']) {
  definirIdioma(idioma);
  for (const chave of [
    'quiz_title', 'quiz_bonus_rule', 'quiz_select', 'quiz_submit', 'quiz_correct',
    'quiz_incorrect', 'quiz_review_title', 'quiz_correct_answer', 'quiz_explanation', 'quiz_source'
  ]) assert.ok(temTraducao(chave), `Chave sem tradução em ${idioma}: ${chave}`);
}

const config = lerJson('config/motor.json');
assert.equal(config.quiz.bonus_forca_acerto, 0.02);
assert.throws(() => multiplicadorQuiz(true, -0.01), /inválido/);
const atletas = lerJson('data/atletas.json');
const selecoes = lerJson('data/selecoes.json');
const dados = indexarDados(atletas, selecoes, config, lerJson('data/idades.json').por_id);
const copa = lerJson('data/copa2027.json');
const rng = criarRng(9876);
const montagem = criarMontagem('4-4-2');
montarAutomaticamente(dados, montagem, rng);
const campanha = iniciarCampanha({
  modo: 'copa2027', dificuldade: 'normal', estilo: 'equilibrado',
  montagem, dados, copa, config, rng
});
const forcasBase = { ...dados.forca };
for (const correta of [true, false]) {
  prepararProximoJogo(campanha, dados, config, rng);
  const quiz = prepararPergunta(campanha, perguntas, rng);
  const pergunta = perguntas.find((item) => item.id === quiz.id);
  const indice = correta ? pergunta.resposta_correta : (pergunta.resposta_correta + 1) % 4;
  assert.equal(registrarResposta(campanha, pergunta, indice), correta);
  assert.throws(() => registrarResposta(campanha, pergunta, indice), /já foi respondida/);
  const jogo = jogarJogoAtual(campanha, montagem, dados, config, rng);
  assert.equal(jogo.bonusQuiz, correta ? 1 + config.quiz.bonus_forca_acerto : 1);
  assert.equal(jogo.quiz.correta, correta);
  assert.deepEqual(dados.forca, forcasBase, 'O bônus não pode alterar a força-base.');
}

const app = fs.readFileSync('js/app.js', 'utf8');
const inicioPrejogo = app.indexOf('function prejogo()');
const fimPrejogo = app.indexOf('// Partida', inicioPrejogo);
const telaPrejogo = app.slice(inicioPrejogo, fimPrejogo);
assert.ok(!telaPrejogo.includes('resposta_correta'), 'O pré-jogo não deve mostrar o gabarito.');
assert.ok(!telaPrejogo.includes('explicacao'), 'O pré-jogo não deve mostrar a explicação.');
assert.ok(!telaPrejogo.includes('fonte.url'), 'O pré-jogo não deve mostrar a fonte.');
assert.ok(app.includes('pergunta.resposta_correta'), 'O resumo final deve revelar o gabarito.');

console.log(`OK: ${perguntas.length} perguntas traduzidas e com fonte, sete sorteios sem repetição, acerto/erro sem acúmulo e sem alteração da força-base.`);
