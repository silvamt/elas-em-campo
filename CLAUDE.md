# Projeto: jogo de simulação da Copa do Mundo Feminina

> Nome do jogo: **"Elas em Campo"**. Não usar "7 a 0" nem nada que imite a marca, o visual ou os textos de outro jogo.

## 1. Objetivo

Jogo de navegador, gratuito e **sem fins comerciais**, para **divulgar a história do futebol feminino** no embalo da Copa do Mundo Feminina de 2027, no Brasil (24/06 a 25/07/2027).

O jogador monta um time com atletas de seleções históricas das Copas do Mundo Femininas e tenta ser campeão vencendo **7 jogos seguidos**: 3 na fase de grupos e 4 no mata-mata.

**Prazo-alvo:** versão pública no ar até **maio de 2027**.

## 2. Mecânica do jogo

1. **Configuração inicial:** a pessoa escolhe a formação tática (ex.: 4-4-2, 4-3-3, 3-5-2), o estilo de jogo (ofensivo, equilibrado, defensivo, posse) e a dificuldade.
2. **Montagem do time:**
   - Um sorteio ("dado") define uma **seleção + edição** (ex.: "Brasil 2007", "EUA 1999", "Noruega 1995").
   - A pessoa escolhe **uma atleta** desse elenco para uma das posições ainda vagas.
   - Repete até completar as 11 titulares.
   - **Banco de reservas (inspirado no modelo do Cartola):** depois das titulares, mais **5 rodadas de sorteio**, uma para cada setor: **goleira, lateral, zagueira, meio-campista e atacante**. Total: 16 atletas.
   - Regras: não repetir a mesma atleta, mesmo que de edições diferentes. Atleta fora de posição joga com penalidade.
   - **Uso do banco:** se uma titular estiver suspensa (vermelho ou acúmulo de amarelos), a reserva do mesmo setor entra automaticamente no jogo seguinte. Se a reserva daquele setor já estiver em campo ou também suspensa, entra a reserva de outro setor com penalidade de posição. A pessoa pode trocar manualmente antes de cada jogo, se quiser.
   - O banco não serve para substituir uma expulsa durante a partida: o time continua com uma a menos, como no futebol real.
3. **Simulação:**
   - Fase de grupos com 3 jogos contra as adversárias do modo escolhido (seleções reais de 2027 ou seleções históricas; ver item 5). É preciso se classificar.
   - Depois, mata-mata com oitavas, quartas, semifinal e final. Empate vai para os pênaltis.
   - Campanha perfeita = 7 vitórias.
4. **Resultado:** placar de cada jogo, artilheiras do time e um resumo da campanha, com opção de compartilhar a escalação e o resultado em texto ou imagem gerada, **sem fotos de atletas**.
5. **Modo Copa 2027 (modo principal):**
   - O time montado pela pessoa entra na **Copa do Mundo Feminina de 2027 real**, ocupando **uma das três vagas da repescagem intercontinental**. A vaga é **sempre sorteada**: a pessoa não escolhe. Mostrar o sorteio com uma pequena animação, antes de revelar o grupo e as adversárias.
   - Confrontos da repescagem (sorteio da FIFA de 10/12/2026): Áustria x El Salvador, Venezuela x África do Sul e Haiti x Gana. Os jogos são em fevereiro e março de 2027.
   - Os grupos foram sorteados em 11/12/2026, no Rio. Preencher `data/copa2027.json` com os **8 grupos oficiais**, indicando em qual grupo entra cada vencedor da repescagem, e com a tabela do mata-mata. **Usar só fonte oficial (FIFA) e não preencher de memória.**
   - Enquadramento na interface: "E se o seu time tivesse ficado com essa vaga?". O time da pessoa substitui o vencedor daquele confronto; a seleção real não é eliminada de verdade, é só um cenário.
   - Adversários de 2027: até a FIFA divulgar as convocações oficiais (perto de junho de 2027), cada seleção adversária entra com uma **força de equipe**, sem lista de jogadoras, calculada a partir do ranking FIFA feminino oficial. Quando as convocações saírem, avaliar se vale incluir as jogadoras.
   - Formato: 3 jogos de grupo, depois oitavas, quartas, semifinal e final, ou seja, os 7 jogos.
   - **Modo clássico ("Torneio das Lendas")**, também na primeira versão: o time enfrenta **seleções históricas completas** sorteadas (ex.: "Alemanha 2003", "EUA 2015"), cada uma com a força calculada a partir das próprias atletas. Mesmo formato de 7 jogos. Não deve sortear como adversária uma seleção e edição de onde saiu alguma atleta do time da pessoa.
   - Na tela de abertura, a pessoa escolhe o modo: **Copa 2027** (destaque principal) ou **Torneio das Lendas**.
   - Os dois modos usam a mesma base de elencos históricos, que já é necessária para montar o time. Por isso, priorizar elencos completos (pelo menos as atletas que entraram em campo) nas seleções do MVP.
6. **Camada educativa (diferencial):** ao escolher uma atleta, mostrar uma ficha curta com dados objetivos (Copas disputadas, jogos, gols, títulos e prêmios) e uma curiosidade verificável com a fonte.

### Engajamento e ritmo da partida

O jogo é completo de propósito (dois modos, banco, arbitragem, cartões, animações). O cuidado está em **não deixar essa riqueza virar uma sessão cansativa no celular**:

- **Ritmo:** cada sorteio e escolha deve levar poucos segundos, com toques grandes e transições rápidas.
- **Atalhos opcionais:** um botão "escalar reservas automaticamente" e "pular animação" em todas as telas. Quem quer profundidade tem tudo; quem quer rapidez também termina.
- **Progresso salvo localmente:** a pessoa pode sair no meio da montagem ou da campanha e voltar depois do ponto em que parou.
- **Indicador de progresso** na montagem ("titular 7 de 11", "reserva 2 de 5") e na campanha ("jogo 4 de 7").
- **Momentos de tensão** bem marcados: a revelação do grupo, o anúncio da árbitra, os cartões e os pênaltis.
- **Cartão de compartilhamento** com a campanha completa, incluindo a árbitra mais rigorosa enfrentada, os cartões, a artilheira e a eventual "campanha perfeita".
- **Testar com pessoas reais** desde o protótipo, cronometrando quanto tempo leva uma partida completa e onde as pessoas desistem.

## 3. Motor de simulação

- A força de cada atleta é calculada **internamente** a partir de **dados objetivos**: jogos e minutos em Copas, gols, assistências (quando houver dado), desempenho da seleção naquela edição e prêmios oficiais (Bola de Ouro, Chuteira de Ouro, Luva de Ouro, seleção do torneio).
- **Nunca exibir uma "nota" ou "overall" da atleta na interface.** Mostrar só as estatísticas reais. (Motivo: notas subjetivas podem ser vistas como ofensivas à reputação.)
- A força do time combina ataque, meio e defesa por setor, a adequação à posição e o encaixe com a formação e o estilo.
- O resultado de cada jogo sai de uma conta probabilística, por exemplo um modelo de Poisson para os gols de cada lado, a partir da diferença de força, com aleatoriedade calibrável pela dificuldade.
- **Arbitragem e cartões:**
  - Cada jogo tem uma **árbitra fictícia**, com nome inventado (nunca nomes de árbitras reais) e um perfil sorteado: *rigorosa*, *equilibrada* ou *permissiva*. O perfil muda a probabilidade de cartões e de pênaltis marcados.
  - Eventos simulados no jogo: falta, **cartão amarelo**, **segundo amarelo (vermelho)**, **vermelho direto** e **pênalti**.
  - A probabilidade de cartão combina **três fatores**: a **propensão individual da atleta**, o **perfil da árbitra** e o **contexto do jogo** (o estilo, já que defensivo ou pressão alta gera mais faltas, e o placar, já que o time perdendo arrisca mais no fim).
  - **Propensão individual**, calculada a partir dos dados históricos de cartões e faltas:
    - Fonte: súmulas e estatísticas oficiais. Cartões tendem a existir para todas as edições; faltas por atleta provavelmente só nas mais recentes. Campo sem dado = `null`.
    - **Referência por posição e por edição:** comparar a taxa da atleta com a média da posição dela **naquela Copa**, porque o critério da arbitragem mudou ao longo do tempo.
    - **Suavização (shrinkage bayesiano):** com poucos jogos por atleta (3 a 7), puxar a taxa individual para a média da posição, e puxar mais forte quanto menor o número de jogos. Ex.: modelo beta-binomial ou gama-Poisson, com parâmetros em `config/motor.json`.
    - Sem dado individual: usar a média da posição naquela edição.
    - Na ficha da atleta, mostrar só os números reais (amarelos, vermelhos, faltas), nunca um rótulo como "violenta" ou "indisciplinada".
  - **Expulsão:** o time fica com uma jogadora a menos pelo resto da partida, com redução proporcional da força no setor afetado.
  - **Suspensão:** vermelho tira a atleta do jogo seguinte, e acúmulo de amarelos também. Seguir as regras de suspensão do regulamento oficial da Copa (quantos amarelos suspendem e quando eles são zerados), conferindo a fonte. Não definir de memória.
  - Os cartões das adversárias também são simulados e podem favorecer o time da pessoa.
  - Mostrar a árbitra e o perfil dela antes de cada jogo, para dar uma pista estratégica ("hoje a árbitra é rigorosa").
  - Animação: árbitra em pixel levantando o cartão, com a cor bem visível e também um ícone e texto, para não depender só da cor.
- Parâmetros do motor em um arquivo de configuração separado (`config/motor.json`), para facilitar o ajuste fino. Incluir as taxas de cartões e de pênaltis por perfil de árbitra.
- Incluir um script de teste que simula milhares de campanhas e reporta a taxa de títulos e de campanhas perfeitas por dificuldade. Meta inicial: campanha perfeita rara (ex.: menos de 5% no nível difícil).

## 4. Dados

### Escopo

Edições de 1991, 1995, 1999, 2003, 2007, 2011, 2015, 2019 e 2023. Os elencos de 2027 entram quando forem oficialmente divulgados.

Número de seleções por edição: 12 (1991, 1995), 16 (1999–2011), 24 (2015, 2019) e 32 (2023, 2027).

### Estrutura sugerida (`data/atletas.json`)

```json
{
  "id": "bra-2007-marta",
  "nome_esportivo": "Marta",
  "selecao": "BRA",
  "edicao": 2007,
  "posicao": "ATA",
  "posicoes_secundarias": ["MEI"],
  "jogos": 6,
  "minutos": 540,
  "gols": 7,
  "assistencias": null,
  "premios": ["Bola de Ouro", "Chuteira de Ouro"],
  "amarelos": 0,
  "vermelhos": 0,
  "faltas_cometidas": null,
  "faltas_sofridas": null,
  "curiosidade": "texto curto e verificável",
  "fontes": ["URL do relatório técnico oficial ou outra fonte confiável"]
}
```

Também criar `data/selecoes.json`, com seleção, edição, campanha e resultado final.

### Regras para os dados (importante)

- **Não inventar nenhuma estatística.** Todo número precisa ter fonte registrada em `fontes`.
- Prioridade das fontes: relatórios técnicos e estatísticos oficiais da FIFA, depois bases esportivas reconhecidas e, por último, enciclopédias, conferindo sempre.
- Campo desconhecido = `null`, nunca um valor estimado.
- Usar o **nome esportivo** pelo qual a atleta é conhecida publicamente. Não incluir dados pessoais além do esportivo (sem data de nascimento completa, sem informações da vida privada).
- Começar o MVP com um subconjunto: as 8 a 10 seleções mais fortes de cada edição, sempre incluindo o Brasil.
- Criar um script de validação que confere o esquema, os IDs únicos, as posições válidas e a presença de fonte em cada atleta.

## 5. Diretrizes éticas e jurídicas (seguir à risca)

O projeto se apoia no caráter **informativo, educativo e não comercial**. Para manter essa posição:

- **Sem anúncios**, sem doações, sem patrocínio e sem links de afiliados.
- **Sem cadastro e sem login.** Nenhuma coleta de dados pessoais de quem joga.
- **Sem rastreamento:** nada de Google Analytics, pixels ou cookies de terceiros. Se precisar de métricas, só contagem agregada e anônima, sem cookies.
- **Sem fotos, rostos, escudos oficiais ou marcas registradas** (FIFA, logotipo da Copa, escudos de federações). Usar bandeiras ou cores neutras para identificar as seleções.
- Não usar "Copa do Mundo FIFA" como nome do jogo nem sugerir vínculo oficial. Na página Sobre, dizer explicitamente que **não é um produto oficial**.
- **Página "Sobre"** com:
  - o propósito do projeto (divulgar a história do futebol feminino);
  - a declaração de que não tem fins comerciais nem vínculo com FIFA, CBF, federações ou clubes;
  - as fontes dos dados;
  - um **canal de contato para pedido de retirada** de nome ou correção de dados, com compromisso de atender rapidamente.
- Código aberto (ex.: licença MIT para o código; dados com crédito às fontes).
- Antes do lançamento público: **consulta com advogado de direito desportivo** (fora do escopo do Claude Code, mas fica registrado aqui).

## 6. Requisitos técnicos

- **Site estático**: HTML, CSS e JavaScript puro, ou um framework leve com build estático. Sem backend.
- **Mobile first.** A maior parte do público vai jogar no celular.
- Hospedagem gratuita de site estático (ex.: GitHub Pages).
- Interface em **português do Brasil**. Deixar a estrutura pronta para tradução (inglês e espanhol) no futuro.
- **Acessibilidade:** contraste adequado, navegação por teclado, textos alternativos e nada que dependa só de cor.
- Leve e rápido: carregamento inicial pequeno e dados em JSON carregados sob demanda.
- Compartilhamento: gerar a imagem do resultado no próprio navegador (canvas), sem enviar nada para servidor.
- O jogo só salva estado local (ex.: última escalação). Sem dados de quem joga saindo do aparelho.

## 6.1 Identidade visual: estética retrô de 8 bits (inspirada nos consoles do fim dos anos 70 e início dos 80)

**Referência de estilo, não de marca:** não usar o nome, o logotipo ou a fonte de nenhum console nem imitar telas de jogos específicos. A ideia é a *linguagem visual* da época.

- **Pixels grandes e visíveis:** desenhar num canvas de baixa resolução (ex.: 160×192 ou 320×200) e ampliar com `image-rendering: pixelated`.
- **Paleta limitada:** 8 a 16 cores chapadas, sem degradês. Gramado verde em faixas, linhas brancas e jogadoras como blocos simples de 2 cores (camisa e calção). Conferir o contraste das cores para manter a acessibilidade.
- **Tipografia em pixel:** fonte bitmap gratuita com licença aberta (ex.: uma fonte sob licença OFL), embutida no projeto e com a licença registrada. Textos longos (fichas e página Sobre) podem usar uma fonte comum e legível, para não cansar.
- **Animações previstas:**
  - **Dado** girando em pixels no sorteio da seleção e da edição.
  - **Sorteio da vaga da repescagem** com um efeito de "roleta" piscando entre os três confrontos.
  - **Partida**: campo visto de cima, com jogadoras em bloco e a bola se movendo em lances curtos que ilustram os eventos simulados (gol, defesa, chute para fora). É ilustração do resultado já calculado pelo motor, não um jogo controlável.
  - **Gol**: tela piscando, placar em números grandes e uma comemoração simples.
  - **Pênaltis**: cobrança a cobrança, com a goleira pulando.
  - **Título**: troféu genérico em pixel (não reproduzir a taça oficial) e confete.
- **Som opcional em estilo chiptune:** efeitos curtos (apito, gol, torcida) gerados por Web Audio API ou arquivos próprios. **Começa sem som** e tem um botão para ligar.
- **Acessibilidade:**
  - respeitar `prefers-reduced-motion`, oferecendo a opção de pular animações e mostrar só o resultado;
  - nada de piscar mais de 3 vezes por segundo (risco para pessoas com epilepsia fotossensível);
  - botão "pular" em todas as animações da partida.
- **Desempenho:** animações leves, rodando bem em celulares simples. Usar `requestAnimationFrame` e sprites desenhados em código ou em pequenas folhas de sprites próprias.
- Todos os elementos gráficos devem ser **originais**, criados para o projeto.

## 7. Estrutura de pastas sugerida

```
/
├── index.html
├── sobre.html
├── css/
├── js/
│   ├── sorteio.js
│   ├── escalacao.js
│   ├── motor.js
│   ├── campanha.js
│   ├── animacoes.js
│   ├── sons.js
│   └── compartilhar.js
├── assets/
│   ├── sprites/
│   └── fontes/
├── config/
│   └── motor.json
├── data/
│   ├── atletas.json
│   ├── selecoes.json
│   └── copa2027.json
├── scripts/
│   ├── validar-dados.js
│   └── simular-campanhas.js
└── README.md
```

## 8. Etapas

1. **Protótipo jogável** com dados fictícios de teste, claramente marcados como fictícios, para validar a mecânica e o motor.
2. **Motor calibrado** com o script de simulação em massa e o ajuste de parâmetros.
3. **Dados reais (MVP):** subconjunto de seleções com fontes registradas e validação automática.
4. **Interface final:** visual, animações leves, tela de resultado e compartilhamento.
5. **Página Sobre e revisão ética/jurídica** conferindo cada item da seção 5.
6. **Lançamento** até maio de 2027.
7. **Depois da repescagem (até 6/3/2027):** registrar os três vencedores reais em `copa2027.json`. O jogo continua usando o cenário "e se o seu time tivesse ficado com essa vaga?".
8. **Convocações oficiais de 2027** (perto de junho): avaliar se vale incluir as jogadoras das seleções adversárias.

## 9. Instruções para o Claude Code

- Antes de implementar cada etapa, apresentar um plano curto e esperar aprovação.
- Fazer **uma pergunta por vez** quando precisar de decisão minha.
- Nunca preencher estatísticas de atletas de memória. Se faltar fonte, deixar `null` e listar o que falta.
- Manter o código simples e comentado em português.
- Ao terminar cada etapa, rodar os scripts de validação e de simulação e mostrar os resultados.
