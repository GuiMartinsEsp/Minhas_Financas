// "Lançar por texto": transforma "19/12 mercado 63,85 no crédito" em lançamento. Tudo local, sem IA.
import { S } from "../state/store.js";
import { cat, notCounted } from "./categories.js";
import { cards } from "./credit-card.js";
import { isoDay, today } from "./months.js";
import { parseNum, round2 } from "./money.js";

export const QK_NORM = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// palavra-chave → [categoria, subcategoria] (só vale se a categoria existir no app)
const QK_WORDS = [
  [/\b(mercado|supermercado|atacad\w*|assai|carrefour|compras do mes)\b/, "mercado", "Supermercado"],
  [/\b(feira|hortifruti|sacolao)\b/, "mercado", "Hortifruti/feira"],
  [/\b(acougue|carne)\b/, "mercado", "Açougue"],
  [/\b(padaria|pao)\b/, "mercado", "Padaria"],
  [/\b(sorvet\w*|doce\w*|chocolate|acai|bolo|brigadeiro)\b/, "comer", "Doce"],
  [/\b(ifood|delivery|rappi|pedi comida)\b/, "comer", "Delivery"],
  [/\b(restaurante|rodizio)\b/, "comer", "Restaurante"],
  [/\b(almoco|marmita|ru)\b/, "comer", "Almoço"],
  [/\b(janta|jantar|pizza\w*|hamburguer\w*|burguer)\b/, "comer", "Jantar"],
  [/\b(lanche\w*|salgado|coxinha|pastel|mc ?donalds|bk|subway)\b/, "comer", "Lanche"],
  [/\b(cafe da manha)\b/, "comer", "Café da manhã"],
  [/\b(cafe|cafeteria)\b/, "comer", "Café"],
  [/\b(bar|cerveja|chopp|breja|bebida\w*)\b/, "comer", "Bar"],
  [/\b(gasolina|combustivel|posto|etanol|alcool|abasteci\w*)\b/, "carro", "Combustível"],
  [/\b(estacionamento|zona azul)\b/, "carro", "Estacionamento"],
  [/\b(pedagio)\b/, "carro", "Pedágio"],
  [/\b(lava ?jato|lavagem)\b/, "carro", "Lavagem"],
  [/\b(mecanico|oficina|pneu|revisao|oleo)\b/, "carro", "Manutenção"],
  [/\b(ipva|licenciamento)\b/, "carro", "IPVA/licenciamento"],
  [/\b(roupa\w*|camis\w*|calca|bermuda|tenis|sapato|bone|vestido|blusa|jaqueta|meia\w*|cueca\w*)\b/, "pessoal", "Roupas"],
  [/\b(cabelo|barba|barbeiro|cabeleireir\w*)\b/, "pessoal", "Cabelo/barba"],
  [/\b(perfume|shampoo|desodorante|sabonete|cosmetic\w*|higiene)\b/, "pessoal", "Higiene/cosméticos"],
  [/\b(remedio\w*|farmacia|drogaria)\b/, "saude", "Remédios"],
  [/\b(consulta|medic\w*|dentista)\b/, "saude", "Consultas"],
  [/\b(exame\w*)\b/, "saude", "Exames"],
  [/\b(academia|gym)\b/, "saude", "Academia"],
  [/\b(spotify)\b/, "contas", "Spotify"],
  [/\b(assinatura\w*|netflix|prime|disney|hbo|max|youtube|icloud|chatgpt)\b/, "contas", "Outras assinaturas"],
  [/\b(internet|wifi)\b/, "contas", "Internet (Net)"],
  [/\b(celular|vivo|claro|tim)\b/, "contas", "Celular (Vivo)"],
  [/\b(agua|sabesp)\b/, "contas", "Água"],
  [/\b(luz|energia)\b/, "moradia", "Contas da casa"],
  [/\b(aluguel)\b/, "moradia", "Aluguel"],
  [/\b(condominio)\b/, "moradia", "Condomínio"],
  [/\b(presente\w*|presentei)\b/, "compras", "Presentes"],
  [/\b(eletronic\w*|fone|carregador|cabo usb|mouse|teclado)\b/, "compras", "Eletrônicos"],
  [/\b(movel|moveis|sofa|cadeira|mesa)\b/, "extras", "Móveis"],
  [/\b(cinema|show|ingresso\w*)\b/, "lazer", "Cinema/shows"],
  [/\b(festa|balada|role)\b/, "lazer", "Festa"],
  [/\b(viagem|passagem|hotel|airbnb)\b/, "lazer", "Viagem"],
  [/\b(jogo\w*|steam|playstation|xbox|psn)\b/, "lazer", "Jogos"],
  [/\b(curso\w*|faculdade|mensalidade)\b/, "educacao", "Cursos"],
  [/\b(livro\w*)\b/, "educacao", "Livros"],
  [/\b(cofrinho|caixinha|aporte|investi)\b/, "invest", "Aporte"]
];
const QK_IN_WORDS = [
  [/\b(uber|corrida\w*|99)\b/, "r_uber", "Corridas"],
  [/\b(gorjeta\w*)\b/, "r_uber", "Gorjetas"],
  [/\b(carona\w*|blabla\w*)\b/, "r_blabla", "Caronas"],
  [/\b(bolsa)\b/, "r_fixas", "Bolsa"],
  [/\b(reembols\w*|estorno|emprestimo|me pagou|devolveu|pagaram)\b/, "r_reemb", "Empréstimo"],
  [/\b(rendimento\w*|rendeu)\b/, "r_outras", "Rendimentos"],
  [/\b(vendi|venda)\b/, "r_outras", "Vendas"],
  [/\b(salario|pagamento)\b/, "r_fixas", ""]
];
const QK_STOP = new Set("no na nos nas de do da dos das em com uma um uns umas compra compras comprei gastei paguei pago foi fiz passei outra outro mais e o a os as pra para por pelo pela via cartao credito debito pix dinheiro boleto vista r reais real hoje ontem anteontem dia recebi ganhei entrou entrada receita despesa gasto valor parcelado parcelada vezes x".split(" "));

function qkDate(t, base) {
  const b = new Date(base + "T12:00:00");
  let m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (m) {
    let y = m[3] ? +m[3] : b.getFullYear(); if (y < 100) y += 2000;
    const d = new Date(y, +m[2] - 1, +m[1], 12);
    if (!m[3] && d - b > 40 * 864e5) d.setFullYear(y - 1); // "30/12" escrito em janeiro
    return [isoDay(d), t.replace(m[0], " ")];
  }
  const rel = [["anteontem", 2], ["ontem", 1], ["hoje", 0]].find(([w]) => QK_NORM(t).includes(w));
  if (rel) { b.setDate(b.getDate() - rel[1]); return [isoDay(b), t]; }
  m = t.match(/\bdia (\d{1,2})\b/i);
  if (m) { const d = new Date(b.getFullYear(), b.getMonth(), +m[1], 12); if (d - b > 2 * 864e5) d.setMonth(d.getMonth() - 1); return [isoDay(d), t.replace(m[0], " ")]; }
  return [base, t];
}
function qkHistory(words, type) {
  // a mesma descrição usada antes decide a categoria
  const all = [...S.transactions.filter(t => t.type === type), ...(type === "despesa" ? S.cardPurchases : [])].filter(t => t.desc && t.cat);
  for (let i = all.length - 1; i >= 0; i--) { const d = QK_NORM(all[i].desc); if (words.length && words.every(w => d.includes(w))) return all[i]; }
  return null;
}
// Mesma descrição usada antes > palavra-chave > nome de subcategoria > "extras" (e aí avisa que é palpite)
export function classify(desc, type) {
  const nd = QK_NORM(desc), ok = (cid, sub, guess = false) => ({ cat: cid, sub: sub && cat(cid) && cat(cid).subs.includes(sub) ? sub : "", guess });
  const hist = nd ? qkHistory(nd.split(" ").filter(w => w.length > 2), type) : null;
  if (hist) return ok(hist.cat, hist.sub);
  const hit = (type === "receita" ? QK_IN_WORDS : QK_WORDS).find(([re, c]) => re.test(" " + nd + " ") && cat(c));
  if (hit) return ok(hit[1], hit[2]);
  for (const c of S.categories.filter(c => c.type === type)) {
    const s = c.subs.find(s => QK_NORM(s).length > 2 && nd.includes(QK_NORM(s)));
    if (s) return ok(c.id, s);
    if (nd && nd.includes(QK_NORM(c.name))) return ok(c.id, "");
  }
  const byType = S.categories.find(c => c.type === type && !notCounted(c));
  const other = cat(type === "receita" ? "r_outras" : "extras") || byType;
  return ok(other ? other.id : "", type === "receita" ? "Outros" : "Diversos", true);
}
const cardKey = c => QK_NORM(c.name).replace(/\(.*\)/, "").trim();
export const cardIn = t => cards().find(c => { const nm = cardKey(c); return nm && (" " + t + " ").includes(" " + nm + " "); });
export const mainCard = () => cards().find(c => c.id === "nubank") || cards()[0] || null;
// "own" é só o texto da linha; "all" inclui o contexto da linha de cima ("Compras no cartão nubank:")
function findCard(own, all, type, n) {
  if (type === "receita") return null;
  const ownPay = /\b(pix|debito|dinheiro|boleto)\b/.test(own);
  const named = cardIn(own) || (ownPay ? null : cardIn(all));
  if (named) return named;
  if (!ownPay && /\b(credito|cartao)\b/.test(all)) return mainCard();
  return n > 1 ? mainCard() : null;
}
function findMethod(own, all) {
  const words = [["pix", "Pix"], ["debito", "Débito"], ["dinheiro", "Dinheiro"], ["boleto", "Boleto"]];
  const inText = t => words.find(([w]) => new RegExp("\\b" + w + "\\b").test(t));
  const hit = inText(own) || inText(all);
  return hit ? hit[1] : "Pix";
}
function qkParseLine(raw, base, ctx = "") {
  let line = raw.replace(/^\s*(\d{1,2}[.)]|[-•*])\s+/, "").trim();
  if (!line) return null;
  const refund = /\b(pedi|aguardando|esperando)\b.*\b(reembols\w*|estorno)\b/.test(QK_NORM(line));
  line = line.replace(/\([^)]*\)/g, " ");
  const own = QK_NORM(line); line += ctx ? " " + ctx : "";
  let date; [date, line] = qkDate(line, base);
  line = line.replace(/^\s*[:\-–]\s*/, "");
  let n = 1, perInst = false, m;
  if ((m = line.match(/\b(\d{1,2})\s*x\s*de\s*(?:r\$\s*)?(\d[\d.]*(?:,\d{1,2})?)/i))) { n = +m[1]; perInst = true; line = line.replace(m[0], " " + m[2] + " "); }
  else if ((m = line.match(/\b(?:em\s*)?(\d{1,2})\s*(?:x|vezes|parcelas)\b/i))) { n = +m[1]; line = line.replace(m[0], " "); }
  m = line.match(/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)/i);
  if (!m) return { raw, error: "não achei o valor" };
  let value = parseNum(m[1]); line = line.replace(m[0], " ");
  if (!(value > 0)) return { raw, error: "valor inválido" };
  if (perInst) value = round2(value * n);
  const nl = QK_NORM(line);
  const type = /\b(recebi|ganhei|entrou|entrada|receita|caiu)\b/.test(nl) || /^\s*\+/.test(raw) ? "receita" : "despesa";
  const card = findCard(own, nl, type, n), method = findMethod(own, nl);
  // descrição = o que sobrou
  for (const c of cards()) { const nm = cardKey(c); if (nm) line = QK_NORM(line) === line ? line.split(nm).join(" ") : line.replace(new RegExp("\\b" + nm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+") + "\\b", "gi"), " "); }
  const words = line.split(/[^\p{L}\p{N}&]+/u).filter(w => w && !QK_STOP.has(QK_NORM(w)) && !/^\d+$/.test(w));
  let desc = words.join(" ").replace(/\s+/g, " ").trim();
  const found = classify(desc, type), catId = found.cat, sub = found.sub;
  if (!desc) desc = sub || (cat(catId) || {}).name || (type === "receita" ? "Entrada" : "Gasto");
  desc = desc.charAt(0).toUpperCase() + desc.slice(1);
  if (refund) desc = desc.replace(/\s*\b(pedi|aguardando|esperando|reembolso|estorno)\b/gi, "").trim() + " (reembolso pedido)";
  return { raw, date, value, n, type, card: card ? card.id : "", method, desc, cat: catId, sub, guess: found.guess };
}
export function parseEntries(text) {
  const base = today();
  // uma linha sem valor que fala do cartão/forma de pagamento vale para as linhas de baixo
  let ctx = ""; const out = [];
  for (const l of text.split(/\n|;/).map(l => l.trim())) {
    if (!l) { ctx = ""; continue; }
    if (!/\d/.test(l.replace(/^\s*\d{1,2}[.)]\s+/, "")) && /\b(credito|cartao|debito|pix|dinheiro|nubank|mercado pago)\b/.test(QK_NORM(l))) { ctx = l.replace(/:\s*$/, ""); continue; }
    const r = qkParseLine(l, base, ctx); if (r) out.push(r);
  }
  return out;
}
