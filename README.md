# Elas em Campo

[Português (Brasil)](#pt-br) · [English](#english) · [Español](#español)

## PT-BR

Jogo de navegador, gratuito e sem fins comerciais, para divulgar a história do futebol feminino no embalo da Copa do Mundo Feminina de 2027, no Brasil.

Você monta um time com atletas que jogaram as Copas de 2011, 2015, 2019 e 2023 e tenta ser campeã vencendo 7 jogos seguidos: 3 na fase de grupos e 4 no mata-mata. Há dois modos:

- **Copa 2027:** seu time entra na Copa real de 2027, numa das vagas da repescagem, sorteada.
- **Torneio das Lendas:** seu time enfrenta seleções históricas completas.

A dificuldade fica fixa em Normal.

O jogo mostra só estatísticas reais das atletas, com a fonte de cada número. Não é um produto oficial e não tem vínculo com FIFA, CBF, federações ou clubes. Mais detalhes em [sobre.html](sobre.html).

### Como rodar no computador

É um site estático, sem backend. Os módulos JavaScript precisam de um servidor local:

```bash
python3 -m http.server 8080
```

Depois abra `http://localhost:8080`.

### Idiomas

A interface e as páginas Sobre estão disponíveis em português do Brasil, inglês e espanhol. Use o seletor de idioma no rodapé da tela inicial; a preferência fica salva apenas no aparelho.

### Scripts

```bash
node scripts/validar-dados.js        # confere esquema, IDs, posições e fontes dos dados
node scripts/testar-fluxo.js         # joga campanhas completas com escolhas aleatórias
node scripts/testar-acrescimos.js    # confere eventos e tempo adicional nos dois tempos
node scripts/testar-substituicoes.js # confere as janelas, o banco e a expulsão
node scripts/testar-animacao.js      # confere eventos tardios e fim após os acréscimos
node scripts/testar-cartao.js        # confere que o cartão de compartilhamento não corta frases
node scripts/testar-idiomas.js       # confere traduções e preferência local de idioma
node scripts/testar-quiz.js          # confere perguntas, fontes, bônus e respostas do quiz
node scripts/simular-campanhas.js    # milhares de campanhas: taxa de título e de campanha perfeita
node scripts/simular-quiz.js         # compara campanhas com todos os erros e todos os acertos
```

### Dados

- **2019 e 2023:** [StatsBomb Open Data](https://github.com/statsbomb/open-data), gerados com `scripts/importar-statsbomb.js`.
- **2011 e 2015:** [FBref](https://fbref.com), transcritos em `scripts/fontes/` e gerados com `scripts/importar-fbref.js`, com os gols conferidos no [RSSSF](https://rsssf.org).
- **Copa 2027:** grupos reais do sorteio de 11/12/2026 em `data/copa2027.json`. O chaveamento do mata-mata ainda é provisório.
- **Quiz:** `data/quiz.json` reúne perguntas sobre sede, campeã, vice-campeã, terceiro lugar e vencedora da Chuteira de Ouro nas edições de 2011, 2015, 2019 e 2023, com links para páginas oficiais da FIFA. As respostas e fontes aparecem ao fim da campanha.

Nenhuma estatística é preenchida de memória: campo sem fonte fica `null`. Não edite `data/atletas.json` nem `data/selecoes.json` à mão.

#### Idade na ficha

`data/idades.json` guarda a idade em anos completos na abertura da edição, por ID de atleta, e links para as listas de convocadas (2011, 2015, 2019 e 2023). As datas de nascimento não são armazenadas. Se não houver registro para uma atleta, a ficha omite a idade. O dado não altera a força base; só ajusta levemente o cansaço durante a partida.

#### Substituições automáticas

Nas partidas do seu time, cada lado pode trocar uma jogadora no intervalo e após os minutos 60, 70 e 80. A reserva da mesma posição precisa melhorar o rendimento em pelo menos 2 pontos internos. Se o ganho for quase igual, o amarelo desempata. A goleira segue a mesma regra; expulsas e vagas vazias não são repostas. O estilo ofensivo aumenta o cansaço; sem idade registrada o fator é neutro. Adversárias de 2027 sem elenco usam reservas anônimas. O cansaço zera no jogo seguinte. A animação pode ser pulada e o lance mostra apenas minuto, quem sai e quem entra.

### Contato

Pedidos de retirada de nome ou correção de dados: marcus.silva@unb.br.

### Licença

Código sob a licença MIT (ver `LICENSE`). Os dados têm crédito às fontes e seguem as condições delas. A fonte em pixel segue a SIL Open Font License 1.1 (`assets/fontes/`).

## English

Elas em Campo is a free, non-commercial browser game that celebrates the history of women’s football as Brazil prepares to host the 2027 Women’s World Cup.

Build a team from players who appeared at the 2011, 2015, 2019, and 2023 Women’s World Cups, then try to win seven matches in a row: three group matches followed by four knockout matches. There are two modes:

- **2027 Cup:** your team enters the real 2027 tournament in place of a randomly selected inter-confederation play-off winner. This is a hypothetical scenario; no real team is actually removed.
- **Legends Tournament:** your team faces complete historical national teams.

Gameplay difficulty is fixed at Normal.

The game displays only factual player statistics and cites the source for each figure. It is not an official product and is not affiliated with FIFA, CBF, federations, or clubs. See [sobre.html](sobre.html) for more information.

### Running locally

This is a static website with no backend. JavaScript modules require a local server:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

### Languages

The interface and About page are available in Brazilian Portuguese, English, and Spanish. Use the language selector at the bottom of the start screen. Your choice is saved only on your device.

### Scripts

```bash
node scripts/validar-dados.js        # checks data schema, IDs, positions, and sources
node scripts/testar-fluxo.js         # runs complete campaigns with random choices
node scripts/testar-acrescimos.js    # checks events and added time in both halves
node scripts/testar-substituicoes.js # checks substitution windows, bench, and dismissals
node scripts/testar-animacao.js      # checks late events and full time after stoppage time
node scripts/testar-cartao.js        # checks that the share card displays complete text
node scripts/testar-idiomas.js       # checks translations and local language preference
node scripts/testar-quiz.js          # checks quiz questions, sources, bonus, and answers
node scripts/simular-campanhas.js    # simulates campaigns and reports title and perfect-campaign rates
node scripts/simular-quiz.js         # compares campaigns with all wrong and all correct answers
```

### Data

- **2019 and 2023:** [StatsBomb Open Data](https://github.com/statsbomb/open-data), generated with `scripts/importar-statsbomb.js`.
- **2011 and 2015:** [FBref](https://fbref.com), transcribed in `scripts/fontes/` and generated with `scripts/importar-fbref.js`; goals are cross-checked against [RSSSF](https://rsssf.org).
- **2027 Cup:** the real groups from the 11 December 2026 draw are in `data/copa2027.json`. The knockout bracket is still provisional.
- **Quiz:** `data/quiz.json` contains questions about the host, champion, runner-up, third-place team, and Golden Boot winner at the 2011, 2015, 2019, and 2023 editions, with links to official FIFA pages. Answers and sources appear at the end of the campaign.

No statistics are filled in from memory: unknown fields are `null`. Do not edit `data/atletas.json` or `data/selecoes.json` by hand.

#### Player profile ages

`data/idades.json` stores each player’s age in completed years on the opening day of the edition, by player ID, and links to the squad lists for 2011, 2015, 2019, and 2023. Full dates of birth are not stored. If no age is documented, the profile omits it. Age does not change a player’s base strength; it only has a slight effect on fatigue during a match.

#### Automatic substitutions

In matches played by your team, each side can make one substitution at half-time and after minutes 60, 70, and 80. A substitute in the same position must improve performance by at least two internal points. If the gain is nearly equal, a yellow card breaks the tie. Goalkeepers follow the same rule; dismissed players and empty slots are not replaced. An attacking style increases fatigue; when age is unknown, its effect is neutral. 2027 opponents without player squads use anonymous substitutes. Fatigue resets for the next match. The animation can be skipped, and each substitution shows only the minute, player leaving, and player entering.

### Contact

Requests to remove a name or correct data: marcus.silva@unb.br.

### License

The code is licensed under the MIT License (see `LICENSE`). The data credit their sources and follow their terms. The pixel font is licensed under the SIL Open Font License 1.1 (`assets/fontes/`).

## Español

Elas em Campo es un juego gratuito de navegador y sin fines comerciales que divulga la historia del fútbol femenino, en el contexto de la Copa Mundial Femenina de 2027 en Brasil.

Arma un equipo con jugadoras que participaron en las Copas Mundiales Femeninas de 2011, 2015, 2019 y 2023 e intenta ganar siete partidos consecutivos: tres en la fase de grupos y cuatro eliminatorios. Hay dos modos:

- **Copa 2027:** tu equipo reemplaza al ganador de uno de los tres cruces del repechaje intercontinental, elegido al azar. Es un escenario hipotético: ninguna selección real queda eliminada.
- **Torneo de leyendas:** tu equipo se enfrenta a selecciones históricas completas.

La dificultad de juego queda fija en Normal.

El juego muestra solo estadísticas reales de las jugadoras e indica la fuente de cada cifra. No es un producto oficial ni tiene vínculo con FIFA, CBF, federaciones o clubes. Consulta [sobre.html](sobre.html) para más información.

### Cómo jugar en tu computadora

Es un sitio estático, sin backend. Los módulos de JavaScript requieren un servidor local:

```bash
python3 -m http.server 8080
```

Luego abre `http://localhost:8080`.

### Idiomas

La interfaz y la página Sobre están disponibles en portugués de Brasil, inglés y español. Usa el selector de idioma al final de la pantalla inicial. La preferencia se guarda solo en tu dispositivo.

### Scripts

```bash
node scripts/validar-dados.js        # valida el esquema, los IDs, las posiciones y las fuentes de los datos
node scripts/testar-fluxo.js         # ejecuta campañas completas con elecciones aleatorias
node scripts/testar-acrescimos.js    # verifica eventos y tiempo añadido en ambos tiempos
node scripts/testar-substituicoes.js # verifica las ventanas, el banco y las expulsiones
node scripts/testar-animacao.js      # comprueba los eventos tardíos y el final tras el tiempo añadido
node scripts/testar-cartao.js        # comprueba que la tarjeta para compartir muestre el texto completo
node scripts/testar-idiomas.js       # verifica las traducciones y el idioma guardado localmente
node scripts/testar-quiz.js          # verifica las preguntas, fuentes, bonificación y respuestas
node scripts/simular-campanhas.js    # simula campañas e informa las tasas de títulos y campañas perfectas
node scripts/simular-quiz.js         # compara campañas con todos los errores y todos los aciertos
```

### Datos

- **2019 y 2023:** [StatsBomb Open Data](https://github.com/statsbomb/open-data), generado con `scripts/importar-statsbomb.js`.
- **2011 y 2015:** [FBref](https://fbref.com), transcrito en `scripts/fontes/` y generado con `scripts/importar-fbref.js`; los goles se verifican con [RSSSF](https://rsssf.org).
- **Copa 2027:** los grupos reales del sorteo del 11 de diciembre de 2026 están en `data/copa2027.json`. El cuadro eliminatorio todavía es provisional.
- **Cuestionario:** `data/quiz.json` reúne preguntas sobre la sede, la campeona, la subcampeona, el tercer puesto y la ganadora de la Bota de Oro en las ediciones de 2011, 2015, 2019 y 2023, con enlaces a páginas oficiales de la FIFA. Las respuestas y fuentes aparecen al final de la campaña.

No se inventan estadísticas: los campos sin datos quedan como `null`. No edites a mano `data/atletas.json` ni `data/selecoes.json`.

#### Edades en la ficha

`data/idades.json` guarda, por ID de jugadora, la edad en años cumplidos al inicio de cada edición y enlaces a las listas de convocadas de 2011, 2015, 2019 y 2023. No se almacenan fechas completas de nacimiento. Si no hay una edad documentada, la ficha no la muestra. La edad no cambia la fuerza base; solo influye ligeramente en el cansancio durante el partido.

#### Sustituciones automáticas

En los partidos de tu equipo, cada lado puede hacer un cambio en el descanso y después de los minutos 60, 70 y 80. La suplente de la misma posición debe mejorar el rendimiento por al menos dos puntos internos. Si la diferencia es mínima, una tarjeta amarilla desempata. La arquera sigue la misma regla; las expulsadas y las vacantes no se reemplazan. El estilo ofensivo aumenta el cansancio; si no hay edad registrada, el efecto es neutro. Las rivales de 2027 sin plantel usan suplentes anónimas. El cansancio vuelve a cero en el siguiente partido. Puedes saltar la animación; cada cambio muestra solo el minuto y quién sale y entra.

### Contacto

Solicitudes para retirar un nombre o corregir datos: marcus.silva@unb.br.

### Licencia

El código está bajo la licencia MIT (consulta `LICENSE`). Los datos citan sus fuentes y respetan sus condiciones. La tipografía pixelada está bajo la licencia SIL Open Font License 1.1 (`assets/fontes/`).
