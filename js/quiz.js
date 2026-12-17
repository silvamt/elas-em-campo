const IDIOMAS = ['pt-BR', 'en', 'es'];
const QUESTOES_POR_CAMPANHA = 7;
const EDICOES_PERMITIDAS = new Set([2011, 2015, 2019, 2023]);
const CATEGORIAS_PERMITIDAS = new Set(['sede', 'campea', 'vice', 'terceiro', 'artilheira']);
const TOTAL_PERGUNTAS = EDICOES_PERMITIDAS.size * CATEGORIAS_PERMITIDAS.size;

export function validarPerguntas(perguntas) {
  if (!Array.isArray(perguntas) || perguntas.length !== TOTAL_PERGUNTAS) {
    throw new Error(`O quiz precisa de exatamente ${TOTAL_PERGUNTAS} perguntas.`);
  }
  const ids = new Set();
  const combinacoes = new Set();
  for (const pergunta of perguntas) {
    if (!pergunta.id || ids.has(pergunta.id)) throw new Error('ID de pergunta ausente ou repetido.');
    ids.add(pergunta.id);
    if (!EDICOES_PERMITIDAS.has(pergunta.edicao) || !CATEGORIAS_PERMITIDAS.has(pergunta.categoria)) {
      throw new Error(`Edição ou categoria inválida em ${pergunta.id}.`);
    }
    const combinacao = `${pergunta.edicao}:${pergunta.categoria}`;
    if (combinacoes.has(combinacao)) throw new Error(`Edição e categoria repetidas em ${pergunta.id}.`);
    combinacoes.add(combinacao);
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
    const conteudo = IDIOMAS.flatMap((idioma) => [
      pergunta.enunciado[idioma],
      pergunta.explicacao[idioma],
      ...pergunta.alternativas[idioma]
    ]).join(' ').replace(/\b(?:2011|2015|2019|2023)\b/g, '');
    if (/\d/.test(conteudo)
      || /\b(?:quantos?|quantas?|how many|cu[aá]ntos?|cu[aá]ntas?|placar(?:es)?|score(?:line)?s?|marcador(?:es)?|gols?|goals?|goles?)\b/i.test(conteudo)) {
      throw new Error(`Pergunta fora do escopo em ${pergunta.id}: números e perguntas de contagem não são permitidos.`);
    }
    let url;
    try { url = new URL(pergunta.fonte?.url); } catch { throw new Error(`Fonte inválida em ${pergunta.id}.`); }
    if (url.protocol !== 'https:' || url.hostname !== 'www.fifa.com' || !pergunta.fonte?.titulo) {
      throw new Error(`A fonte de ${pergunta.id} deve ser uma página oficial da FIFA.`);
    }
  }
  if (combinacoes.size !== TOTAL_PERGUNTAS) {
    throw new Error(`O quiz precisa ter uma pergunta para cada edição e categoria (${TOTAL_PERGUNTAS} combinações).`);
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
