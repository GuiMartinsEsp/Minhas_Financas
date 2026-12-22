// De onde veio → categoria do app. Um mapa para cada planilha que o importador conhece.
const nrm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const has = (s, ...ws) => ws.some(w => s.includes(w));

export function mapBudget(r) {
  const c = nrm(r.c), sb = nrm(r.sb), note = r.n || "";
  let o;
  if (r.t === "i") {
    if (c === "bolsa") o = ["r_fixas", "Bolsa"];
    else if (c === "mae") o = ["r_fixas", "Família"];
    else if (c === "uber") o = ["r_uber", "Corridas"];
    else if (has(c, "blablacar", "carona")) o = ["r_blabla", "Caronas"];
    else if (has(c, "emprestimo")) o = ["r_reemb", "Empréstimo"];
    else if (c === "extra" && sb === "bonus") o = ["r_outras", "Bônus"];
    else if (c === "extra" && has(sb, "invest")) o = ["r_outras", "Resgate de investimento"];
    else o = ["r_outras", r.sb || "Outros"];
  } else {
    if (c === "cartao") o = ["cartoes", "Fatura do cartão"];
    else if (has(c, "comida")) o = ["comer", r.sb || ""];
    else if (c === "extras") o = ["extras", sb === "emprestimo" ? "Empréstimo a outros" : sb === "moveis" ? "Móveis" : sb === "presentes" ? "Presentes" : (r.sb || "")];
    else if (has(c, "invest")) o = ["invest", "Aporte"];
    else if (c === "lazer") o = ["lazer", sb === "cinema" ? "Cinema/shows" : (r.sb || "")];
    else if (c === "mercado") o = ["mercado", r.sb || ""];
    else if (c === "moradia") o = sb === "aluguel" ? ["moradia", "Aluguel"] : sb === "condominio" ? ["moradia", "Condomínio"] : sb === "internet" ? ["contas", "Internet (Net)"] : sb === "agua" ? ["contas", "Água"] : ["moradia", r.sb || ""];
    else if (c === "planos") o = ["contas", sb === "spotify" ? "Spotify" : has(sb, "meli") ? "Meli+" : "Outras assinaturas"];
    else if (c === "saude") o = sb === "terapia" ? ["contas", "Terapia"] : ["saude", sb === "remedios" ? "Remédios" : (r.sb || "")];
    else if (c === "transporte") o = ["carro", sb === "gasolina" ? "Combustível" : sb === "pedagio" ? "Pedágio" : (r.sb || "")];
    else o = ["outros", r.c];
  }
  const cash = nrm(note) === "dinheiro";
  return { cat: o[0], sub: o[1], desc: cash ? "" : note, method: cash ? "Dinheiro" : "" };
}
export function mapOrc(r) {
  const c = nrm(r.c);
  let desc = r.ds || "", method = "";
  if (/^c\s*-\s*/i.test(desc)) { method = "Crédito"; desc = desc.replace(/^c\s*-\s*/i, ""); }
  const d = nrm(desc); let o;
  if (r.t === "i") {
    if (has(c, "divida")) o = ["r_reemb", "Dívidas"];
    else if (c === "uber") o = ["r_uber", "Corridas"];
    else if (has(c, "blablacar", "carona")) o = ["r_blabla", "Caronas"];
    else if (c === "reserva") o = ["r_outras", "Resgate de investimento"];
    else if (c === "bet") o = ["r_outras", "Apostas"];
    else o = ["r_outras", "Outros"];
  } else {
    if (c === "lazer") o = ["lazer", ""];
    else if (has(c, "alimenta")) o = ["comer", has(d, "ifood", "aiqfome") ? "Delivery" : has(d, "almoco") ? "Almoço" : has(d, "lanche", "salgad") ? "Lanche" : has(d, "cafe") ? "Café" : ""];
    else if (c === "mercado") o = ["mercado", ""];
    else if (c === "reserva") o = ["invest", "Reserva"];
    else if (has(c, "combust")) o = ["carro", "Combustível"];
    else if (has(c, "spotify", "icloud")) o = ["contas", has(d, "spotify") ? "Spotify" : has(d, "meli") ? "Meli+" : "Outras assinaturas"];
    else if (c === "bet") o = ["lazer", "Apostas"];
    else if (c === "saude") o = ["saude", has(d, "remed", "drogaria", "farmac") ? "Remédios" : ""];
    else if (has(c, "presente")) o = ["extras", "Presentes"];
    else if (c === "terapia") o = ["contas", "Terapia"];
    else if (c === "moradia") o = ["moradia", ""];
    else if (has(c, "seguro")) o = ["contas", "Seguro do carro"];
    else if (c === "vivo") o = ["contas", "Celular (Vivo)"];
    else if (has(d, "limpeza carro", "lavagem")) o = ["carro", "Lavagem"];
    else o = ["outros", ""];
  }
  return { cat: o[0], sub: o[1], desc, method };
}
