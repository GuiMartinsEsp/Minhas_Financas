// Um só ouvinte de cliques: <button data-action="nome" data-x="…"> chama a ação registrada com esse nome.
const actions = {};
export const register = map => Object.assign(actions, map);
export const run = (name, el, e) => { const fn = actions[name]; if (!fn) throw new Error("Ação desconhecida: " + name); return fn(el.dataset, el, e); };

export function listenActions() {
  document.addEventListener("click", e => {
    const el = e.target.closest("[data-action]");
    if (!el || el.disabled) return;
    run(el.dataset.action, el, e);
  });
}
