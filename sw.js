// Guarda o app inteiro no aparelho, para abrir na hora e sem internet.
// A lista abaixo é gerada por `node tools/versao.mjs`: rode sempre que mudar qualquer arquivo do app,
// senão os aparelhos continuam na versão antiga. O resumo (sha256) garante que uma versão nunca se mistura com outra.
const FILES = {
  "css/base.css": "sha256-MZx5DFRvNpqsoblCJTVzYtxiDzZqcop5r/DTS3Z8pIM=",
  "css/components.css": "sha256-0DGcW6FmnnlAo6+dorXhwV0wAfJ78giOTOakjBBKkjY=",
  "css/layout.css": "sha256-dMIBxG1xetBqDV12RJNGNc6sG+YcT9+Z1l9HUTDICJ8=",
  "css/sheet.css": "sha256-N48E9W9ItLwxp/FGGOGIC6Yd0ddig1+QpbojDyCd/Vc=",
  "icons/apple-touch-icon.png": "sha256-Av3ttLsuatK9MgSmWm87wN1c28auuXB3ANXp6P2B1RU=",
  "icons/icon-192.png": "sha256-nl3YhmxcQ+BQmKPw0CsYfYaJOSWdqaarrZTAfMdCpOg=",
  "icons/icon-512.png": "sha256-5iTRUbcvNk5Y3QsqX6CVoH0D+3D38OUC/fjCSUEw1vA=",
  "index.html": "sha256-4zXmAagR7ynVL8pw0EJHnonP/IOxLeO4B6XqNUDYzaU=",
  "js/app.js": "sha256-37Yke27gkhfHgWM8Zqx4YZyN7FMPXjL/3moMm3+/Rbg=",
  "js/domain/apple-pay.js": "sha256-7ob9wCW4sxm9Keo1O4CHcWKKDtHDw/muFPuHo7mPSw8=",
  "js/domain/categories.js": "sha256-bA2SVQkm5t9SHOjIbk9IhHwp2J3P0RXwXA864TSKHjg=",
  "js/domain/credit-card.js": "sha256-Ef7GNLtTBaGXZRpgKiFRpG0+dU4TlNu3ZimQW6pXt8U=",
  "js/domain/defaults.js": "sha256-e0tn500LVW4SksGYp9BVTXSLywp/Bz0+D8NMQQEWjOY=",
  "js/domain/ledger.js": "sha256-17uPAK/6DrAA9XOSBbFVY1fJR+K5lKV1EWhkTnSaGdo=",
  "js/domain/money.js": "sha256-RtwmS+QRZNw22TrgtgxcLZW7rJiQ/0nENRzj04ecjIk=",
  "js/domain/months.js": "sha256-4qYKutrzO3dwDu80z2/RpLDL5TnmDMSFxhUtv+3QnXU=",
  "js/domain/quick-entry.js": "sha256-x9A8n7mmkPvSZ7OIPUh1/GFVm41xCuQNbd8OCEu6rKk=",
  "js/domain/savings.js": "sha256-F59hGOCp0DNieqTAK6LzPyvLToS8oI0U15tJ6GrJxHI=",
  "js/domain/uber.js": "sha256-75jQ2PH0Dp2zwl3R/f2WsrF5MVQKf/Ve+6BAYhzqEK8=",
  "js/import/category-mapping.js": "sha256-zdfEm/K9jxt+H9TWQn7bWu0k4jFyu6uKLkshVjEd5iI=",
  "js/import/spreadsheet-import.js": "sha256-JEYjZv5UY8BLceKPPeaOTDNY2Vjujd98TNtr/BLEsSg=",
  "js/import/xlsx-reader.js": "sha256-Zy9CunuO1z91DLTS+oi/sPjp/3j/7rI+lw3nxPpm+CM=",
  "js/screens/cartao.js": "sha256-JotYgDtz8lbyd/jXBBBCX2Xlt7BM3DC6yW83peDzmBk=",
  "js/screens/consumo.js": "sha256-FaEeJjT3y8PVaJTFaMje+YT5lDOQZcF2P9Ni2NMxA9Q=",
  "js/screens/data-sheet.js": "sha256-Hu3OTRRGfV16DlCHrnu/NmNbrc8pvO5axKsc9fyYhP4=",
  "js/screens/entry-form.js": "sha256-mRV4slRPhOe3mmUbHqu8rc3Q/VWhIkpd1j2/yxeDc8k=",
  "js/screens/entry-sheet.js": "sha256-+KZ11gSK9CFsuM5yamdMMO7PTeReekjiYnIvAsRUJnA=",
  "js/screens/entry-text.js": "sha256-WgKzNLAYUP5FHVja2CIvhHp4tx9IIByzHA2XOUcLrXw=",
  "js/screens/entry-uber.js": "sha256-UnyGjeaUQZjF+Foi6n4n8SH18cwP7PKEPlyFVEY6vO4=",
  "js/screens/metas.js": "sha256-+h8hU5p/N3jqN0dk4QAsqpntdAmvIsJUY/QHPAIyWX8=",
  "js/screens/month-sheet.js": "sha256-kWhrYGPfqUFOFEZ1EwGDGU7Z4GnF8EHKHZVIFculHi0=",
  "js/screens/orcamento.js": "sha256-8PNs+pMxTfiYB768zyl5fTrxcXtD8eS3bethcv4A0aA=",
  "js/screens/painel.js": "sha256-DGJ8/c9Hn0G8K5IruO4hshcuGowTQwKYVSruFeXVXSg=",
  "js/screens/plano.js": "sha256-8DQfarhxPvhZ17yT4fWqRVDIMKJSFnrs2UAlrpoiU7c=",
  "js/screens/reserva.js": "sha256-JIQGKbp8R0E2wLS9LDkvY0q2zrjc9MlzqrCoWSdmJCU=",
  "js/screens/uber.js": "sha256-DTZ/2QoPhvtS3S0Zyjgzy/k8/xNk+PaO1O4zzj0GkTM=",
  "js/state/github-sync.js": "sha256-wE05+65dEIJczlMqMcESIuZwfjoGahIj0IeFgaSEX7g=",
  "js/state/store.js": "sha256-83YAFE2OSX9sqLjF1daNqC/U6twDL4Yt8UV2Sq+cBaY=",
  "js/state/ui.js": "sha256-VAbVfNQ4YZ7MNfzwgFyI5HiDnxDj6bKnSk4IA++HoVg=",
  "js/ui/actions.js": "sha256-dIVXrOVO0H30XaaYtmmudslxq4yokRkTp5AhS4Gs/78=",
  "js/ui/bar-chart.js": "sha256-fJj7A1RBAfHmUoYuONwYVJBSHH6XBzW+SIvNTemltFU=",
  "js/ui/category-colors.js": "sha256-IK69irlxDbw27Y2wjDZY+h6bf0bWve1x9o/aYMf6pOI=",
  "js/ui/donut.js": "sha256-Tsx/mDQXJ+C+GqbPZUsjqwiaCTW7RzXI746Ba4StCR4=",
  "js/ui/html.js": "sha256-ySDnB1ehfI4NX2TleHbk2fj00aZDoZfv16avBb6VTm4=",
  "js/ui/icons.js": "sha256-oHRBouI+nSmXq3YTsoDjYJHZdF+19r7lgXceElJ5PXk=",
  "js/ui/navigation.js": "sha256-PmtQ3mViiVfpYzvqcpmvffl0RZGdriHAQ15hxoZExPk=",
  "js/ui/sheet.js": "sha256-YziRQ04S+kEoWsphIpZ7hahSFzTNSWErmpbnl0QDHcE=",
  "js/ui/toast.js": "sha256-+o06IGxsvmq9jLEz/WLnqqE+qZvDi6biBPO/xvgQgC4=",
  "js/ui/tooltip.js": "sha256-KPkgQC1w5D4QNto05VGjhbka6zRxWB1mrB0tOqYXav8=",
  "manifest.webmanifest": "sha256-9dkl/IZr0UKXSzbHVGe/WeL1Q/IG7NI4VCvv3uh5UmI="
};
const PREFIX = "minhas-financas-", CACHE = PREFIX + "cb9af96b83fd";

self.addEventListener("install", e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await Promise.all(Object.entries(FILES).map(async ([path, integrity]) => {
    const r = await fetch(path, { cache: "reload", integrity });
    if (!r.ok) throw new Error(path + ": " + r.status);
    await cache.put(path, r);
  }));
  await self.skipWaiting();
})()));

// Apaga só as versões antigas deste app: outros apps no mesmo endereço dividem o espaço de cache.
self.addEventListener("activate", e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== CACHE);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  const { request: req } = e, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  const path = req.mode === "navigate" ? "index.html" : decodeURI(url.pathname.slice(new URL(self.registration.scope).pathname.length));
  if (!(path in FILES)) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(path)).then(hit => hit || fetch(req)));
});
