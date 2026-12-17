# 001 — Adicionar versões em inglês e espanhol

Status: in_progress
Prioridade: média
Responsável: GitHub Copilot CLI, Mac
Reservado em: 2026-12-17 16:20

## Objetivo

Permitir que o jogo e as páginas Sobre sejam usados em português do Brasil, inglês e espanhol.

## Contexto

`js/textos.js` traduz apenas parte da interface; telas, mensagens e `sobre.html` ainda têm conteúdo fixo em português. O usuário aprovou seletor de idioma, tradução integral da interface e das páginas Sobre, persistência local da preferência e atualização do atributo `lang`.

## Arquivos relevantes

- `js/textos.js`
- `js/app.js`
- `js/estado.js`
- `js/animacoes.js`
- `js/sobre.js`
- `index.html`
- `sobre.html`
- `css/estilo.css`
- `scripts/testar-idiomas.js`
- `package.json`

## Escopo

- Incluir português brasileiro, inglês e espanhol, com português como idioma inicial.
- Exibir seletor acessível nas páginas do jogo e Sobre.
- Traduzir mensagens, controles, fichas, tabelas, resumos e textos educativos/legais.
- Traduzir nomes de seleções e fases sem alterar os dados originais.
- Salvar a preferência somente no armazenamento local do navegador e definir `document.documentElement.lang`.
- Preservar mecânicas, nomes próprios, estatísticas e fontes.

## Fora do escopo

- Traduzir ou alterar dados estatísticos, nomes de atletas e fontes.
- Adicionar idiomas além dos três aprovados.

## Dependências

- Nenhuma.

## Critérios de conclusão

- [x] O seletor oferece PT-BR, EN e ES em todas as telas principais e nas páginas Sobre.
- [x] O idioma escolhido permanece após recarregar e navegar entre jogo e Sobre.
- [x] O conteúdo visível e os metadados de idioma acompanham a escolha.
- [x] Testes focados cobrem as três traduções, fallback e persistência.
- [x] Validação de dados, testes de fluxo, testes de idioma e simulação passam.
- [ ] Diff revisado, commit local criado e árvore limpa.

## Achados

- O levantamento inicial encontrou textos de interface em `js/app.js`, fases em `js/campanha.js`, posições em `js/escalacao.js` e textos fixos em ambas as páginas HTML.
- Os registros atuais não têm curiosidades por atleta; traduções não exigem alterar os dados esportivos.

## Trabalho realizado

- Implementado dicionário completo PT-BR/EN/ES para a interface, fichas, campanhas, animações, compartilhamento e página Sobre; seletor acessível persiste no armazenamento local e atualiza `lang`, título e descrição.
- Adicionados testes para chaves estáticas e dinâmicas, nomes de seleções e prêmios, preferência local, metadados e renderização da página Sobre.
- Verificações executadas nesta etapa:
  - `node --check js/textos.js && node --check js/app.js && node --check js/animacoes.js && node --check js/sobre.js && node --check js/compartilhar.js && node --check scripts/testar-idiomas.js` — passou.
  - `npm run validar` — passou; 96 seleções/edições e 1.782 registros de atletas. Aviso existente: chaveamento de `copa2027` provisório, sem fonte oficial.
  - `npm run testar` — passou; 600 campanhas e verificações de goleiras, disciplina, janela, banco, idade, expulsão e simetria.
  - `node scripts/testar-substituicoes.js` — passou.
  - `npm run testar-idiomas` — passou; 224 chaves estáticas, três idiomas, seleções, prêmios e preferência local.
  - `npm run simular` — passou; campanhas perfeitas no difícil: Copa 2027 0,4% e Lendas 0,5%.
  - `git diff --check` — passou.
- Revisão do diff concluída; falta criar o commit local e confirmar a árvore limpa.

## Questões pendentes

- Nenhuma.

## Próximo passo

Criar o commit local, conferir seus arquivos e finalizar o ticket.
