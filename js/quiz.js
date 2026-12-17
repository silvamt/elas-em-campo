const IDIOMAS = ['pt-BR', 'en', 'es'];
const QUESTOES_POR_CAMPANHA = 7;

export function validarPerguntas(perguntas) {
  if (!Array.isArray(perguntas) || perguntas.length < QUESTOES_POR_CAMPANHA) {
    throw new Error(`O quiz precisa de pelo menos ${QUESTOES_POR_CAMPANHA} perguntas.`);
  }
  const ids = new Set();
  for (const pergunta of perguntas) {
    if (!pergunta.id || ids.has(pergunta.id)) throw new Error('ID de pergunta ausente ou repetido.');
    ids.add(pergunta.id);
    if (!Number.isInteger(pergunta.resposta_correta) || pergunta.resposta_correta < 0 || pergunta.resposta_correta > 3) {
      throw new Error(`Resposta correta inválida em ${pergunta.id}.`);
    }
    for (const idioma of IDIOMAS) {
      const opcoes = pergunta.alternativas?.[idioma];
      if (!pergunta.enunciado?.[idioma] || !pergunta.explicacao?.[idioma]
        || !Array.isArray(opcoes) || opcoes.length !== 4
        || opcoes.some((opcao) => typeof opcao !== 'string' || !opcao.trim())
        || new Set(opcoes).size !== 4) {
        throw new Error(`Conteúdo inválido ou sem tradução (${idioma}) em ${pergunta.id}.`);
      }
    }
    let url;
    try { url = new URL(pergunta.fonte?.url); } catch { throw new Error(`Fonte inválida em ${pergunta.id}.`); }
    if (url.protocol !== 'https:' || url.hostname !== 'www.fifa.com' || !pergunta.fonte?.titulo) {
      throw new Error(`A fonte de ${pergunta.id} deve ser uma página oficial da FIFA.`);
    }
  }
  return true;
}

export function sortearPergunta(perguntas, campanha, rng) {
  const usadas = new Set(campanha.jogos.map((jogo) => jogo.quiz?.id).filter(Boolean));
  if (campanha.jogoAtual?.quiz?.id) return perguntas.find((pergunta) => pergunta.id === campanha.jogoAtual.quiz.id);
  const disponiveis = perguntas.filter((pergunta) => !usadas.has(pergunta.id));
  if (!disponiveis.length) throw new Error('Não há perguntas inéditas para esta campanha.');
  const indice = Math.min(disponiveis.length - 1, Math.floor(rng() * disponiveis.length));
  return disponiveis[indice];
}

export function prepararPergunta(campanha, perguntas, rng) {
  if (!campanha.jogoAtual) throw new Error('Nenhum jogo está preparado para receber uma pergunta.');
  if (campanha.jogoAtual.quiz) return campanha.jogoAtual.quiz;
  const pergunta = sortearPergunta(perguntas, campanha, rng);
  campanha.jogoAtual.quiz = { id: pergunta.id, resposta: null, correta: null };
  return campanha.jogoAtual.quiz;
}

export function registrarResposta(campanha, pergunta, indice) {
  const quiz = campanha.jogoAtual?.quiz;
  if (!quiz) throw new Error('Nenhuma pergunta está preparada.');
  if (quiz.correta !== null) throw new Error('Esta pergunta já foi respondida.');
  if (!Number.isInteger(indice) || indice < 0 || indice >= pergunta.alternativas['pt-BR'].length) {
    throw new Error('A alternativa escolhida é inválida.');
  }
  quiz.resposta = indice;
  quiz.correta = indice === pergunta.resposta_correta;
  return quiz.correta;
}

export function multiplicadorQuiz(correta, bonusAcerto = 0.02) {
  if (!Number.isFinite(bonusAcerto) || bonusAcerto < 0) throw new Error('Bônus do quiz inválido.');
  return correta === true ? 1 + bonusAcerto : 1;
}
