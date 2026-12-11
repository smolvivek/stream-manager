/**
 * Pulls the full HackerTube and TristanTube catalogs, plus iptv-org live channels, into data/library.db.
 *   npm run ingest                      everything   
 *   npm run ingest -- tristantube       one source
 */
import fs from "node:fs";
import { CURATION_SOURCES, ingestCurations, type CurationSource } from "../lib/ingest";

if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");

async function main() {
  const asked = process.argv.slice(2).filter((a): a is CurationSource => CURATION_SOURCES.includes(a as CurationSource));
  const started = Date.now();
  const result = await ingestCurations(asked.length ? asked : CURATION_SOURCES, (m) => console.log(m));
  console.table(result.stats);
  console.log(`Done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  if (Object.values(result.sources).some((s) => "error" in s)) process.exitCode = 1;
}

main();
