# 003 — Simular acréscimos por evento

Status: blocked
Prioridade: média
Projeto: elas-em-campo

## Objetivo

Simular os acréscimos por tempo perdido em gols, pênaltis, cartões e substituições.

## Contexto

O usuário aprovou a abordagem completa: acrescentar 30 segundos por evento registrado, separar o cálculo por tempo e permitir lances durante os acréscimos. Cada evento registrado conta uma vez; um gol de pênalti é um único evento para este cálculo.

## Arquivos relevantes

- `config/motor.json`
- `js/motor.js`
- `js/campanha.js`
- `js/animacoes.js`
- `scripts/testar-fluxo.js`
- `scripts/testar-animacao.js`
- `scripts/simular-campanhas.js`

## Escopo

- Manter a duração regulamentar de 45 minutos por tempo.
- Acrescentar 30 segundos por evento relevante, acumulados no tempo em que ocorreram.
- Simular eventos também durante os acréscimos; novos eventos ampliam o tempo daquele período.
- Exibir minutos de acréscimo (por exemplo, 45+ e 90+) na animação e nos registros.
- Cobrir acréscimos e eventos tardios com testes; atualizar a simulação de campanhas.

## Fora do escopo

- Alterar a dificuldade Normal fixa.
- Alterar a duração regulamentar ou as regras de prorrogação e pênaltis.

## Dependências

- Nenhuma.

## Critérios de conclusão

- [ ] Gols, pênaltis, cartões amarelos e vermelhos e substituições acrescentam 30 segundos cada ao tempo correspondente.
- [ ] Eventos durante os acréscimos podem alterar o resultado e acrescentam novo tempo, sem risco de laço infinito.
- [ ] A animação e os registros mostram corretamente os acréscimos do primeiro e do segundo tempo.
- [ ] Testes focados e fluxo de campanha passam; simulação reporta duração adicional por partida.
- [ ] Diff revisado e commit local criado.

## Achados

- `simularPartida` percorre minutos inteiros de 1 a 90; não separa os tempos nem gera eventos após o minuto 90. A animação também encerra aos 90.
- Simulação em memória, dificuldade Normal, 2.000 campanhas por modo: 9.856 partidas Copa 2027 e 9.873 Lendas. Um minuto por evento registrado resultou em médias de 12,89 e 10,48 minutos por partida; 30 segundos por evento estima 6,45 e 5,24 minutos, antes de contar eventos nos acréscimos. Os eventos de substituição foram 7,84 e 5,27 por partida.
- A Lei 7 do IFAB 2026–27 determina acréscimos pelo tempo efetivamente perdido e permite estendê-los; não fixa uma duração por evento. Fonte consultada: https://cloud-dev.thefa.com/football-rules-governance/lawsandrules/laws/football-11-11/law-7---the-duration-of-the-match
- O escopo altera motor, campanha, animação, configuração, simulação e testes (mais de três arquivos). O consultor Opus exigido pelas instruções globais não está disponível nesta sessão; a implementação aguarda revisão em modelo mais forte.

## Trabalho realizado

- 2026-12-17 (GitHub Copilot CLI, Mac): simulação exploratória em memória com `caffeinate -i`, 2.000 campanhas por modo; conferidos tipos e frequências de eventos e estimados os acréscimos. A proteção contra suspensão foi encerrada após a simulação.
- 2026-12-17 (GitHub Copilot CLI, Mac): registrada em `.specs/DECISIONS.md` a escolha do usuário por 30 segundos por evento e simulação completa dos acréscimos.

## Questões pendentes

- [INFORMAR: disponibilidade de consultor Opus ou modelo mais forte para revisar o desenho antes da implementação.]

## Próximo passo

Revisar o desenho do motor com um modelo mais forte e então implementar os critérios aprovados.
