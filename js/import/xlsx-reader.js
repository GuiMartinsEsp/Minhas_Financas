// Leitor mínimo de .xlsx (sem bibliotecas): devolve as linhas de cada aba.
async function unzip(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("não é um .xlsx");
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = {};
  for (let i = 0; i < n; i++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    files[new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl))] = { method, csize, off }; p += 46 + nl + xl + cl;
  }
  return async name => {
    const f = files[name]; if (!f) return null;
    const start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), data = u8.subarray(start, start + f.csize);
    if (f.method === 0) return new TextDecoder().decode(data);
    const out = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
    return new TextDecoder().decode(out);
  };
}
export async function readXlsx(buf) {
  const get = await unzip(buf), X = s => new DOMParser().parseFromString(s, "application/xml");
  const wb = X(await get("xl/workbook.xml")), rels = X(await get("xl/_rels/workbook.xml.rels"));
  const rel = {}; for (const r of rels.getElementsByTagName("Relationship")) rel[r.getAttribute("Id")] = r.getAttribute("Target");
  const ssx = await get("xl/sharedStrings.xml"), strings = [];
  if (ssx) for (const si of X(ssx).getElementsByTagName("si")) strings.push([...si.getElementsByTagName("t")].map(t => t.textContent).join(""));
  const sheets = {};
  for (const sh of wb.getElementsByTagName("sheet")) { const t = rel[sh.getAttribute("r:id")] || ""; sheets[sh.getAttribute("name")] = t.startsWith("/") ? t.slice(1) : "xl/" + t.replace(/^\.\//, ""); }
  const col = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, "")) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const read = async name => {
    const x = await get(sheets[name]); if (!x) return [];
    const rows = [];
    for (const row of X(x).getElementsByTagName("row")) {
      const arr = [];
      for (const c of row.getElementsByTagName("c")) {
        const t = c.getAttribute("t"), v = c.getElementsByTagName("v")[0]; let val = null;
        if (t === "s") val = v ? strings[+v.textContent] : null;
        else if (t === "inlineStr") val = [...c.getElementsByTagName("t")].map(z => z.textContent).join("");
        else if (t === "str") val = v ? v.textContent : "";
        else if (t === "b") val = v ? v.textContent === "1" : null;
        else if (v) val = parseFloat(v.textContent);
        arr[col(c.getAttribute("r"))] = val;
      }
      rows[+row.getAttribute("r") - 1] = arr;
    }
    return rows;
  };
  return { names: Object.keys(sheets), read };
}
