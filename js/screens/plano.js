// Plano: o que está combinado para o mês (Orçamento), os objetivos (Metas) e o dinheiro guardado (Reserva).
import { UI } from "../state/ui.js";
import { segmented } from "../ui/html.js";
import { renderBudget } from "./orcamento.js";
import { renderGoals } from "./metas.js";
import { renderReserve } from "./reserva.js";

export const title = "Plano";
const TABS = [["orcamento", "Orçamento"], ["metas", "Metas"], ["reserva", "Reserva"]];
const PARTS = { orcamento: renderBudget, metas: renderGoals, reserva: renderReserve };

export const render = () => segmented("sub-plano", TABS, UI.sub.plano, "Partes do Plano") + PARTS[UI.sub.plano](UI.month);
