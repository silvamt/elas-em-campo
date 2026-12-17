# Elas em Campo

Jogo de navegador, gratuito e **sem fins comerciais**, para divulgar a história do futebol feminino. A pessoa monta um time com atletas de Copas do Mundo Femininas e tenta vencer 7 jogos seguidos. A especificação completa está em [CLAUDE.md](CLAUDE.md).

> **Etapa 3 em andamento: dados reais.** As atletas e os números são reais, das **Copas de 2023** (32 seleções, 618 atletas que entraram em campo), **2019** (24 seleções, 442 atletas), tiradas do [StatsBomb Open Data](https://github.com/statsbomb/open-data), **2015** (24 seleções, 439 atletas) e **2011** (16 seleções, 283 atletas), tiradas do [FBref](https://fbref.com) com os gols conferidos no RSSSF ([2015](https://rsssf.org/tablesw/wwc2015f.html), [2011](https://rsssf.org/tablesw/wwc2011f.html)). Os **grupos da Copa 2027** (`data/copa2027.json`) são os reais do sorteio de 11/12/2026; o **chaveamento do mata-mata ainda é provisório** e a interface avisa isso. Os dados fictícios do protótipo ficaram em `data/ficticio/`.

## Dados reais

- **Fonte das estatísticas:** StatsBomb Open Data (escalações e eventos de cada jogo; competição 72, temporada 107 = Copa 2023, 30 = Copa 2019). Uso não comercial, com crédito à StatsBomb. Cada atleta tem em `fontes` os jogos de onde os números saíram.
- **Prêmios oficiais** (Bola, Chuteira e Luva de Ouro, Melhor jovem): `scripts/fontes/premios.json`, com a fonte de cada um.
- **Entram só as atletas que entraram em campo.** Minutos em tempo nominal (sem acréscimos); gols sem gol contra e sem disputa de pênaltis; amarelos incluem o primeiro de quem levou o segundo; vermelhos = direto ou segundo amarelo; posição principal = onde jogou mais minutos.
- **Nome esportivo:** o apelido registrado no StatsBomb; sem apelido, o nome como está lá (às vezes com nome do meio).
- **Copa de 2015 (FBref):** as tabelas de cada seleção (jogos, minutos, gols, assistências, amarelos, vermelhos) estão transcritas em `scripts/fontes/fbref-2015/`, uma por seleção, com a fonte de cada uma em `selecoes.json` da mesma pasta. Os gols de todas as seleções batem com o RSSSF (soma por seleção, sem gols contra). Faltas não existem para 2015 (`null`). O **Japão** não tem página de elenco que abra daqui: os números vêm da soma dos relatórios dos 7 jogos (FBref e ESPN), e assistências e cartões do Japão ficam `null`, porque dois relatórios não dizem quem levou os amarelos. Correção com fonte: Sarah Nnodim (Nigéria) teve 1 vermelho, não 2. Prêmios de 2015 com fonte no mesmo arquivo.
- **Copa de 2011 (FBref):** do mesmo jeito, em `scripts/fontes/fbref-2011/`. Os gols das 16 seleções batem com o RSSSF (o gol contra de Daiane, do Brasil, fica fora). O **Canadá** não tem página de elenco que abra daqui: os números vêm da soma dos relatórios dos 3 jogos no FBref, e os cartões do Canadá ficam `null`, porque dois relatórios deixam os cartões em branco. Quatro atletas sem posição no FBref (Ester, Teresa Noyola, Ogonna Chukwudi, Choe Mi-gyong) usam a posição da lista de inscritas da Wikipédia. Prêmios de 2011 (Bola, Chuteira e Luva de Ouro, Melhor jovem) com fonte no mesmo arquivo. 150 atletas de 2011 também jogaram uma Copa mais recente e são a mesma pessoa no jogo (9 por ligação manual: nome de casada, apelido ou nome completo; ligações duvidosas ficam de fora).
- **Posições em 2015:** o FBref só separa goleira, defensora, meio-campista e atacante. Defensora entra como zagueira, com lateral como posição secundária (penalidade pequena se jogar na lateral). Quem também jogou 2019 ou 2023 (192 atletas) herda a posição detalhada do StatsBomb e é a mesma pessoa no jogo: a ficha junta as Copas dela e o nome exibido é o da edição mais recente. A ligação é pelo nome na mesma seleção; 14 casos de nome diferente (apelido, nome de casada) estão listados à mão em `ligacoes_manuais`.
- **Para gerar de novo:** baixe os arquivos do StatsBomb (`data/matches/72/<temporada>.json`, `data/lineups/<id>.json`, `data/events/<id>.json`) para uma pasta por edição e rode `node scripts/importar-statsbomb.js 2023=<pasta 2023> [2019=<pasta 2019>]`; depois `node scripts/importar-fbref.js 2015` e `node scripts/importar-fbref.js 2011` (nessa ordem: cada edição só se liga às mais recentes). Cada importador troca só as suas edições. Não edite `data/atletas.json` e `data/selecoes.json` à mão.
- **Termos de uso do FBref:** o FBref (Sports Reference) tem regras sobre reaproveitar os dados dele. Fica para a consulta com advogado, junto com os nomes; o crédito ao FBref está nos dados e vai para a página Sobre.

## Como jogar no computador

Os módulos JavaScript precisam de um servidor local (abrir o `index.html` direto do disco não funciona).

```bash
python3 -m http.server 8080
```

Depois abra `http://localhost:8080` no navegador (no celular, use o endereço do computador na mesma rede).

## Scripts

```bash
node scripts/validar-dados.js        # esquema, IDs únicos, posições, fontes, copa2027.json
node scripts/simular-campanhas.js    # milhares de campanhas nos dois modos: taxa de título e de campanha perfeita (--so-copa: só a Copa 2027)
node scripts/testar-fluxo.js         # fluxo completo com escolhas aleatórias e regras do jogo
node scripts/gerar-dados-ficticios.js  # recria os dados fictícios em data/ficticio/ (mesma semente = mesmos dados)
node scripts/importar-statsbomb.js 2023=<pasta>  # gera os dados reais a partir do StatsBomb Open Data
```

## O que o protótipo já faz

- Modo **Copa 2027** (em destaque) ou **Torneio das Lendas**, formação, estilo e escolha das atletas: **Eu escolho** ou **Modo preguiça**, em que o jogo escolhe ao acaso uma das 4 sorteadas em cada vaga e mostra o time pronto. A dificuldade não aparece mais na interface: desde 17/12/2026 fica fixa no **normal** (pedido do Marcus); os três níveis continuam em `config/motor.json` para o script de simulação. O Lendas pode ser escondido de novo com `MODO_LENDAS_LIGADO` em `js/app.js`.
- Montagem por vaga: para cada vaga (as 11 titulares na ordem da formação, depois as 5 reservas: goleira, lateral, zagueira, meio-campista, atacante) saem **4 atletas daquela posição, de países diferentes**, e a pessoa escolhe uma. O **país** da escolhida (em todas as edições) sai dos sorteios seguintes, então o time tem 16 países diferentes. As opções aparecem em ordem alfabética, nunca por força. Fora de posição só acontece no banco (reserva de outro setor) ou em troca manual, com penalidade avisada em texto.
- Ficha da atleta só com números do registro (jogos, minutos, gols, assistências, cartões, faltas, prêmios, fonte). **Nenhuma nota ou "overall" aparece.**
- Motor: força interna por setor, gols por processo de Poisson minuto a minuto, árbitra fictícia com perfil (rigorosa, equilibrada, permissiva), faltas, amarelo, segundo amarelo, vermelho direto, pênalti, expulsão (time com uma a menos) e disputa de pênaltis no mata-mata.
- Suspensões e banco: a reserva do mesmo setor entra sozinha; se não der, entra a de outro setor com penalidade. Troca manual antes de cada jogo.
- Campanha de 7 jogos nos dois modos, com tabela do grupo, chaveamento (Copa 2027) e resumo final em texto para copiar.
- Sem "continuar de onde parei" (decisão de 16/12/2026): cada visita começa na abertura. O aparelho só guarda as preferências de animação e de som (localStorage). Nada sai do aparelho.
- **Visual em 8 bits (etapa 4):** paleta de 16 cores chapadas, fonte de pixel nos títulos, botões e números, e fonte do sistema nos textos longos. As animações são desenhadas em código num canvas de baixa resolução, ampliado com `image-rendering: pixelated`:
  - embaralhar das 4 atletas a cada vaga (no lugar do dado, pedido de 16/12/2026);
  - roleta da vaga da repescagem;
  - partida vista de cima, com jogadoras em bloco e a bola ilustrando os lances que o motor já calculou; gol com placar grande; árbitra levantando o cartão com cor, ícone (! ou X) e texto; expulsa sai do desenho;
  - disputa de pênaltis cobrança a cobrança, com a goleira pulando e um ícone por cobrança (visto ou X);
  - troféu genérico em pixel com confete, no título.
- Acessibilidade das animações: botão "pular" em todas, botão para desligar (respeita `prefers-reduced-motion`), nada troca mais de 3 vezes por segundo (`PISCA_MS` = 340 ms em `js/pixel.js`) e os lances da partida continuam em texto embaixo do canvas.
- Som em estilo chiptune gerado com a Web Audio API (`js/sons.js`), sem arquivos de áudio. **Começa desligado**; o botão fica na abertura e antes de cada jogo.
- Imagem de compartilhamento gerada no próprio aparelho (`js/compartilhar.js`, 1080 x 1440, sem fotos): resultado, jogos, artilheira, cartões, árbitra mais rigorosa e escalação. Botão de compartilhar do aparelho, quando existe, e "Baixar imagem".
- **Fonte de pixel:** "Elas Pixel", subconjunto da Press Start 2P (de Cody "CodeMan38" Boisclair), sob a SIL Open Font License 1.1, renomeada por causa do nome reservado da licença. Licença e créditos em `assets/fontes/`.

- **Página Sobre (etapa 5, 17/12/2026):** `sobre.html`, aberta pelo link na abertura e no rodapé. Traz o propósito, os avisos (sem fins comerciais, sem vínculo oficial, sem marcas), a privacidade, como o jogo funciona, as fontes dos dados, o pedido de retirada ou correção e os créditos. O e-mail de contato ainda está marcado como "a publicar".

Ainda falta: dados oficiais de 2027 e o endereço do e-mail de contato na página Sobre.

## Revisão da seção 5 do CLAUDE.md (17/12/2026)

- Sem anúncios, doações, patrocínio ou afiliados: conferido, nada disso no código.
- Sem cadastro, login ou coleta de dados: conferido. O `localStorage` só guarda as preferências de animação e de som (`guardar()` em `js/app.js`).
- Sem rastreamento: conferido. Nenhum script, fonte ou imagem vem de outro site; o único `fetch` lê os JSON do próprio projeto.
- Sem fotos, rostos, escudos ou marcas: conferido. A imagem de compartilhamento é só texto e pixel art própria.
- Não usa "Copa do Mundo FIFA" como nome e diz que não é oficial: conferido na abertura, no rodapé e na página Sobre.
- Página Sobre com propósito, declaração de não comercial, fontes e canal de retirada: feita; o canal é um e-mail só do projeto (decisão do Marcus, 17/12/2026), **falta o endereço**.
- Código aberto: licença MIT (`LICENSE`, aprovada pelo Marcus em 17/12/2026). Vale só para o código; os dados seguem com crédito às fontes e a fonte em pixel segue a OFL.

**Para a consulta com advogado de direito desportivo:**
- uso dos nomes reais das atletas;
- termos de uso do FBref (Sports Reference) para os dados de 2011 e 2015;
- termos da licença do StatsBomb Open Data (uso não comercial com crédito) para 2019 e 2023;
- uso de "Copa 2027" e do nome dos países no jogo.

## Decisões registradas

- **Montagem por vaga com 4 opções (16/12/2026),** a pedido do Marcus, para caber melhor no celular: substitui o sorteio de seleção + edição. Para cada vaga saem 4 atletas da posição, de 4 países diferentes (sorteio uniforme entre os países disponíveis e, dentro do país, entre as atletas da posição em todas as edições). O país inteiro da atleta escolhida sai dos sorteios seguintes (há 41 países entre 2011, 2015, 2019 e 2023, para 16 vagas). Quantidade de opções: `OPCOES_POR_SORTEIO` em `js/escalacao.js`. Cada escolha é definitiva (a troca titular/reserva antes de cada jogo continua). O botão "escalar reservas automaticamente" aparece depois das 11 titulares.
- **Nomes exibidos como estão nos dados (16/12/2026).** A troca provisória de vogais por números (ex.: "Marta" → "M4rt4") foi desligada a pedido do Marcus. A regra continua em `config/exibicao.json` (`trocar_letras_por_numeros: false`) e em `js/nomes.js`, caso se queira religar. **A dúvida jurídica sobre o uso dos nomes continua para a consulta com advogado.**
- **Ordem dos dados reais (etapa 3):** começar só pela **Copa de 2023** e, se der certo, voltar edição por edição (2019, 2015...). O sorteio e a montagem já funcionam com uma única edição (testado em `scripts/testar-fluxo.js`).
- **Torneio das Lendas desligado e religado (16/12/2026),** a pedido do Marcus: primeiro ficou escondido para priorizar a Copa 2027; com os dados reais de 2011 a 2023 (96 seleções históricas) voltou como segunda opção na abertura. As três adversárias do grupo aparecem uma a uma numa animação em pixel. Nenhuma adversária pode ter atleta do time: ficam de fora a seleção e edição de onde saiu cada atleta e também as outras Copas em que a mesma pessoa jogou (senão a mesma atleta poderia aparecer dos dois lados). A dificuldade tem um ajuste próprio (`lendas_forca` em `config/motor.json`, 1,05 sobre a força das adversárias) para o título sair com chance parecida com a da Copa 2027.
- **Fonte dos dados reais (16/12/2026):** StatsBomb Open Data, porque traz escalação, minutos, gols, assistências, faltas e cartões de cada jogo em arquivo aberto. A lista oficial de convocadas da FIFA (PDF) não pôde ser baixada daqui.
- **36 elencos fictícios** (12 seleções inventadas × 3 edições), em vez de cerca de 16 do plano: o Torneio das Lendas precisa de 7 adversárias que não sejam de onde saiu alguma atleta do time, e com 16 elencos isso muitas vezes não seria possível.
- Vitória nos pênaltis conta para avançar, mas **não conta para a "campanha perfeita"** (7 vitórias no tempo normal).
- Desempate no grupo, por enquanto: pontos, saldo, gols pró e sorteio. Os critérios oficiais entram com o regulamento conferido.
- No Torneio das Lendas, cada adversária do mata-mata é a mais forte entre 3 sorteadas (quem chega longe costuma ser forte).

## Pendências [INFORMAR]

- **Regra de suspensão por cartões** (`config/motor.json`, bloco `suspensao`): hoje é provisória (vermelho suspende 1 jogo; 2 amarelos suspendem; amarelos zerados depois das quartas). Conferir no regulamento oficial da Copa 2027.
- `data/copa2027.json`: os 8 grupos (sorteio de 11/12/2026) foram conferidos em três fontes que concordam (UEFA, theScore, CNN), porque as páginas da FIFA não abriram daqui; a FIFA confirma os grupos do Brasil e da Espanha e a repescagem. Falta o **chaveamento oficial do mata-mata** (hoje provisório; só se sabe que os grupos G e H se cruzam) e, depois de 06/03/2027, as vencedoras da repescagem. A força das adversárias vem da posição no ranking FIFA de 07/12/2026 (ESPN; top 10 conferido em outra fonte).
- Endereço do e-mail de contato do projeto, para a página Sobre.

## Próximas etapas

1. ~~Protótipo jogável com dados fictícios~~ (esta etapa).
2. ~~Motor calibrado~~ (16/12/2026): adversárias de 2027 na mesma régua dos elencos reais (`copa2027_forca` em `config/motor.json`) e dificuldade ajustada para título em cerca de 25% (fácil), 12% (normal) e 4% (difícil) com o time escolhido bem.
3. Dados reais: **Copas de 2023, 2019, 2015 e 2011 feitas**; depois, edição por edição. A lista de convocadas da FIFA (nomes da camisa) ainda falta. Cada número com fonte; campo sem dado = `null`.
4. ~~Interface final em 8 bits~~ (16/12/2026): visual, animações, som e imagem de compartilhamento. Falta testar com pessoas reais no celular, cronometrando uma partida completa.
5. Página Sobre e revisão ética e jurídica (incluindo os nomes das atletas).
6. Lançamento até maio de 2027.

## Estrutura

```
index.html            interface (uma página)
css/estilo.css        estilo em 8 bits, mobile first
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
js/pixel.js           paleta, palco em canvas, números em pixel, laço de animação
js/animacoes.js       embaralhar, roleta, partida, pênaltis e troféu
js/sons.js            sons chiptune (Web Audio), começam desligados
js/compartilhar.js    imagem do resultado gerada no aparelho
assets/fontes/        fonte de pixel (OFL) com licença e créditos
config/motor.json     parâmetros do motor
config/exibicao.json  regra de exibição dos nomes
data/                 atletas e seleções reais; copa2027.json de teste; data/ficticio/ com os fictícios
scripts/              validação, simulação, teste do fluxo, importação do StatsBomb e do FBref (2011 e 2015), geração dos fictícios
```

## Licença

Código sob a licença MIT (ver `LICENSE`). Os dados têm crédito às fontes (StatsBomb Open Data, FBref, RSSSF e as fontes dos prêmios) e seguem as condições delas. A fonte em pixel segue a SIL Open Font License 1.1 (`assets/fontes/`).
