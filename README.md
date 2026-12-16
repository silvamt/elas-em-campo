# Elas em Campo

Jogo de navegador, gratuito e **sem fins comerciais**, para divulgar a história do futebol feminino. A pessoa monta um time com atletas de Copas do Mundo Femininas e tenta vencer 7 jogos seguidos. A especificação completa está em [CLAUDE.md](CLAUDE.md).

> **Etapa 3 em andamento: dados reais.** As atletas e os números são reais, das **Copas de 2023** (32 seleções, 618 atletas que entraram em campo) **e 2019** (24 seleções, 442 atletas), tirados do [StatsBomb Open Data](https://github.com/statsbomb/open-data). Os grupos, a repescagem e o ranking da Copa 2027 (`data/copa2027.json`) ainda são **de teste** e a interface avisa isso. Os dados fictícios do protótipo ficaram em `data/ficticio/`.

## Dados reais

- **Fonte das estatísticas:** StatsBomb Open Data (escalações e eventos de cada jogo; competição 72, temporada 107 = Copa 2023, 30 = Copa 2019). Uso não comercial, com crédito à StatsBomb. Cada atleta tem em `fontes` os jogos de onde os números saíram.
- **Prêmios oficiais** (Bola, Chuteira e Luva de Ouro, Melhor jovem): `scripts/fontes/premios.json`, com a fonte de cada um.
- **Entram só as atletas que entraram em campo.** Minutos em tempo nominal (sem acréscimos); gols sem gol contra e sem disputa de pênaltis; amarelos incluem o primeiro de quem levou o segundo; vermelhos = direto ou segundo amarelo; posição principal = onde jogou mais minutos.
- **Nome esportivo:** o apelido registrado no StatsBomb; sem apelido, o nome como está lá (às vezes com nome do meio). A troca de vogais por números continua só na tela.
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
- Montagem: sorteio automático de seleção + edição (sem botão de dado: a tela já mostra o elenco sorteado e sorteia outro depois de cada escolha) e escolha de uma atleta por vez, 11 titulares e 5 reservas (goleira, lateral, zagueira, meio-campista, atacante). Cada atleta vai para a posição dela: primeiro como titular e, com essas vagas cheias, como reserva do setor; com titular e reserva da posição já escolhidas, ela não pode ser escolhida. A mesma atleta não se repete, mesmo de outra edição. Fora de posição só acontece no banco (reserva de outro setor) ou em troca manual, com penalidade avisada em texto.
- Ficha da atleta só com números do registro (jogos, minutos, gols, assistências, cartões, faltas, prêmios, fonte). **Nenhuma nota ou "overall" aparece.**
- Motor: força interna por setor, gols por processo de Poisson minuto a minuto, árbitra fictícia com perfil (rigorosa, equilibrada, permissiva), faltas, amarelo, segundo amarelo, vermelho direto, pênalti, expulsão (time com uma a menos) e disputa de pênaltis no mata-mata.
- Suspensões e banco: a reserva do mesmo setor entra sozinha; se não der, entra a de outro setor com penalidade. Troca manual antes de cada jogo.
- Campanha de 7 jogos nos dois modos, com tabela do grupo, chaveamento (Copa 2027) e resumo final em texto para copiar.
- Progresso salvo no próprio aparelho (localStorage). Nada sai do aparelho.
- Botão para desligar animações (respeita `prefers-reduced-motion`) e botão "pular" nas animações. A roleta troca no máximo 2,5 vezes por segundo.

Ainda falta: dados oficiais de 2027, visual final em 8 bits, som, imagem de compartilhamento e página Sobre.

## Decisões registradas

- **Montagem por posição (16/12/2026).** A atleta escolhida entra direto na posição dela: a primeira goleira é a titular, a segunda é a reserva e uma terceira não pode ser escolhida (vale para todas as posições, conforme a formação). Isso substitui a escolha manual de vaga e as 5 rodadas de banco separadas descritas no CLAUDE.md: titulares e reservas saem do mesmo sorteio. O sorteio só tira seleções com alguém que ainda caiba no time. O botão "escalar reservas automaticamente" aparece quando as 11 titulares estão escolhidas. Cada escolha é definitiva: não há botão para tirar uma atleta, para não dar para refazer o time até o ideal (a troca titular/reserva antes de cada jogo continua). Desde 16/12/2026 o sorteio da montagem também é automático, a pedido do Marcus (o sorteio da vaga da Copa continua com a roleta).
- **Nomes exibidos com números no lugar de vogais (provisório, 16/12/2026).** Na interface e no resumo compartilhado, A → 4, E → 3, I → 1, O → 0, com maiúsculas, minúsculas e letras acentuadas (ex.: "Marta" vira "M4rt4"). Os dados guardam o `nome_esportivo` original. A regra está em `config/exibicao.json` e pode ser desligada ou mudada lá; o código fica em `js/nomes.js`. **Isso não resolve a dúvida jurídica sobre o uso dos nomes**, que continua para a consulta com advogado.
- **Ordem dos dados reais (etapa 3):** começar só pela **Copa de 2023** e, se der certo, voltar edição por edição (2019, 2015...). O sorteio e a montagem já funcionam com uma única edição (testado em `scripts/testar-fluxo.js`).
- **Torneio das Lendas desligado (16/12/2026),** a pedido do Marcus: a prioridade é o modo Copa 2027.
- **Fonte dos dados reais (16/12/2026):** StatsBomb Open Data, porque traz escalação, minutos, gols, assistências, faltas e cartões de cada jogo em arquivo aberto. A lista oficial de convocadas da FIFA (PDF) não pôde ser baixada daqui.
- **36 elencos fictícios** (12 seleções inventadas × 3 edições), em vez de cerca de 16 do plano: o Torneio das Lendas precisa de 7 adversárias que não sejam de onde saiu alguma atleta do time, e com 16 elencos isso muitas vezes não seria possível.
- Vitória nos pênaltis conta para avançar, mas **não conta para a "campanha perfeita"** (7 vitórias no tempo normal).
- Desempate no grupo, por enquanto: pontos, saldo, gols pró e sorteio. Os critérios oficiais entram com o regulamento conferido.
- No Torneio das Lendas, cada adversária do mata-mata é a mais forte entre 3 sorteadas (quem chega longe costuma ser forte).

## Pendências [INFORMAR]

- **Regra de suspensão por cartões** (`config/motor.json`, bloco `suspensao`): hoje é provisória (vermelho suspende 1 jogo; 2 amarelos suspendem; amarelos zerados depois das quartas). Conferir no regulamento oficial da Copa 2027.
- `data/copa2027.json` é de **teste**. Substituir pelos 8 grupos oficiais (sorteio da FIFA de 11/12/2026), repescagem e chaveamento, só com fonte oficial.
- Licença do código e crédito dos dados (o CLAUDE.md sugere MIT).

## Próximas etapas

1. ~~Protótipo jogável com dados fictícios~~ (esta etapa).
2. Motor calibrado com o script de simulação em massa.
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
