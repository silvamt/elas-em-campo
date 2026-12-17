# 005 — Restringir quiz às edições jogáveis

Status: done
Prioridade: média
Projeto: elas-em-campo

## Objetivo

Alinhar o banco de perguntas às Copas presentes no jogo e às categorias aprovadas pelo usuário.

## Contexto

Os dados de seleções do jogo contêm as edições 2011, 2015, 2019 e 2023. O banco atual contém questões de 1991 a 2023 e inclui placares e quantidades de gols. O usuário aprovou 20 questões: cinco categorias para cada uma das quatro edições.

## Arquivos relevantes

- `data/quiz.json`
- `js/quiz.js`
- `scripts/testar-quiz.js`
- `README.md`
- `.specs/DECISIONS.md`

## Escopo

- Manter exclusivamente as edições 2011, 2015, 2019 e 2023.
- Criar uma questão por edição para sede, campeã, vice-campeã, terceiro lugar e vencedora da Chuteira de Ouro.
- Não perguntar placares nem quantidades de gols; não incluir esses números nas explicações.
- Verificar respostas em fontes oficiais da FIFA e manter versões PT-BR, EN e ES.
- Validar por código o conjunto permitido de edições e categorias.

## Fora do escopo

- Alterar a mecânica do bônus, o feedback pré-partida ou o resumo final do quiz.
- Alterar os dados de atletas e seleções.

## Dependências

- 004 — base do quiz, tela pré-jogo, revisão final e testes.

## Critérios de conclusão

- [x] Existem exatamente 20 perguntas, uma por categoria e edição.
- [x] Nenhuma pergunta trata de edição fora da base jogável, placar ou quantidade de gols.
- [x] Cada item tem fonte oficial FIFA e conteúdo nos três idiomas.
- [x] O teste rejeita edições/categorias inválidas e perguntas sobre gols/placares.
- [x] Testes pertinentes e validação passam.
- [x] Diff revisado e commit local criado.

## Achados

Fontes FIFA verificadas:

- 2011: [classificação e pódio](https://www.fifa.com/en/tournaments/womens/womensworldcup/fifa-womens-world-cup-germany-2011/standings), [sede](https://www.fifa.com/en/tournaments/womens/womensworldcup/fifa-womens-world-cup-germany-2011) e [Chuteira de Ouro](https://www.fifa.com/en/tournaments/womens/womensworldcup/fifa-womens-world-cup-germany-2011/articles/sawa-golden-ball-boot-winner).
- 2015: [torneio e resultados](https://www.fifa.com/en/tournaments/womens/womensworldcup/fifa-womens-world-cup-canada-2015) e [premiações](https://www.fifa.com/en/tournaments/womens/womensworldcup/fifa-womens-world-cup-canada-2015/articles/individual-awards-golden-silver-bronze-ball-boot-glove).
- 2019: [torneio e resultados](https://www.fifa.com/en/tournaments/womens/womensworldcup/fifa-womens-world-cup-france-2019) e [premiações](https://www.fifa.com/en/tournaments/womens/womensworldcup/fifa-womens-world-cup-france-2019/articles/megan-rapinoe-usa-adidas-golden-ball-adidas-golden-boot).
- 2023: [torneio e resultados](https://www.fifa.com/en/tournaments/womens/womensworldcup/australia-new-zealand2023), [pódio](https://www.fifa.com/en/tournaments/womens/womensworldcup/australia-new-zealand2023/articles/tournament-review-england-spain-australia-new-zealand-beyond-greatness/) e [premiações](https://www.fifa.com/en/tournaments/womens/womensworldcup/australia-new-zealand2023/awards).

## Trabalho realizado

- 2026-12-17 (GitHub Copilot CLI, Mac): conferidos os anos disponíveis em `data/selecoes.json` (2011, 2015, 2019 e 2023), o banco atual e resultados oficiais FIFA para placares finais, terceiros lugares e Chuteiras de Ouro.
- 2026-12-17 (GitHub Copilot CLI, Mac): substituído o banco por 20 questões, uma por categoria e edição, com traduções PT-BR/EN/ES e fontes FIFA. As páginas oficiais confirmam sedes, campeãs, vice-campeãs, terceiros lugares e vencedoras da Chuteira de Ouro; o texto do quiz não contém placares nem totais de gols.
- 2026-12-17 (GitHub Copilot CLI, Mac): `npm run testar-quiz`, `npm run testar-idiomas`, `npm run testar` e `npm run validar` passaram; validação conferiu 96 seleções/edições e 1.782 registros de atletas. `node scripts/simular-quiz.js 1000 12345` reportou títulos de 14,1% para 15,8% na Copa 2027 e de 15,0% para 18,9% nas Lendas com quiz correto; campanhas perfeitas de 2,3% para 3,3% e de 2,4% para 4,9%, respectivamente. O teste estrutural com 10 campanhas por cenário foi apenas amostra de tempo, não base para comparação.

## Questões pendentes

## Próximo passo

Concluído; banco em `data/quiz.json`, validação em `js/quiz.js` e testes em `scripts/testar-quiz.js`.
