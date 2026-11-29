import { readdirSync, readFileSync, statSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const SKIP_DIR = new Set(["node_modules", ".next", ".git", "NOTES"]);
const SKIP_FILE = new Set(["AI_CHANGELOG.md", "WORKBOARD.md", "no-vercel-app.test.ts"]);
const TEXT = new Set([".ts", ".tsx", ".js", ".jsx", ".html", ".md", ".json", ".css", ".yml", ".yaml", ".xml", ".txt", ".example"]);

function files(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (SKIP_DIR.has(name)) continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...files(full));
    else if (!SKIP_FILE.has(name) && (TEXT.has(path.extname(name)) || name === ".env.example")) out.push(full);
  }
  return out;
}

describe("production links", () => {
  it("does not hard-code a vercel.app host outside historical notes", () => {
    const hits: string[] = [];
    for (const file of files(root)) {
      const text = readFileSync(file, "utf8");
      if (text.includes("vercel" + ".app")) hits.push(path.relative(root, file));
    }
    expect(hits).toEqual([]);
  });
});
