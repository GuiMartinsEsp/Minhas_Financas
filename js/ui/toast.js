import { $ } from "./html.js";

let timer = null;
export function toast(msg, undoable = false) {
  $("#toast-msg").textContent = msg;
  $("#toast-undo").hidden = !undoable;
  $("#toast").hidden = false;
  clearTimeout(timer); timer = setTimeout(hideToast, 6000);
}
export function hideToast() { $("#toast").hidden = true; }
