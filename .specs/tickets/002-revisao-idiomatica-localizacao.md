# 002 — Revisar localização idiomática e seletor móvel

Status: in_progress
Prioridade: média
Responsável: GitHub Copilot CLI, Mac
Reservado em: 2026-12-17 16:49

## Objetivo

Melhorar a naturalidade das versões em inglês e espanhol e adequar a localização do seletor de idioma ao uso mobile-first.

## Escopo

- Revisar textos visíveis e a página Sobre em inglês internacional do futebol e espanhol latino-americano neutro.
- Uniformizar termos de futebol e corrigir frases literais ou ambíguas.
- Exibir o seletor somente no rodapé da tela inicial, sem seletor nas demais telas ou na página Sobre.
- Dar ao seletor uma área de toque confortável e layout empilhado em telas estreitas.
- Preservar PT-BR, dados, nomes próprios e mecânicas.

## Critérios de conclusão

- [x] Termos e textos EN/ES revisados, com testes focados de consistência terminológica.
- [x] Seletor aparece apenas no fim da tela inicial e fica acessível em celular.
- [x] A preferência continua persistindo e a página Sobre carrega no idioma salvo.
- [x] Validação de dados, testes de fluxo, substituições, idiomas e simulação passam.
- [ ] Diff revisado, commit local criado e árvore limpa.

## Trabalho realizado

- Revisados textos de interface e página Sobre; espanhol padronizado para uso latino-americano neutro, incluindo «repechaje», «penales», «suplentes» e «mediocampista».
- Movido o seletor para o fim da tela inicial; removido das outras telas e da página Sobre. Em telas estreitas, o controle ocupa a largura disponível e tem altura mínima de 3rem.
- Verificações executadas:
  - `node --check js/textos.js && node --check js/app.js && node --check js/animacoes.js && node --check js/sobre.js && node --check js/compartilhar.js && node --check scripts/testar-idiomas.js` — passou.
  - `npm run validar` — passou; 96 seleções/edições e 1.782 registros. Aviso: chaveamento de `copa2027` provisório, sem fonte oficial.
  - `npm run testar` — passou; 600 campanhas, além das verificações de elenco e disciplina.
  - `node scripts/testar-substituicoes.js` — passou.
  - `npm run testar-idiomas` — passou; 224 chaves, termos regionais, localização do seletor, layout móvel e preferência local.
  - `npm run simular` — passou; campanhas perfeitas no difícil: Copa 2027 0,4%, Lendas 0,5%.
  - `git diff --check` — passou.
- Revisão do diff concluída; falta criar o commit local e confirmar a árvore limpa.

## Questões pendentes

- Nenhuma.

## Próximo passo

Criar o commit local, conferir seus arquivos e finalizar o ticket.
