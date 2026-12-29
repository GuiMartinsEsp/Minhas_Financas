# Minhas Finanças

App pessoal de finanças (PWA). Abra pelo GitHub Pages e use "Adicionar à Tela de Início" no iPhone.

Os dados não ficam neste repositório: cada aparelho sincroniza com um repositório privado separado, usando uma chave de acesso guardada só no aparelho.

## Como o código está organizado

Não há etapa de build: o navegador carrega os módulos direto.

| Pasta | O que tem |
|---|---|
| `js/domain/` | As contas: meses, cartão e faturas, saldo e orçamento, metas, Uber, leitura do "lançar por texto". Não mexe na tela. |
| `js/state/` | Os dados no aparelho (`store.js`), a sincronização com o GitHub e o que está aberto na tela. |
| `js/screens/` | Uma tela ou janela por arquivo. |
| `js/ui/` | Peças reaproveitadas: rosca, barras, janela, ícones, avisos. |
| `js/import/` | Leitura das planilhas `.xlsx`. |
| `css/` | `base` (cores e letras), `layout`, `components`, `sheet`. |

## Para mudar o app

1. Edite os arquivos. Para testar: `python3 -m http.server` e abra `http://localhost:8000`.
2. Rode `npm run versao`. Isso atualiza o `sw.js`; sem isso os aparelhos continuam na versão antiga.
3. Rode `npm test`.
4. O que entra na `main` vai para o ar em alguns minutos, e o app se atualiza sozinho ao abrir.
