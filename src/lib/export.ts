import {
  apprec,
  calcAnnuel,
  calcPeriode,
  fmt,
  getNote,
  parRang,
  perLabel,
  perShort,
  rangTxt,
  stats,
  type Stats,
} from "./calculs";
import type { ClasseComplete, Parametres } from "./types";

type Valeur = string | number | null;

export type Tableau = {
  titre: string;
  sousTitre: string;
  fichier: string;
  entetes: string[];
  lignes: Valeur[][];
  pied: [string, Valeur][];
};

function pied(st: Stats): [string, Valeur][] {
  return [
    ["Effectif", st.eff],
    ["Moyenne de la classe", st.moyC],
    ["Plus forte moyenne", st.max],
    ["Plus faible moyenne", st.min],
    ["Élèves ayant la moyenne", `${st.reussi}${st.taux == null ? "" : ` (${st.taux} %)`}`],
  ];
}

/** periode = null → moyennes annuelles */
export function construireTableau(d: ClasseComplete, periode: number | null, params: Parametres): Tableau {
  const { classe: c, matieres, eleves, notes } = d;
  const sousTitre = [
    params.ecole,
    `Classe : ${c.nom}`,
    `Année ${c.annee}`,
    params.enseignant && `Enseignant(e) : ${params.enseignant}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const propre = (s: string) => s.replace(/[^\p{L}\p{N}_-]+/gu, "-");

  if (periode == null) {
    const rows = calcAnnuel(c, matieres, eleves, notes).sort(parRang);
    return {
      titre: `Moyennes annuelles — ${c.nom}`,
      sousTitre,
      fichier: propre(`Moyennes_annuelles_${c.nom}`),
      entetes: [
        "Rang",
        "Prénom et Nom",
        ...Array.from({ length: c.periodes }, (_, p) => perLabel(c, p)),
        `Moyenne annuelle /${c.base}`,
        "Appréciation",
      ],
      lignes: rows.map((r) => [rangTxt(r, true), r.e.nom, ...r.moys, r.moy, apprec(r.moy, c.base)?.texte ?? ""]),
      pied: pied(stats(rows, c.base)),
    };
  }

  const rows = calcPeriode(c, matieres, eleves, notes, periode).sort(parRang);
  const totMax = matieres.reduce((a, m) => a + m.bareme, 0);
  return {
    titre: `Classement du ${perLabel(c, periode)} — ${c.nom}`,
    sousTitre,
    fichier: propre(`Classement_${c.nom}_${perShort(c, periode)}`),
    entetes: [
      "Rang",
      "Prénom et Nom",
      ...matieres.map((m) => `${m.nom} /${m.bareme}`),
      `Total /${totMax}`,
      `Moyenne /${c.base}`,
      "Appréciation",
    ],
    lignes: rows.map((r) => [
      rangTxt(r, true),
      r.e.nom,
      ...matieres.map((m) => getNote(notes, periode, r.e.id, m.id)),
      r.n ? r.total : null,
      r.moy,
      apprec(r.moy, c.base)?.texte ?? "",
    ]),
    pied: pied(stats(rows, c.base)),
  };
}

function telecharger(blob: Blob, nom: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- CSV (séparateur ; et virgule décimale : s'ouvre bien dans Excel français) ---------- */
export function exporterCSV(t: Tableau) {
  const cell = (v: Valeur) => {
    if (v == null) return "";
    if (typeof v === "number") return String(v).replace(".", ",");
    return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  const lignes = [[t.titre], [t.sousTitre], [], t.entetes, ...t.lignes, [], ...t.pied].map((r) =>
    r.map(cell).join(";"),
  );
  telecharger(new Blob(["\uFEFF" + lignes.join("\r\n")], { type: "text/csv;charset=utf-8" }), `${t.fichier}.csv`);
}

/* ---------- Impression ---------- */
const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function imprimer(t: Tableau, ecole: string) {
  const zone = document.getElementById("zone-impression") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "zone-impression" }));
  zone.className = "";
  const auj = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const cell = (v: Valeur) => (v == null ? "" : typeof v === "number" ? fmt(v) : esc(v));
  zone.innerHTML = `
    <div class="p-head"><div>${ecole ? `<div class="p-ecole">${esc(ecole)}</div>` : ""}<h1>${esc(t.titre)}</h1>
      <div class="p-sub">${esc(t.sousTitre)}</div></div><div class="p-date">Le ${auj}</div></div>
    <table class="p-table"><thead><tr>${t.entetes.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${t.lignes.map((r) => `<tr>${r.map((v, i) => `<td class="${i === 1 ? "" : "n"}">${cell(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>
    <div class="p-foot"><div>${t.pied
      .map(([k, v]) => `${esc(k)} : <b>${typeof v === "number" ? (k === "Effectif" ? v : fmt(v)) : esc(v ?? "—")}</b>`)
      .join("<br>")}</div><div class="p-sign">Signature de l'enseignant(e)<div></div></div></div>`;
  let style = document.getElementById("style-page");
  if (!style) {
    style = document.createElement("style");
    style.id = "style-page";
    document.head.appendChild(style);
  }
  style.textContent = `@page{size:A4 ${t.entetes.length > 7 ? "landscape" : "portrait"};margin:12mm}`;
  window.print();
}

/** Imprime des feuilles A4 déjà dessinées à l'écran (bulletins), sans marge. */
export function imprimerFeuilles(feuilles: Element[]) {
  const zone = document.getElementById("zone-impression") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "zone-impression" }));
  zone.className = "bulletins";
  zone.innerHTML = feuilles.map((f) => f.outerHTML).join("");
  let style = document.getElementById("style-page");
  if (!style) {
    style = document.createElement("style");
    style.id = "style-page";
    document.head.appendChild(style);
  }
  style.textContent = "@page{size:A4 portrait;margin:0}";
  window.print();
}

/* ---------- Excel .xlsx (généré dans le navigateur, sans dépendance) ---------- */
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(u: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(fichiers: { nom: string; contenu: string }[], type: string) {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let off = 0;
  const dt = new Date();
  const time = (dt.getHours() << 11) | (dt.getMinutes() << 5) | (dt.getSeconds() >> 1);
  const date = ((dt.getFullYear() - 1980) << 9) | ((dt.getMonth() + 1) << 5) | dt.getDate();
  for (const f of fichiers) {
    const name = enc.encode(f.nom);
    const data = enc.encode(f.contenu);
    const crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(6, 0x0800, true);
    h.setUint16(10, time, true);
    h.setUint16(12, date, true);
    h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true);
    h.setUint32(22, data.length, true);
    h.setUint16(26, name.length, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(12, time, true);
    c.setUint16(14, date, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true);
    c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true);
    c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, fichiers.length, true);
  e.setUint16(10, fichiers.length, true);
  e.setUint32(12, cdSize, true);
  e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)].map((u) => u.slice().buffer), { type });
}

const colL = (i: number) => {
  let s = "";
  i++;
  while (i > 0) {
    const m = (i - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    i = Math.floor((i - 1) / 26);
  }
  return s;
};
const xesc = (s: unknown) =>
  String(s)
    .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");

const NS = "http://schemas.openxmlformats.org";
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

export function exporterExcel(t: Tableau) {
  const nc = t.entetes.length;
  const der = colL(nc - 1);
  let r = 0;
  const rows: string[] = [];
  const merges: string[] = [];
  const largeurs = t.entetes.map((h) => h.length);

  const cell = (c: number, v: Valeur, s: number) => {
    const ref = colL(c) + r;
    if (v == null || v === "") return `<c r="${ref}" s="${s}"/>`;
    if (typeof v === "number") return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
    return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xesc(v)}</t></is></c>`;
  };
  const ajout = (cells: [Valeur, number][], ht?: number) => {
    r++;
    rows.push(
      `<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ""}>${cells.map(([v, s], i) => cell(i, v, s)).join("")}</row>`,
    );
  };

  ajout([[t.titre, 1]], 24);
  merges.push(`A${r}:${der}${r}`);
  ajout([[t.sousTitre, 0]]);
  merges.push(`A${r}:${der}${r}`);
  r++;
  ajout(
    t.entetes.map((h) => [h, 2]),
    30,
  );
  const hr = r;
  for (const ligne of t.lignes) {
    ligne.forEach((v, i) => (largeurs[i] = Math.max(largeurs[i], String(v ?? "").length)));
    ajout(ligne.map((v) => [v, typeof v === "number" ? 4 : 3]));
  }
  r++;
  for (const [k, v] of t.pied) ajout([[k, 5], [v, typeof v === "number" && k !== "Effectif" ? 6 : 0]]);

  const feuille = `${XML}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="${hr}" topLeftCell="A${hr + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${largeurs.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(Math.max(w + 3, 9), 40)}" customWidth="1"/>`).join("")}</cols>
<sheetData>${rows.join("")}</sheetData><mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${nc > 7 ? "landscape" : "portrait"}"/></worksheet>`;

  const styles = `${XML}<styleSheet xmlns="${NS}/spreadsheetml/2006/main">
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><color rgb="FF1F6F5C"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6F2EE"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF999999"/></left><right style="thin"><color rgb="FF999999"/></right><top style="thin"><color rgb="FF999999"/></top><bottom style="thin"><color rgb="FF999999"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
<xf numFmtId="2" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  const nomFeuille = xesc(t.titre.replace(/[[\]:*?/\\]/g, " ").slice(0, 31));
  const REL = `${NS}/officeDocument/2006/relationships`;
  telecharger(
    zip(
      [
        {
          nom: "[Content_Types].xml",
          contenu: `${XML}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
        },
        {
          nom: "_rels/.rels",
          contenu: `${XML}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
        },
        {
          nom: "xl/workbook.xml",
          contenu: `${XML}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets><sheet name="${nomFeuille}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
        },
        {
          nom: "xl/_rels/workbook.xml.rels",
          contenu: `${XML}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
        },
        { nom: "xl/worksheets/sheet1.xml", contenu: feuille },
        { nom: "xl/styles.xml", contenu: styles },
      ],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ),
    `${t.fichier}.xlsx`,
  );
}
