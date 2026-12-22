// Dados inventados para os testes. Este repositório é público: nunca coloque dados reais aqui.
const cat = (id, name, type, group, extra = 0, subs = []) => ({ id, name, type, group, extra, subs, hours: false });

export const sampleData = () => ({
  config: { cdi: 12, uberRate: 20 },
  categories: [
    cat("moradia", "Moradia", "despesa", "Fixos"), cat("mercado", "Mercado", "despesa", "Variáveis", 300), cat("carro", "Carro", "despesa", "Variáveis", 200, ["Combustível"]),
    cat("pessoal", "Cuidados pessoais", "despesa", "Variáveis", 0, ["Roupas"]), cat("cartoes", "Cartões e parcelas", "despesa", "Parcelas"),
    cat("invest", "Investimentos", "despesa", "Investimentos"), cat("fatura", "Pagamento de fatura", "despesa", "Transferências"),
    cat("r_fixas", "Receitas fixas", "receita", "Receitas"), cat("r_uber", "Uber", "receita", "Receitas"), cat("r_outras", "Outras receitas", "receita", "Receitas")
  ],
  recurring: [
    { id: "aluguel", name: "Aluguel", type: "despesa", cat: "moradia", value: 800, start: "2026-01", end: null },
    { id: "salario", name: "Salário", type: "receita", cat: "r_fixas", value: 2000, start: "2026-01", end: "2026-12" }
  ],
  transactions: [
    { id: "t1", date: "2026-03-01", value: 2000, cat: "r_fixas", sub: "", desc: "Salário", method: "", type: "receita", hours: 0, recId: "salario" },
    { id: "t2", date: "2026-03-02", value: 800, cat: "moradia", sub: "", desc: "Aluguel", method: "Pix", type: "despesa", hours: 0 },
    { id: "t3", date: "2026-03-05", value: 100.5, cat: "mercado", sub: "", desc: "Mercado", method: "Pix", type: "despesa", hours: 0 },
    { id: "t4", date: "2026-03-10", value: 150, cat: "invest", sub: "", desc: "Aporte", method: "Pix", type: "despesa", hours: 0 }
  ],
  goals: [{ id: "g1", name: "Viagem", target: 1000, monthly: 100, start: "2026-02", contributions: [{ id: "c1", date: "2026-02-10", value: 100 }] }],
  reserve: [{ id: "r1", name: "Cofrinho", balance: 1000, pct: 100 }],
  cards: [{ id: "nubank", name: "Nubank", closeDay: 27, dueDay: 3, limit: 1000 }, { id: "mpago", name: "Mercado Pago", closeDay: 2, dueDay: 7, limit: 1000 }],
  cardPurchases: [{ id: "p1", card: "nubank", date: "2026-02-20", desc: "Tênis", value: 60, n: 1, of: 3, bill: "2026-03", cat: "pessoal", sub: "Roupas" }],
  cardPayments: [], uber: [], imports: []
});

// O Node não tem localStorage: um falso, em memória, basta para os testes
const memory = new Map();
globalThis.localStorage = { getItem: k => memory.get(k) ?? null, setItem: (k, v) => { memory.set(k, String(v)); }, removeItem: k => { memory.delete(k); } };
