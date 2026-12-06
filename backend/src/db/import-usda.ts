import { createReadStream } from "node:fs";
import { access } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { db, pool } from "./client.js";
import { foods } from "./schema.js";

/*
  Imports foods from a USDA FoodData Central CSV download.

    1. Download "SR Legacy" and/or "Foundation Foods" (CSV) from
       https://fdc.nal.usda.gov/download-datasets and unzip it.
    2. npm run db:import-usda -- /path/to/unzipped/folder
       (in production:  node dist/db/import-usda.js /path/to/folder)

  Safe to run again: each food is keyed by its FDC id, so nothing is duplicated.
  Values are per 100 g, as USDA publishes them. USDA is an authoritative
  source, so imported foods are marked VERIFIED.

  Not for the "Branded" dataset (millions of rows; read into memory here).
*/

// Nutrient ids in the FDC data. Energy appears under a few ids depending on how
// the value was derived, so the first one found wins, in this order.
const ENERGY_IDS = [1008, 2047, 2048];
const PROTEIN = 1003;
const FAT = 1004;
const CARB = 1005;
const FIBER = 1079;
const WANTED = new Set([...ENERGY_IDS, PROTEIN, FAT, CARB, FIBER]);

const DEFAULT_TYPES = ["sr_legacy_food", "foundation_food"];

// Minimal RFC 4180 line parser: quoted fields, doubled quotes, commas inside quotes.
export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else quoted = false;
      } else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

async function* rows(file: string): AsyncGenerator<Record<string, string>> {
  const rl = createInterface({ input: createReadStream(file, { encoding: "utf8" }), crlfDelay: Infinity });
  let header: string[] | null = null;
  for await (const line of rl) {
    if (!line.trim()) continue;
    const cells = parseCsvLine(line);
    if (!header) {
      header = cells.map((c) => c.replace(/^\uFEFF/, ""));
      continue;
    }
    const row: Record<string, string> = {};
    header.forEach((h, i) => (row[h] = cells[i] ?? ""));
    yield row;
  }
}

export interface ImportResult {
  read: number;
  added: number;
  skipped: number;
}

export async function importUsda(dir: string, opts: { types?: string[]; log?: (m: string) => void } = {}): Promise<ImportResult> {
  const log = opts.log ?? (() => undefined);
  const types = new Set(opts.types ?? DEFAULT_TYPES);
  const foodFile = path.join(dir, "food.csv");
  const nutrientFile = path.join(dir, "food_nutrient.csv");
  for (const f of [foodFile, nutrientFile]) {
    await access(f).catch(() => {
      throw new Error(`Can't find ${path.basename(f)} in ${dir}. Point this at the unzipped FoodData Central folder.`);
    });
  }

  const wanted = new Map<string, { name: string }>();
  for await (const r of rows(foodFile)) {
    if (types.has(r.data_type) && r.fdc_id && r.description) wanted.set(r.fdc_id, { name: r.description.trim() });
  }
  log(`${wanted.size} foods of type ${[...types].join(", ")}`);

  const values = new Map<string, Map<number, number>>();
  for await (const r of rows(nutrientFile)) {
    if (!wanted.has(r.fdc_id)) continue;
    const id = Number(r.nutrient_id);
    if (!WANTED.has(id)) continue;
    const amount = Number(r.amount);
    if (!Number.isFinite(amount) || amount < 0) continue;
    const m = values.get(r.fdc_id) ?? new Map<number, number>();
    if (!m.has(id)) m.set(id, amount);
    values.set(r.fdc_id, m);
  }

  const batch: (typeof foods.$inferInsert)[] = [];
  let skipped = 0;
  for (const [fdcId, { name }] of wanted) {
    const n = values.get(fdcId);
    const energyId = ENERGY_IDS.find((id) => n?.has(id));
    const kcal = energyId !== undefined ? n!.get(energyId)! : undefined;
    const protein = n?.get(PROTEIN) ?? 0;
    const fat = n?.get(FAT) ?? 0;
    const carb = n?.get(CARB) ?? 0;
    // Skip records the database would reject, or that are missing the one number a tracker needs.
    if (kcal === undefined || kcal > 1000 || protein > 100 || fat > 100 || carb > 100) {
      skipped++;
      continue;
    }
    batch.push({
      name: name.slice(0, 200),
      servingSize: 100,
      servingUnit: "G",
      calories: Math.round(kcal * 100) / 100,
      proteinG: Math.round(protein * 100) / 100,
      carbG: Math.round(carb * 100) / 100,
      fatG: Math.round(fat * 100) / 100,
      fiberG: n?.has(FIBER) ? Math.round(n.get(FIBER)! * 100) / 100 : null,
      source: "IMPORTED",
      verificationStatus: "VERIFIED",
      ownerId: null,
      externalId: `usda:${fdcId}`
    });
  }

  let added = 0;
  for (let i = 0; i < batch.length; i += 500) {
    const inserted = await db
      .insert(foods)
      .values(batch.slice(i, i + 500))
      .onConflictDoNothing({ target: foods.externalId })
      .returning({ id: foods.id });
    added += inserted.length;
    log(`${Math.min(i + 500, batch.length)} / ${batch.length}`);
  }
  return { read: wanted.size, added, skipped };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2];
  if (!dir) {
    console.error("Usage: npm run db:import-usda -- /path/to/FoodData_Central_csv_folder");
    process.exit(1);
  }
  importUsda(dir, { log: (m) => console.log(m) })
    .then((r) => console.log(`Done. Read ${r.read}, added ${r.added}, skipped ${r.skipped} (missing calories or implausible values).`))
    .catch((err) => {
      console.error(err instanceof Error ? err.message : err);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
