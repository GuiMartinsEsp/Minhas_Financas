// Orçamento inicial genérico. Este repositório é público: nada de nomes ou valores pessoais aqui.
export function seed() {
  const c = (id, name, type, group, extra, subs, hours = false) => ({ id, name, type, group, extra, subs, hours });
  const categories = [
    c("moradia", "Moradia", "despesa", "Fixos", 0, ["Aluguel", "Condomínio", "Manutenção"]),
    c("contas", "Contas e assinaturas", "despesa", "Contas", 0, ["Água", "Luz", "Internet", "Celular", "Assinaturas"]),
    c("mercado", "Mercado", "despesa", "Variáveis", 0, ["Supermercado", "Feira", "Padaria"]),
    c("carro", "Combustível e carro", "despesa", "Variáveis", 0, ["Combustível", "Manutenção", "Estacionamento", "Pedágio"]),
    c("comer", "Comer fora", "despesa", "Variáveis", 0, ["Restaurante", "Delivery", "Lanche", "Café"]),
    c("lazer", "Lazer", "despesa", "Variáveis", 0, ["Passeios", "Festa", "Viagem", "Jogos"]),
    c("cartoes", "Cartões e parcelas", "despesa", "Parcelas", 0, ["Fatura do cartão", "Parcelas"]),
    c("extras", "Extras", "despesa", "Variáveis", 0, ["Presentes", "Diversos"]),
    c("saude", "Saúde", "despesa", "Variáveis", 0, ["Remédios", "Consultas"]),
    c("outros", "Outros gastos", "despesa", "Variáveis", 0, ["Taxas", "Imprevistos"]),
    c("invest", "Investimentos (aportes)", "despesa", "Investimentos", 0, ["Aporte"]),
    c("fatura", "Pagamento de fatura", "despesa", "Transferências", 0, []),
    c("r_fixas", "Receitas fixas", "receita", "Receitas", 0, ["Salário"]),
    c("r_uber", "Uber", "receita", "Receitas", 0, ["Corridas", "Gorjetas"], true),
    c("r_blabla", "Caronas", "receita", "Receitas", 0, ["Caronas"]),
    c("r_reemb", "Reembolsos e empréstimos", "receita", "Receitas", 0, ["Empréstimo"]),
    c("r_outras", "Outras receitas", "receita", "Receitas", 0, ["Outros"])
  ];
  return { version: 1, savedAt: 0, config: { cdi: 13.65, uberRate: 20, hideIntro: true }, categories, recurring: [], transactions: [], goals: [], reserve: [] };
}
