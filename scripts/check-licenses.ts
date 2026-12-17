import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const allowed = /^(MIT|Apache-2\.0|BSD-[234]-Clause|ISC|0BSD|CC0-1\.0|OFL-1\.1|Unlicense|Python-2\.0|MPL-2\.0|BlueOak-1\.0\.0|CC-BY-4\.0)$/i;
const root = process.cwd();
const packages = join(root, "node_modules");
const failures: string[] = [];
let checked = 0;
function visit(folder: string) {
  for (const item of readdirSync(folder, { withFileTypes: true })) {
    if (!item.isDirectory()) continue;
    if (item.name.startsWith("@")) { visit(join(folder,item.name)); continue; }
    const dir = join(folder,item.name);
    try {
      const pkg = JSON.parse(readFileSync(join(dir,"package.json"),"utf8")) as { name?: string; license?: string | { type?: string }; licenses?: { type?: string }[] };
      const name = pkg.name ?? item.name;
      const declared = typeof pkg.license === "string" ? pkg.license : pkg.license?.type;
      const licenses = declared ? [declared] : (pkg.licenses ?? []).map((x) => x.type).filter((x): x is string => Boolean(x));
      checked++;
      // Split dual licenses like "Apache-2.0 AND MIT" into individual licenses.
      const allLicenses = licenses.flatMap((license) => license.split(/\s+(?:AND|OR)\s+/i));
      if (!allLicenses.length || allLicenses.some((license) => !allowed.test(license))) failures.push(`${name}: ${licenses.join(", ") || "missing license"}`);
    } catch { /* non-package directory */ }
  }
}
if (!process.argv.includes("--help")) visit(packages);
if (!checked) { console.error("No installed packages found. Run npm install first."); process.exit(1); }
console.log(`Checked ${checked} packages; allowed licenses: MIT, Apache-2.0, BSD, ISC, OFL, and permissive equivalents.`);
if (failures.length) { console.error(`Disallowed or unknown licenses (${failures.length}):\n${failures.join("\n")}`); process.exit(1); }
