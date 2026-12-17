# 004 — Quiz educativo com bônus por acerto

Status: done
Prioridade: média
Projeto: elas-em-campo

## Objetivo

Adicionar perguntas educativas sobre a história da Copa do Mundo Feminina, com bônus temporário de força por resposta correta.

## Contexto

O usuário aprovou uma pergunta por partida e bônus de 2% para a partida correspondente, sem acumular. A simulação tratou todas as respostas como corretas, portanto representa o efeito máximo possível. Resposta errada não concede bônus nem reduz a força. Antes e durante a partida, a interface informa apenas se houve acerto; o gabarito, a explicação e a fonte aparecem somente ao fim da campanha. As perguntas serão factuais, de múltipla escolha com quatro alternativas, e terão fontes verificadas. As decisões estão registradas em `.specs/DECISIONS.md`.

## Arquivos relevantes

- `js/campanha.js`
- `js/app.js`
- `js/textos.js`
- `js/motor.js`
- `data/`
- `scripts/testar-fluxo.js`
- `scripts/simular-campanhas.js`

## Escopo

- Apresentar uma pergunta antes de cada partida.
- Aplicar 2% à força do time apenas naquela partida, sem alterar a força-base das atletas nem acumular bônus.
- Usar perguntas factuais de múltipla escolha, com quatro alternativas, explicações curtas e fontes verificáveis.
- Em caso de erro, não conceder bônus nem penalizar a força; não revelar gabarito nem fonte antes do fim da campanha.
- Ao fim da campanha, apresentar gabarito, explicação e fonte das perguntas.
- Localizar interface e conteúdo em PT-BR, EN e ES.
- Testar fluxo, acessibilidade e equilíbrio da campanha.

## Fora do escopo

- Alterar os dados históricos ou exibir força individual das atletas.
- Coletar respostas ou dados pessoais no servidor.

## Dependências

- Nenhuma.

## Critérios de conclusão

- [x] Cada partida oferece uma pergunta factual com fonte registrada.
- [x] Acerto concede 2% de bônus só para aquela partida; os valores-base são restaurados depois.
- [x] Resposta incorreta não altera a força-base nem deixa estado de bônus para jogos seguintes.
- [x] Antes e durante a partida, o feedback não revela gabarito, explicação ou fonte; o resumo final mostra esses dados.
- [x] Perguntas e interface funcionam em PT-BR, EN e ES e em tela móvel.
- [x] Testes e simulações reportam o impacto do bônus nas campanhas.
- [x] Diff revisado e commit local criado.

## Achados

| Variável | Conclusão | Tipo de estudo/população | Força e limites |
|---|---|---|---|
| Gamificação e aprendizagem | Efeito geral positivo, mas não garante aprendizagem neste jogo. | Meta-análise de 41 estudos, 49 amostras independentes e 5.071 participantes em contextos educacionais. | Indireta; heterogeneidade alta (I²=95,1%). |
| Ambiente online | Estimativa incerta: g=0,340; IC95% −0,131 a 0,812. | Subgrupo online da meta-análise, 12 estudos. | Baixa para este jogo; intervalo inclui ausência de efeito e o contexto não é específico a história esportiva. |
| Bônus de força | 2% é o menor bônus testado que produziu aumento moderado nas taxas de título, sem o salto observado em 5% e 10%. | Simulação interna, 5.000 campanhas por cenário e modo, semente 12345; escalação automática; uma pergunta por partida, acerto em todas, bônus temporário sem acúmulo. | Útil para equilíbrio do motor, não mede aprendizagem nem prevê taxa real de acertos. |

Fontes oficiais das perguntas: [histórico e resultados das edições](https://www.fifa.com/en/tournaments/womens/womensworldcup/articles/womens-world-cup-all-time-ranking-teams) e [premiações da edição de 2023](https://www.fifa.com/en/tournaments/womens/womensworldcup/australia-new-zealand2023/awards). O validador exige URLs HTTPS em `www.fifa.com`.

Referência: Li M, Ma S, Shi Y. Examining the effectiveness of gamification as a tool promoting teaching and learning in educational settings: a meta-analysis. Front Psychol. 2023;14:1253549. doi:10.3389/fpsyg.2023.1253549.

Resultados da simulação:

| Bônus | Copa 2027: títulos | Copa 2027: perfeitas | Lendas: títulos | Lendas: perfeitas |
|---:|---:|---:|---:|---:|
| 0% | 12,2% | 1,7% | 16,1% | 3,2% |
| 2% | 16,8% | 3,0% | 20,6% | 4,8% |
| 5% | 25,4% | 6,1% | 28,3% | 8,0% |
| 10% | 40,4% | 15,2% | 43,3% | 16,8% |

Validação final da implementação, 5.000 campanhas por combinação e semente 12345. O cenário sem bônus responde incorretamente em todas as partidas; o cenário de acerto em todas as perguntas representa o efeito máximo:

| Modo | Todos os erros: títulos / perfeitas | Todos os acertos: títulos / perfeitas | Diferença nas taxas de título / perfeitas |
|---|---:|---:|---:|
| Copa 2027 | 12,7% / 2,4% | 16,1% / 3,2% | +3,4 / +0,8 pontos percentuais |
| Torneio das Lendas | 16,3% / 2,9% | 19,0% / 4,2% | +2,7 / +1,3 pontos percentuais |

## Trabalho realizado

- 2026-12-17 (GitHub Copilot CLI, Mac): simulação exploratória com uma pergunta antes de cada partida e bônus só naquela partida, sem acumular. Cenários de 0%, 2%, 5% e 10%; 5.000 campanhas por cenário e modo; `caffeinate -i` confirmado por `pmset -g assertions`. A saída mostrou aumento de títulos e campanhas perfeitas conforme o bônus cresceu.
- 2026-12-17 (GitHub Copilot CLI, Mac): decisão do usuário por 2% registrada em `.specs/DECISIONS.md`; consultor Opus não está disponível nesta sessão, e a implementação aguarda aprovação do plano e da exceção de revisão.
- 2026-12-17 (GitHub Copilot CLI, Mac): usuário aprovou o plano, as regras de resposta incorreta e a implementação sem consultor Opus. Reserva assumida às 19:07.
- 2026-12-17 (GitHub Copilot CLI, Mac): implementados 17 itens de quiz com fonte FIFA, quatro alternativas, traduções PT-BR/EN/ES, feedback sem gabarito durante a campanha e revisão ao final. Bônus de 2% configurado em `config/motor.json`; erros não penalizam e a força-base não muda. Fontes verificadas: páginas FIFA listadas em “Achados”.
- 2026-12-17 (GitHub Copilot CLI, Mac): `npm run testar-quiz` passou (17 perguntas, fontes, sete sorteios sem repetição, acerto/erro, não acúmulo e força-base); `npm run testar-idiomas` passou (233 chaves, três idiomas e layout mobile); `npm run testar` passou (600 campanhas); `npm run validar` passou sem erros (avisou que o chaveamento 2027 continua provisório); `npm run testar-acrescimos` passou; `node --check` nos cinco arquivos JS alterados e `git diff --check` passaram.
- 2026-12-17 (GitHub Copilot CLI, Mac): `caffeinate -i npm run simular-quiz -- 5000 12345` passou em 33,27 s, com `pmset -g assertions` confirmando proteção ativa. Resultado: Copa 2027 sem bônus 12,2% de títulos/1,7% de campanhas perfeitas e com quiz correto 17,4%/3,4%; Lendas 15,8%/3,2% e 19,5%/4,4%. Cenário de acertos em todas as partidas representa o efeito máximo.
- 2026-12-17 (GitHub Copilot CLI, Mac): após ajustar o simulador para sortear perguntas reais sem repetição e comparar todas erradas com todas corretas, `caffeinate -i npm run simular-quiz -- 5000 12345` passou em 34,16 s. Resultado final registrado na tabela acima: Copa 2027 12,7%/2,4% com todos os erros e 16,1%/3,2% com todos os acertos; Lendas 16,3%/2,9% e 19,0%/4,2%, respectivamente.
- 2026-12-17 (GitHub Copilot CLI, Mac): diff conferido e commit `625a0ce` criado; `git show --name-status HEAD` confirmou os 13 arquivos previstos, trailer de coautoria presente e worktree limpo.

## Questões pendentes

Nenhuma.

## Próximo passo

Nenhum; critérios de conclusão atendidos.
