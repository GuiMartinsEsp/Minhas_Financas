// Datas e meses. Um mês é sempre a chave "AAAA-MM"; um dia é "AAAA-MM-DD" (hora local).
export const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const MESES_LONGO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const two = n => String(n).padStart(2, "0");
export const isoDay = d => d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
export const parseDay = ds => { const [y, m, d] = ds.split("-").map(Number); return new Date(y, m - 1, d, 12); };
export const today = () => isoDay(new Date());
export const thisMonth = () => today().slice(0, 7);

export const mkLabel = mk => { if (!mk) return "—"; const [y, m] = mk.split("-"); return MESES[+m - 1] + "/" + y; };
export const mkLong = mk => { const [y, m] = mk.split("-"); return MESES_LONGO[+m - 1] + " de " + y; };
export const mkName = mk => MESES_LONGO[+mk.slice(5) - 1];
export const mkShort = mk => MESES[+mk.slice(5) - 1];
// Só mostra o ano quando ele não é o atual
export const mkNear = mk => mk.slice(0, 4) === today().slice(0, 4) ? mkName(mk) : mkLong(mk);

export const addMonths = (mk, n) => { let [y, m] = mk.split("-").map(Number); m += n; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return y + "-" + two(m); };
export const monthDiff = (a, b) => { const [ay, am] = a.split("-").map(Number), [by, bm] = b.split("-").map(Number); return (by - ay) * 12 + (bm - am); };
export const monthRange = (a, b) => { const out = []; for (let m = a; m <= b; m = addMonths(m, 1)) out.push(m); return out; };

export const fmtDate = d => { const [, m, dd] = d.split("-"); return dd + "/" + m; };
export const weekday = ds => DIAS[parseDay(ds).getDay()];
export const dayLabel = d => { const s = d === today() ? "Hoje" : `${weekday(d)}, ${fmtDate(d)}`; return s.charAt(0).toUpperCase() + s.slice(1); };
export const daysLeft = mk => mk === thisMonth() ? new Date(+mk.slice(0, 4), +mk.slice(5), 0).getDate() - new Date().getDate() + 1 : 0;
