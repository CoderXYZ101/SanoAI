/**
 * Tests SanoAI's built-in (no-AI) reader on REAL hospital lab results from the public MIMIC-IV Demo
 * (100 real, de-identified patients, open access, no sign-up): https://physionet.org/content/mimic-iv-demo/2.2/
 *
 *   npx tsx scripts/test-mimic.ts
 *
 * It downloads two small files by itself (cached in data/mimic/, which is git-ignored), turns each patient-day of results
 * into a printed-style lab report in five layouts, runs the rule reader, and scores it against the dataset's own values.
 *
 * Honest scope: the values, units, names and reference ranges are real; the page layout is ours (the dataset is a table, not a
 * document), so this does NOT test photos, scans or real-lab layouts. Only tests the reader already knows are scored; the rest
 * are counted and reported as out of scope. Not Indian lab reports. Results are written to data/mimic/results.md.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { extractWithRules, parseLabLine } from "../src/ai/engines/rules";

const BASE = "https://physionet.org/files/mimic-iv-demo/2.2/hosp/";
const DIR = "data/mimic";
const MAX_REPORTS = 80;
const MIN_VALUES = 6;

async function getCsv(name: string): Promise<string> {
  mkdirSync(DIR, { recursive: true });
  const file = `${DIR}/${name}`;
  if (!existsSync(file)) {
    console.log(`Downloading ${name} from PhysioNet (open access)…`);
    const r = await fetch(BASE + name);
    if (!r.ok) throw new Error(`Could not download ${name}: HTTP ${r.status}. Check the internet connection.`);
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  }
  return gunzipSync(readFileSync(file)).toString("utf8");
}

/** Small CSV reader that handles quoted fields, commas and line breaks inside quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
    else if (c !== "\r") cur += c;
  }
  if (cur.length || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

interface Item { key: string; label: string; unit: string; value: number; lo: number | null; hi: number | null; truth: "low" | "high" | "normal" | "unknown"; datasetFlag: string }

const LAYOUTS = ["columns", "colon", "pipes", "brackets", "flagWord"] as const;
const rangeText = (a: Item, sep: string) => (a.lo !== null && a.hi !== null ? `${a.lo}${sep}${a.hi}` : a.hi !== null ? `<${a.hi}` : a.lo !== null ? `>${a.lo}` : "");
function line(layout: (typeof LAYOUTS)[number], a: Item): string {
  const v = String(a.value);
  const r = rangeText(a, " - ");
  const mark = a.truth === "low" ? "L" : a.truth === "high" ? "H" : "";
  switch (layout) {
    case "columns": return `${a.label.padEnd(Math.max(24, a.label.length + 2))}${v.padEnd(9)}${a.unit.padEnd(9)}${r ? `(${r})` : ""}   ${a.truth === "low" ? "LOW" : a.truth === "high" ? "HIGH" : ""}`.trimEnd();
    case "colon": return `${a.label}: ${v} ${a.unit}${r ? `   Ref: ${rangeText(a, "-")}` : ""}${mark ? "  " + mark : ""}`;
    case "pipes": return `${a.label} | ${v} | ${a.unit} | ${r} | ${a.truth === "low" ? "Low" : a.truth === "high" ? "High" : "Normal"}`;
    case "brackets": return `${a.label}   ${v} ${a.unit}   ${r ? `[${rangeText(a, "–")}]` : ""}${mark ? " " + mark : ""}`;
    case "flagWord": return `${a.label}  ${v}  ${a.unit}  ${rangeText(a, " to ")}  ${a.truth === "low" ? "LOW" : a.truth === "high" ? "HIGH" : "NORMAL"}`;
  }
}

async function main() {
  const labCsv = parseCsv(await getCsv("labevents.csv.gz"));
  const itemCsv = parseCsv(await getCsv("d_labitems.csv.gz"));
  const ih = itemCsv[0];
  const items = new Map<string, { label: string; fluid: string }>();
  for (const r of itemCsv.slice(1)) items.set(r[ih.indexOf("itemid")], { label: r[ih.indexOf("label")], fluid: r[ih.indexOf("fluid")] });

  const h = labCsv[0];
  const col = (n: string) => h.indexOf(n);
  const [cSub, cAdm, cTime, cItem, cNum, cUom, cLo, cHi, cFlag] = ["subject_id", "hadm_id", "charttime", "itemid", "valuenum", "valueuom", "ref_range_lower", "ref_range_upper", "flag"].map(col);

  // can the built-in reader recognise this test name at all? (probe with a plain line)
  const known = new Map<string, string | null>();
  const keyFor = (label: string): string | null => {
    if (!known.has(label)) known.set(label, parseLabLine(`${label}  5.0  mg/dL  (1.0 - 9.0)`)?.canonical ?? null);
    return known.get(label) ?? null;
  };

  const groups = new Map<string, Item[]>();
  let rowsSeen = 0, outOfScope = 0, inScope = 0;
  const outNames = new Map<string, number>();
  for (const r of labCsv.slice(1)) {
    const it = items.get(r[cItem]);
    if (!it || it.fluid !== "Blood") continue;
    const value = Number(r[cNum]);
    if (!r[cNum] || !Number.isFinite(value)) continue;
    rowsSeen++;
    const key = keyFor(it.label);
    if (!key) { outOfScope++; outNames.set(it.label, (outNames.get(it.label) ?? 0) + 1); continue; }
    inScope++;
    const lo = r[cLo] === "" ? null : Number(r[cLo]);
    const hi = r[cHi] === "" ? null : Number(r[cHi]);
    const truth: Item["truth"] = lo === null && hi === null ? "unknown" : lo !== null && value < lo ? "low" : hi !== null && value > hi ? "high" : "normal";
    const gk = `${r[cSub]}|${r[cAdm]}|${(r[cTime] ?? "").slice(0, 10)}`;
    const list = groups.get(gk) ?? [];
    if (list.some((x) => x.key === key)) continue; // same test twice that day: skip, so the answer stays unambiguous
    list.push({ key, label: it.label, unit: r[cUom] ?? "", value, lo, hi, truth, datasetFlag: r[cFlag] ?? "" });
    groups.set(gk, list);
  }

  const picked = [...groups.entries()].filter(([, l]) => l.length >= MIN_VALUES).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, MAX_REPORTS);
  let expected = 0, read = 0, wrong = 0, flagRight = 0, flagChecked = 0, unitRight = 0, spurious = 0, rangeless = 0, datasetDisagree = 0;
  const problems: string[] = [];
  const perLayout: Record<string, { e: number; r: number }> = {};

  picked.forEach(([gk, list], i) => {
    const layout = LAYOUTS[i % LAYOUTS.length];
    perLayout[layout] ??= { e: 0, r: 0 };
    const text = ["CITY DEMO DIAGNOSTICS", "Patient: (de-identified)   Report date: " + gk.split("|")[2], "", ...list.map((a) => line(layout, a)), "", "*** End of report ***"].join("\n");
    const res = extractWithRules({ id: `m${i}`, docType: "lab_report", title: "mimic", text });
    const values = res.events.flatMap((e) => e.values).filter((v) => v.canonical);
    for (const a of list) {
      expected++; perLayout[layout].e++;
      if (a.truth === "unknown") rangeless++;
      if ((a.datasetFlag === "abnormal") !== (a.truth === "low" || a.truth === "high")) datasetDisagree++;
      const same = values.filter((v) => v.canonical === a.key);
      const hit = same.find((v) => v.value !== null && Math.abs(v.value - a.value) < 1e-9);
      if (hit) {
        read++; perLayout[layout].r++;
        if ((hit.unit ?? "").toLowerCase() === a.unit.toLowerCase()) unitRight++;
        flagChecked++;
        if (hit.flag === a.truth) flagRight++;
        else problems.push(`FLAG  ${layout}: ${a.label} ${a.value} ${a.unit} range ${rangeText(a, "-") || "none"}: got ${hit.flag}, expected ${a.truth}`);
      } else if (same.length) {
        wrong++;
        problems.push(`WRONG ${layout}: ${a.label}: printed ${a.value}, reader gave ${same[0].value}`);
      } else problems.push(`MISS  ${layout}: ${a.label} ${a.value} ${a.unit}  ←  "${line(layout, a)}"`);
    }
    for (const v of values) if (!list.some((a) => a.key === v.canonical)) { spurious++; problems.push(`EXTRA ${layout}: reader gave ${v.name} ${v.valueText} that was not in this report`); }
  });

  const pct = (a: number, b: number) => (b ? `${Math.round((1000 * a) / b) / 10}%` : "n/a");
  const topOut = [...outNames.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([n, c]) => `${n} (${c})`).join(", ");
  const out = [
    "# SanoAI built-in reader on real MIMIC-IV Demo lab results (no AI)",
    "",
    "Real values, units, names and reference ranges from 100 de-identified hospital patients. The page layout is ours, so this does not test photos, scans or real lab layouts. Not Indian lab reports.",
    "",
    `- Blood lab results with a number in the dataset: ${rowsSeen}`,
    `- Test names the reader knows (in scope): ${inScope}; tests it does not know (out of scope): ${outOfScope} (${pct(outOfScope, rowsSeen)})`,
    `- Most common unknown tests: ${topOut}`,
    `- Reports built (patient-days with ${MIN_VALUES}+ known values): ${picked.length}; values printed in them: ${expected}`,
    "",
    `- **Read correctly: ${read} of ${expected} (${pct(read, expected)})**`,
    `- Read with a wrong number: ${wrong}`,
    `- Missed: ${expected - read - wrong}`,
    `- Values shown that were not in the report: ${spurious}`,
    `- High/low flag right (of those read correctly): ${flagRight} of ${flagChecked} (${pct(flagRight, flagChecked)}). Flags use only the printed range; ${rangeless} values had no printed range and should stay "unknown".`,
    `- Unit read right: ${unitRight} of ${read}`,
    `- Where the dataset's own flag disagrees with the printed range: ${datasetDisagree} values`,
    `- Per layout: ${Object.entries(perLayout).map(([k, v]) => `${k} ${v.r}/${v.e}`).join(", ")}`,
    "",
    "## First problems (read these; each is a real reader weakness or a data quirk)",
    "",
    ...problems.slice(0, 60).map((p) => `- ${p}`),
  ];
  writeFileSync(`${DIR}/results.md`, out.join("\n"));
  console.log(out.slice(0, 16).join("\n"));
  console.log(`\nFull list of problems: ${DIR}/results.md`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
