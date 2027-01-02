# Minhas Finanças

PWA em pt-BR, módulos ES nativos, sem build e sem dependências. A estrutura das pastas está no README.md.

- Este repositório é PÚBLICO. Nunca coloque nomes, valores ou lançamentos reais no código, nos testes, nos commits ou nos PRs.
- A `main` é o que está no ar (GitHub Pages).
- Depois de mudar qualquer arquivo do app rode `node tools/versao.mjs` e `npm test`. O `sw.js` confere o sha256 de cada arquivo: se ficar desatualizado, a versão nova não instala.
- O formato dos dados (`minhas-financas-v1` no localStorage e `dados.json` no repositório privado) é compartilhado com aparelhos já em uso: só acrescente campos, nunca renomeie ou remova.
- As contas ficam em `js/domain/`, sem tocar na tela. As telas chamam `commit()` depois de mudar `S`; antes de algo que dê para desfazer, `snapshot()`.
- Regras que já foram decididas: compra no cartão conta no mês da fatura; fatura paga antes conta no mês em que foi paga; aporte em cofrinho sai do saldo mas não é gasto; "Saldo em conta" do Cartão é o mesmo `saldoMes()` do Painel; ele já desconta as faturas do mês, então o "faltam" compara com `cashNow()`; de jan/2027 em diante a sobra (ou a falta) do mês passa para o seguinte, e um "Mês passado" lançado à mão vale no lugar dela.
- Visual: creme, verde e terracota, títulos com serifa, rosca em Consumo e Orçamento. À vista só o essencial; o resto fica em "Ver mais". Linguagem simples. Cor de categoria acompanha a categoria (`ui/category-colors.js`), não a posição. Campos com letra de 16px ou mais, senão o iPhone dá zoom.
