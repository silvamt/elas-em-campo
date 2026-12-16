# Elas em Campo

Jogo de navegador, gratuito e **sem fins comerciais**, para divulgar a história do futebol feminino. A pessoa monta um time com atletas de Copas do Mundo Femininas e tenta vencer 7 jogos seguidos. A especificação completa está em [CLAUDE.md](CLAUDE.md).

> **Etapa 3 em andamento: dados reais.** As atletas e os números são reais, das **Copas de 2023** (32 seleções, 618 atletas que entraram em campo) **e 2019** (24 seleções, 442 atletas), tirados do [StatsBomb Open Data](https://github.com/statsbomb/open-data). Os **grupos da Copa 2027** (`data/copa2027.json`) são os reais do sorteio de 11/12/2026; o **chaveamento do mata-mata ainda é provisório** e a interface avisa isso. Os dados fictícios do protótipo ficaram em `data/ficticio/`.

## Dados reais

- **Fonte das estatísticas:** StatsBomb Open Data (escalações e eventos de cada jogo; competição 72, temporada 107 = Copa 2023, 30 = Copa 2019). Uso não comercial, com crédito à StatsBomb. Cada atleta tem em `fontes` os jogos de onde os números saíram.
- **Prêmios oficiais** (Bola, Chuteira e Luva de Ouro, Melhor jovem): `scripts/fontes/premios.json`, com a fonte de cada um.
- **Entram só as atletas que entraram em campo.** Minutos em tempo nominal (sem acréscimos); gols sem gol contra e sem disputa de pênaltis; amarelos incluem o primeiro de quem levou o segundo; vermelhos = direto ou segundo amarelo; posição principal = onde jogou mais minutos.
- **Nome esportivo:** o apelido registrado no StatsBomb; sem apelido, o nome como está lá (às vezes com nome do meio).
- **Para gerar de novo:** baixe os arquivos do StatsBomb (`data/matches/72/<temporada>.json`, `data/lineups/<id>.json`, `data/events/<id>.json`) para uma pasta por edição e rode `node scripts/importar-statsbomb.js 2023=<pasta 2023> [2019=<pasta 2019>]`. Não edite `data/atletas.json` e `data/selecoes.json` à mão.

## Como jogar no computador

Os módulos JavaScript precisam de um servidor local (abrir o `index.html` direto do disco não funciona).

```bash
python3 -m http.server 8080
```

Depois abra `http://localhost:8080` no navegador (no celular, use o endereço do computador na mesma rede).

## Scripts

```bash
node scripts/validar-dados.js        # esquema, IDs únicos, posições, fontes, copa2027.json
node scripts/simular-campanhas.js    # milhares de campanhas: taxa de título e de campanha perfeita
node scripts/testar-fluxo.js         # fluxo completo com escolhas aleatórias e regras do jogo
node scripts/gerar-dados-ficticios.js  # recria os dados fictícios em data/ficticio/ (mesma semente = mesmos dados)
node scripts/importar-statsbomb.js 2023=<pasta>  # gera os dados reais a partir do StatsBomb Open Data
```

## O que o protótipo já faz

- Modo **Copa 2027**, formação, estilo e dificuldade. O **Torneio das Lendas** está desligado por enquanto (`MODO_LENDAS_LIGADO` em `js/app.js`); o código continua lá.
- Montagem por vaga: para cada vaga (as 11 titulares na ordem da formação, depois as 5 reservas: goleira, lateral, zagueira, meio-campista, atacante) saem **4 atletas daquela posição, de países diferentes**, e a pessoa escolhe uma. O **país** da escolhida (nas duas edições) sai dos sorteios seguintes, então o time tem 16 países diferentes. As opções aparecem em ordem alfabética, nunca por força. Fora de posição só acontece no banco (reserva de outro setor) ou em troca manual, com penalidade avisada em texto.
- Ficha da atleta só com números do registro (jogos, minutos, gols, assistências, cartões, faltas, prêmios, fonte). **Nenhuma nota ou "overall" aparece.**
- Motor: força interna por setor, gols por processo de Poisson minuto a minuto, árbitra fictícia com perfil (rigorosa, equilibrada, permissiva), faltas, amarelo, segundo amarelo, vermelho direto, pênalti, expulsão (time com uma a menos) e disputa de pênaltis no mata-mata.
- Suspensões e banco: a reserva do mesmo setor entra sozinha; se não der, entra a de outro setor com penalidade. Troca manual antes de cada jogo.
- Campanha de 7 jogos nos dois modos, com tabela do grupo, chaveamento (Copa 2027) e resumo final em texto para copiar.
- Sem "continuar de onde parei" (decisão de 16/12/2026): cada visita começa na abertura. O aparelho só guarda a preferência de animação (localStorage). Nada sai do aparelho.
- Botão para desligar animações (respeita `prefers-reduced-motion`) e botão "pular" nas animações. A roleta troca no máximo 2,5 vezes por segundo.

Ainda falta: dados oficiais de 2027, visual final em 8 bits, som, imagem de compartilhamento e página Sobre.

## Decisões registradas

- **Montagem por vaga com 4 opções (16/12/2026),** a pedido do Marcus, para caber melhor no celular: substitui o sorteio de seleção + edição. Para cada vaga saem 4 atletas da posição, de 4 países diferentes (sorteio uniforme entre os países disponíveis e, dentro do país, entre as atletas da posição nas duas edições). O país inteiro da atleta escolhida sai dos sorteios seguintes (há 36 países entre 2019 e 2023, para 16 vagas). Quantidade de opções: `OPCOES_POR_SORTEIO` em `js/escalacao.js`. Cada escolha é definitiva (a troca titular/reserva antes de cada jogo continua). O botão "escalar reservas automaticamente" aparece depois das 11 titulares.
- **Nomes exibidos como estão nos dados (16/12/2026).** A troca provisória de vogais por números (ex.: "Marta" → "M4rt4") foi desligada a pedido do Marcus. A regra continua em `config/exibicao.json` (`trocar_letras_por_numeros: false`) e em `js/nomes.js`, caso se queira religar. **A dúvida jurídica sobre o uso dos nomes continua para a consulta com advogado.**
- **Ordem dos dados reais (etapa 3):** começar só pela **Copa de 2023** e, se der certo, voltar edição por edição (2019, 2015...). O sorteio e a montagem já funcionam com uma única edição (testado em `scripts/testar-fluxo.js`).
- **Torneio das Lendas desligado (16/12/2026),** a pedido do Marcus: a prioridade é o modo Copa 2027.
- **Fonte dos dados reais (16/12/2026):** StatsBomb Open Data, porque traz escalação, minutos, gols, assistências, faltas e cartões de cada jogo em arquivo aberto. A lista oficial de convocadas da FIFA (PDF) não pôde ser baixada daqui.
- **36 elencos fictícios** (12 seleções inventadas × 3 edições), em vez de cerca de 16 do plano: o Torneio das Lendas precisa de 7 adversárias que não sejam de onde saiu alguma atleta do time, e com 16 elencos isso muitas vezes não seria possível.
- Vitória nos pênaltis conta para avançar, mas **não conta para a "campanha perfeita"** (7 vitórias no tempo normal).
- Desempate no grupo, por enquanto: pontos, saldo, gols pró e sorteio. Os critérios oficiais entram com o regulamento conferido.
- No Torneio das Lendas, cada adversária do mata-mata é a mais forte entre 3 sorteadas (quem chega longe costuma ser forte).

## Pendências [INFORMAR]

- **Regra de suspensão por cartões** (`config/motor.json`, bloco `suspensao`): hoje é provisória (vermelho suspende 1 jogo; 2 amarelos suspendem; amarelos zerados depois das quartas). Conferir no regulamento oficial da Copa 2027.
- `data/copa2027.json`: os 8 grupos (sorteio de 11/12/2026) foram conferidos em três fontes que concordam (UEFA, theScore, CNN), porque as páginas da FIFA não abriram daqui; a FIFA confirma os grupos do Brasil e da Espanha e a repescagem. Falta o **chaveamento oficial do mata-mata** (hoje provisório; só se sabe que os grupos G e H se cruzam) e, depois de 06/03/2027, as vencedoras da repescagem. A força das adversárias vem da posição no ranking FIFA de 07/12/2026 (ESPN; top 10 conferido em outra fonte).
- Licença do código e crédito dos dados (o CLAUDE.md sugere MIT).

## Próximas etapas

1. ~~Protótipo jogável com dados fictícios~~ (esta etapa).
2. ~~Motor calibrado~~ (16/12/2026): adversárias de 2027 na mesma régua dos elencos reais (`copa2027_forca` em `config/motor.json`) e dificuldade ajustada para título em cerca de 25% (fácil), 12% (normal) e 4% (difícil) com o time escolhido bem.
3. Dados reais: **Copas de 2023 e 2019 feitas**; depois, edição por edição. A lista de convocadas da FIFA (nomes da camisa) ainda falta. Cada número com fonte; campo sem dado = `null`.
4. Interface final em 8 bits, animações, tela de resultado e imagem de compartilhamento.
5. Página Sobre e revisão ética e jurídica (incluindo os nomes das atletas).
6. Lançamento até maio de 2027.

## Estrutura

```
index.html            interface (uma página)
css/estilo.css        estilo provisório, mobile first
js/app.js             telas e toques
js/escalacao.js       formações, montagem, banco, escalação do jogo
js/sorteio.js         sorteios (seleção+edição, árbitra, vaga, adversárias)
js/motor.js           força interna, partida minuto a minuto, pênaltis
js/campanha.js        7 jogos, grupos, mata-mata, suspensões, resumo
js/dados.js           índices dos dados e ficha da atleta
js/nomes.js           nome exibido das atletas
js/estado.js          salvamento local
js/textos.js          textos da interface (pronto para tradução)
js/aleatorio.js       sorteios com semente
config/motor.json     parâmetros do motor
config/exibicao.json  regra de exibição dos nomes
data/                 atletas e seleções reais; copa2027.json de teste; data/ficticio/ com os fictícios
scripts/              validação, simulação, teste do fluxo, importação do StatsBomb, geração dos fictícios
```
