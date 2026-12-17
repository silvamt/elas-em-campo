import { lerJson } from './carregar-node.js';
import { criarRng, escolher } from '../js/aleatorio.js';
import { indexarDados } from '../js/dados.js';
import { criarMontagem, montarAutomaticamente, FORMACOES } from '../js/escalacao.js';
import { iniciarCampanha, prepararProximoJogo, jogarJogoAtual, resumoCampanha } from '../js/campanha.js';
import { prepararPergunta, registrarResposta } from '../js/quiz.js';

const N = Number(process.argv[2] ?? 1000);
const config = lerJson('config/motor.json');
const dados = indexarDados(lerJson('data/atletas.json'), lerJson('data/selecoes.json'), config, lerJson('data/idades.json').por_id);
const copa = lerJson('data/copa2027.json');
const perguntas = lerJson('data/quiz.json').registros;
const rng = criarRng(Number(process.argv[3] ?? 12345));
const estilos = Object.keys(config.estilos).filter((chave) => !chave.startsWith('_'));

function simular(modo, respostaCorreta) {
  let titulos = 0;
  let perfeitas = 0;
  for (let i = 0; i < N; i++) {
    const montagem = criarMontagem(escolher(rng, Object.keys(FORMACOES)));
    montarAutomaticamente(dados, montagem, rng);
    const campanha = iniciarCampanha({
      modo, dificuldade: 'normal', estilo: escolher(rng, estilos),
      montagem, dados, copa, config, rng
    });
    while (prepararProximoJogo(campanha, dados, config, rng)) {
      const estadoQuiz = prepararPergunta(campanha, perguntas, rng);
      const pergunta = perguntas.find((item) => item.id === estadoQuiz.id);
      const resposta = respostaCorreta
        ? pergunta.resposta_correta
        : (pergunta.resposta_correta + 1) % 4;
      registrarResposta(campanha, pergunta, resposta);
      jogarJogoAtual(campanha, montagem, dados, config, rng);
    }
    if (campanha.situacao === 'campea') titulos++;
    if (resumoCampanha(campanha, dados).perfeita) perfeitas++;
  }
  return { titulos, perfeitas };
}

function percentual(valor) {
  return `${(100 * valor / N).toFixed(1)}%`;
}

console.log(`Simulação do quiz: ${N} campanhas por cenário e modo, dificuldade Normal.`);
if (dados.ficticio) console.log('AVISO: dados FICTÍCIOS de teste.');
console.log('modo       cenário             títulos  campanhas perfeitas');
for (const modo of ['copa2027', 'lendas']) {
  for (const [nome, correta] of [['erro (sem bônus)', false], ['quiz correto', true]]) {
    const resultado = simular(modo, correta);
    console.log(`${modo.padEnd(10)} ${nome.padEnd(19)} ${percentual(resultado.titulos).padStart(7)} ${percentual(resultado.perfeitas).padStart(17)}`);
  }
}
