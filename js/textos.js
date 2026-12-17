// Textos da interface em português do Brasil.
// Estrutura pronta para tradução: no futuro, criar en.js e es.js com as mesmas chaves.

export const TEXTOS = {
  titulo: 'Elas em Campo',
  subtitulo: 'Monte um time com atletas de Copas do Mundo Femininas e tente vencer 7 jogos seguidos.',
  aviso_ficticio: 'Protótipo com DADOS FICTÍCIOS de teste: seleções, atletas e números foram inventados e não representam ninguém real.',
  aviso_copa_provisorio: 'Protótipo: atletas e números reais (Copas de 2011, 2015, 2019 e 2023, dados do FBref e do StatsBomb) e grupos reais da Copa 2027. O chaveamento do mata-mata de 2027 ainda é provisório.',
  aviso_copa_teste: 'Protótipo: as atletas e os números são reais (Copas de 2011, 2015, 2019 e 2023, dados do FBref e do StatsBomb). Os grupos, a repescagem e o ranking da Copa 2027 ainda são de teste.',
  aviso_nao_oficial: 'Jogo gratuito, sem fins comerciais e sem vínculo com FIFA, CBF, federações ou clubes.',
  modo_copa: 'Copa 2027',
  modo_copa_desc: 'E se o seu time tivesse ficado com uma vaga da repescagem? A vaga é sorteada.',
  modo_lendas: 'Torneio das Lendas',
  modo_lendas_desc: 'Enfrente seleções históricas reais, das Copas de 2011 a 2023.',
  recomecar: 'Começar de novo',
  pular: 'Pular animação',
  animacoes_on: 'Animações: ligadas',
  animacoes_off: 'Animações: desligadas',
  som_on: 'Som: ligado',
  som_off: 'Som: desligado',
  formacao: 'Formação',
  estilo: 'Estilo de jogo',
  sobre_link: 'Sobre o jogo, fontes e contato',
  escolha: 'Escolha das atletas',
  escolha_eu: 'Eu escolho',
  escolha_eu_desc: 'Em cada vaga saem 4 atletas sorteadas e você fica com uma.',
  escolha_preguica: 'Modo preguiça',
  escolha_preguica_desc: 'O jogo escolhe ao acaso uma das 4 sorteadas em cada vaga. Você só vê o time pronto.',
  preguica_pronto: 'Modo preguiça: o jogo escolheu ao acaso uma das 4 sorteadas em cada vaga.',
  estilos_desc: {
    ofensivo: 'Mais força no ataque, um pouco menos na defesa.',
    equilibrado: 'Ataque e defesa na mesma medida.',
    defensivo: 'Mais força na defesa, menos no ataque. Comete mais faltas.',
    posse: 'Mais força no meio-campo. Comete menos faltas.'
  },
  estilos: { ofensivo: 'Ofensivo', equilibrado: 'Equilibrado', defensivo: 'Defensivo', posse: 'Posse de bola' },
  perfil_dica: {
    rigorosa: 'Hoje a árbitra é rigorosa: mais cartões e mais pênaltis marcados.',
    equilibrada: 'Hoje a árbitra é equilibrada.',
    permissiva: 'Hoje a árbitra é permissiva: deixa o jogo correr, com menos cartões.'
  },
  eventos: {
    gol: 'Gol',
    gol_penalti: 'Gol de pênalti',
    penalti_perdido: 'Pênalti perdido',
    amarelo: 'Cartão amarelo',
    segundo_amarelo: 'Segundo amarelo: expulsa',
    vermelho: 'Cartão vermelho: expulsa'
  }
};

export function t(chave) {
  return chave.split('.').reduce((o, k) => (o ? o[k] : undefined), TEXTOS) ?? chave;
}
