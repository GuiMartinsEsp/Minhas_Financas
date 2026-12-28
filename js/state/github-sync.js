// Sincronização: os dados ficam em dados.json, num repositório PRIVADO do GitHub.
// A chave de acesso fica só no localStorage do aparelho. Entre duas versões, vale a de savedAt mais novo.
import { S, adopt, commit, onChange, snapshot } from "./store.js";
import { addPayment, addPayments, isSeen, markSeen } from "../domain/apple-pay.js";

const CFG_KEY = "minhas-financas-sync", BASE_KEY = "minhas-financas-sync-base", SKIP_KEY = "minhas-financas-sync-skip";
const PUSH_DELAY = 3000, RETRY_DELAY = 20000;
const sync = { cfg: null, sha: null, timer: null, busy: false, dirty: false, state: { kind: "local", text: "" } };
// state: off (ainda não leu) | ok | denied (a chave não tem a permissão Issues) | error
const inbox = { state: "off", open: [], waiting: [], answered: new Set() };
let onStatus = () => {}, onPayments = () => {};

const store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, String(v)); } catch (e) { console.warn(e); } };
const read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const syncBase = () => +read(BASE_KEY) || 0;
const setBase = v => store(BASE_KEY, v || 0);
const hhmm = () => new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

// kind: ok | busy | offline | error | local (sem sincronização)
function setStatus(kind, text) { sync.state = { kind, text }; onStatus(sync.state); }
const synced = () => setStatus("ok", "Sincronizado às " + hhmm());
const offline = () => setStatus("offline", "Sem internet, salvo no aparelho");

export const syncStatus = () => sync.state;
export const syncConfig = () => sync.cfg;
export const syncSkipped = () => !!read(SKIP_KEY);
export const skipSync = () => store(SKIP_KEY, 1);

/* ---------- API do GitHub ---------- */
const ghUrl = c => `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}`;
const ghHead = (c, extra) => ({ Authorization: "Bearer " + c.token, "X-GitHub-Api-Version": "2022-11-28", Accept: "application/vnd.github+json", ...extra });
const ghErr = r => Object.assign(new Error("GitHub " + r.status), { status: r.status });
function b64enc(str) { const u = new TextEncoder().encode(str); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
function b64dec(b) { const bin = atob(String(b).replace(/\s/g, "")), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); }

async function ghGet(c) {
  const url = ghUrl(c) + "/contents/dados.json";
  const r = await fetch(url, { headers: ghHead(c), cache: "no-store" });
  if (r.status === 404) return { sha: null, data: null };
  if (!r.ok) throw ghErr(r);
  const j = await r.json();
  if (j.content && j.encoding === "base64") return { sha: j.sha, data: JSON.parse(b64dec(j.content)) };
  // acima de 1 MB a API não manda o conteúdo junto
  const raw = await fetch(url, { headers: ghHead(c, { Accept: "application/vnd.github.raw+json" }), cache: "no-store" });
  if (!raw.ok) throw ghErr(raw);
  return { sha: j.sha, data: JSON.parse(await raw.text()) };
}
async function ghPut(c, data, sha) {
  const body = { message: "Dados de " + new Date().toLocaleString("pt-BR"), content: b64enc(JSON.stringify(data)) };
  if (sha) body.sha = sha;
  const r = await fetch(ghUrl(c) + "/contents/dados.json", { method: "PUT", headers: ghHead(c, { "Content-Type": "application/json" }), body: JSON.stringify(body) });
  if (r.status === 409 || r.status === 422) return { conflict: true };
  if (!r.ok) throw ghErr(r);
  return { sha: (await r.json()).content.sha };
}

/* ---------- Enviar e buscar ---------- */
function adoptRemote(data) { adopt(data); setBase(S.savedAt); }
function fail(e) {
  sync.dirty = true;
  if (e && (e.status === 401 || e.status === 403)) { setStatus("error", "Chave do GitHub recusada. Toque aqui para trocar."); return; }
  if (!navigator.onLine) offline(); else setStatus("error", "Não sincronizou. Tentando de novo…");
  clearTimeout(sync.timer); sync.timer = setTimeout(push, RETRY_DELAY);
}
function schedulePush() {
  if (!sync.cfg) return;
  sync.dirty = true; clearTimeout(sync.timer);
  if (navigator.onLine) setStatus("busy", "Salvando…"); else offline();
  sync.timer = setTimeout(push, PUSH_DELAY);
}
async function push() {
  if (!sync.cfg || sync.busy || !sync.dirty) return;
  if (!navigator.onLine) { offline(); return; }
  sync.busy = true; sync.dirty = false;
  try {
    let sent = S.savedAt, res = await ghPut(sync.cfg, S, sync.sha);
    if (res.conflict) {
      const rem = await ghGet(sync.cfg); sync.sha = rem.sha;
      if (rem.data && (rem.data.savedAt || 0) > (S.savedAt || 0)) { adoptRemote(rem.data); setStatus("ok", "Atualizado com o outro aparelho"); return; }
      sent = S.savedAt; res = await ghPut(sync.cfg, S, sync.sha);
      if (res.conflict) throw new Error("conflito");
    }
    sync.sha = res.sha; setBase(sent);
    if (!sync.dirty) synced();
  } catch (e) { fail(e); }
  finally {
    sync.busy = false;
    // algo mudou enquanto enviava: manda de novo
    if (sync.dirty && navigator.onLine && sync.state.kind !== "error") { clearTimeout(sync.timer); sync.timer = setTimeout(push, PUSH_DELAY); }
  }
  await closePayments();
}
async function pull() {
  if (!sync.cfg || sync.busy) return;
  if (!navigator.onLine) { offline(); return; }
  sync.busy = true; let sendMine = false, pulled = false;
  try {
    const rem = await ghGet(sync.cfg); sync.sha = rem.sha;
    const theirs = rem.data ? rem.data.savedAt || 0 : -1, mine = S.savedAt || 0;
    if (rem.data && (!syncBase() || theirs > mine)) { if (theirs !== mine) adoptRemote(rem.data); else setBase(theirs); synced(); }
    else if (theirs < mine) sendMine = true;
    else synced();
    pulled = true;
  } catch (e) { fail(e); }
  finally { sync.busy = false; }
  if (sendMine) { sync.dirty = true; await push(); }
  if (pulled) await readPayments(); // sem ter lido a nuvem, lançar aqui apagaria o que veio de outro aparelho
}

/* ---------- Compras do Apple Pay (issues abertas pelo Atalho do iPhone) ---------- */
const waiting = () => inbox.waiting.filter(p => !isSeen(p.number)); // desfazer uma resposta traz a pergunta de volta
export const paymentInbox = () => ({ state: inbox.state, waiting: waiting() });
const issuesUrl = (c, path) => ghUrl(c) + "/issues" + path;
async function readPayments() {
  if (!sync.cfg || !navigator.onLine) return;
  let list;
  try {
    const r = await fetch(issuesUrl(sync.cfg, "?state=open&sort=created&direction=asc&per_page=100"), { headers: ghHead(sync.cfg), cache: "no-store" });
    if (!r.ok) { inbox.state = [403, 404, 410].includes(r.status) ? "denied" : "error"; return; }
    list = await r.json();
  } catch (e) { inbox.state = "error"; console.warn("Não li as compras do Apple Pay", e); return; }
  inbox.state = "ok"; inbox.open = list.map(i => i.number);
  const got = addPayments(list), fresh = got.waiting.some(p => !inbox.waiting.some(o => o.number === p.number));
  inbox.waiting = got.waiting;
  if (got.added.length) commit();
  if (got.added.length || fresh) onPayments({ added: got.added, fresh });
  await closePayments();
}
// Só fecha a issue depois que o lançamento já está salvo no GitHub: se algo falhar no meio, a compra não se perde
async function closePayments() {
  for (const n of inbox.open.filter(n => isSeen(n) && !inbox.answered.has(n))) {
    if (sync.dirty || sync.busy || !sync.cfg) return;
    try {
      const r = await fetch(issuesUrl(sync.cfg, "/" + n), { method: "PATCH", headers: ghHead(sync.cfg, { "Content-Type": "application/json" }), body: JSON.stringify({ state: "closed" }) });
      if (!r.ok) { if (r.status === 403 || r.status === 404) inbox.state = "denied"; return; }
      inbox.open = inbox.open.filter(x => x !== n);
    } catch (e) { console.warn("Não fechei a compra " + n, e); return; }
  }
}
export function dismissPayment(n) {
  markSeen(n); commit();
}
// A issue só fecha na próxima vez que o app abrir, para "Desfazer" poder perguntar de novo
export function answerPayments(debitByNumber) {
  const list = waiting().filter(p => p.ok && debitByNumber.has(p.number)); if (!list.length) return list;
  snapshot();
  for (const p of list) { inbox.answered.add(p.number); markSeen(p.number); addPayment(p, debitByNumber.get(p.number)); }
  commit();
  return list;
}

/* ---------- Conectar e desconectar ---------- */
export async function connect(cfg) {
  const r = await fetch(ghUrl(cfg), { headers: ghHead(cfg), cache: "no-store" });
  if (r.status === 401) throw new Error("A chave não foi aceita. Confira se copiou inteira.");
  if (!r.ok) throw new Error("Não achei o repositório " + cfg.owner + "/" + cfg.repo + " com essa chave. Confira o nome e se a chave dá acesso a ele.");
  const repo = await r.json();
  if (!repo.private) throw new Error("Esse repositório é público: qualquer pessoa veria seus dados. Use um repositório privado.");
  if (repo.permissions && !repo.permissions.push) throw new Error("A chave só lê. Dê a permissão Contents: Read and write.");
  const rem = await ghGet(cfg);
  sync.cfg = cfg; sync.sha = rem.sha;
  store(CFG_KEY, JSON.stringify(cfg)); store(SKIP_KEY, null);
  if (rem.data) { adoptRemote(rem.data); synced(); readPayments(); return "pulled"; }
  sync.dirty = true; await push(); readPayments(); return "pushed";
}
export function disconnect() {
  sync.cfg = null; clearTimeout(sync.timer);
  store(CFG_KEY, null); store(BASE_KEY, null);
  setStatus("local", "Salvo só neste aparelho");
}

export function startSync(statusListener, paymentsListener) {
  onStatus = statusListener; onPayments = paymentsListener;
  try { sync.cfg = JSON.parse(read(CFG_KEY)); } catch (e) { console.warn("Configuração de sincronização ilegível", e); }
  if (sync.cfg) setStatus("busy", "Sincronizando…"); else setStatus("local", "Salvo só neste aparelho");
  onChange(c => { if (c.source === "user") schedulePush(); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && sync.dirty) { clearTimeout(sync.timer); push(); }
    if (document.visibilityState === "visible") pull();
  });
  addEventListener("online", () => { if (sync.dirty) push(); else pull(); });
  addEventListener("offline", () => { if (sync.cfg) offline(); });
  pull();
}
