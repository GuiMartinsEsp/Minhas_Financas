// O que está aberto na tela agora. Nada disso vai para os dados sincronizados.
import { thisMonth } from "../domain/months.js";

export const UI = {
  tab: "painel", month: thisMonth(),
  sub: { consumo: "resumo", plano: "orcamento" }, // subabas
  more: {},                                       // "Ver mais" abertos, por tela
  openCats: new Set(),                            // categorias expandidas no Consumo
  txCat: "", txQuery: "", txShown: 40, chartCat: "",
  card: null, bill: null, uberWeeks: 4
};

const PREF_KEY = "minhas-financas-entrada";
export const lastEntryMode = () => { try { return localStorage.getItem(PREF_KEY) || "texto"; } catch (e) { return "texto"; } };
export const saveEntryMode = m => { try { localStorage.setItem(PREF_KEY, m); } catch (e) { console.warn(e); } };
