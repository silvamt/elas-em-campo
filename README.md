# Elas em Campo

Jogo de navegador, gratuito e sem fins comerciais, para divulgar a história do futebol feminino no embalo da Copa do Mundo Feminina de 2027, no Brasil.

Você monta um time com atletas que jogaram as Copas de 2011, 2015, 2019 e 2023 e tenta ser campeã vencendo 7 jogos seguidos: 3 na fase de grupos e 4 no mata-mata. Há dois modos:

- **Copa 2027:** seu time entra na Copa real de 2027, numa das vagas da repescagem, sorteada.
- **Torneio das Lendas:** seu time enfrenta seleções históricas completas.

O jogo mostra só estatísticas reais das atletas, com a fonte de cada número. Não é um produto oficial e não tem vínculo com FIFA, CBF, federações ou clubes. Mais detalhes em [sobre.html](sobre.html).

## Como rodar no computador

É um site estático, sem backend. Os módulos JavaScript precisam de um servidor local:

```bash
python3 -m http.server 8080
```

Depois abra `http://localhost:8080`.

## Idiomas

A interface e as páginas Sobre estão disponíveis em português do Brasil, inglês e espanhol. Use o seletor de idioma no rodapé da tela inicial; a preferência fica salva apenas no aparelho.

## Scripts

```bash
node scripts/validar-dados.js        # confere esquema, IDs, posições e fontes dos dados
node scripts/testar-fluxo.js         # joga campanhas completas com escolhas aleatórias
node scripts/testar-substituicoes.js # confere as janelas, o banco e a expulsão
node scripts/testar-animacao.js       # confere que a partida continua após gols e encerra no fim
node scripts/testar-idiomas.js       # confere traduções e preferência local de idioma
node scripts/simular-campanhas.js    # milhares de campanhas: taxa de título e de campanha perfeita
```

## Dados

- **2019 e 2023:** [StatsBomb Open Data](https://github.com/statsbomb/open-data), gerados com `scripts/importar-statsbomb.js`.
- **2011 e 2015:** [FBref](https://fbref.com), transcritos em `scripts/fontes/` e gerados com `scripts/importar-fbref.js`, com os gols conferidos no [RSSSF](https://rsssf.org).
- **Copa 2027:** grupos reais do sorteio de 11/12/2026 em `data/copa2027.json`. O chaveamento do mata-mata ainda é provisório.

Nenhuma estatística é preenchida de memória: campo sem fonte fica `null`. Não edite `data/atletas.json` nem `data/selecoes.json` à mão.

### Idade na ficha

`data/idades.json` guarda a idade em anos completos na abertura da edição, por ID de atleta, e links para as listas de convocadas (2011, 2015, 2019 e 2023). As datas de nascimento não são armazenadas. Se não houver registro para uma atleta, a ficha omite a idade. O dado não altera a força base; só ajusta levemente o cansaço durante a partida.

### Substituições automáticas

Nas partidas do seu time, cada lado pode trocar uma jogadora no intervalo e após os minutos 60, 70 e 80. A reserva da mesma posição precisa melhorar o rendimento em pelo menos 2 pontos internos. Se o ganho for quase igual, o amarelo desempata. A goleira segue a mesma regra; expulsas e vagas vazias não são repostas. O estilo ofensivo aumenta o cansaço; sem idade registrada o fator é neutro. Adversárias de 2027 sem elenco usam reservas anônimas. O cansaço zera no jogo seguinte. A animação pode ser pulada e o lance mostra apenas minuto, quem sai e quem entra.

## Contato

Pedidos de retirada de nome ou correção de dados: marcus.silva@unb.br.

## Licença

Código sob a licença MIT (ver `LICENSE`). Os dados têm crédito às fontes e seguem as condições delas. A fonte em pixel segue a SIL Open Font License 1.1 (`assets/fontes/`).
