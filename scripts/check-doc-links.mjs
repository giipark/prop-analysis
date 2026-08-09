import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, extname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const docsRoot = resolve(repoRoot, "docs");

function markdownFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory()
      ? markdownFiles(path)
      : extname(entry.name).toLowerCase() === ".md"
        ? [path]
        : [];
  });
}

function contentOutsideFences(source) {
  let fenced = false;
  return source
    .split(/\r?\n/)
    .map((line) => {
      if (/^\s*```/.test(line)) {
        fenced = !fenced;
        return "";
      }
      return fenced ? "" : line;
    })
    .join("\n");
}

function slugifyHeading(value) {
  return value
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[\*_~]/g, "")
    .toLocaleLowerCase("en-US")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

function headingSlugs(source) {
  const counts = new Map();
  const slugs = new Set();
  for (const line of contentOutsideFences(source).split(/\r?\n/)) {
    const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;
    const base = slugifyHeading(match[2]);
    const count = counts.get(base) ?? 0;
    counts.set(base, count + 1);
    slugs.add(count === 0 ? base : `${base}-${count}`);
  }
  return slugs;
}

function lineNumber(source, offset) {
  return source.slice(0, offset).split(/\r?\n/).length;
}

const files = markdownFiles(docsRoot);
const headingCache = new Map(files.map((file) => [file, headingSlugs(readFileSync(file, "utf8"))]));
const failures = [];
let checkedLinks = 0;

for (const sourceFile of files) {
  const raw = readFileSync(sourceFile, "utf8");
  const source = contentOutsideFences(raw);
  const linkPattern = /!?\[[^\]]*\]\(([^)]+)\)/g;
  for (const match of source.matchAll(linkPattern)) {
    const target = match[1].trim().replace(/^<|>$/g, "");
    if (/^(https?:|mailto:)/i.test(target)) continue;
    checkedLinks += 1;

    const [rawPath, rawFragment = ""] = target.split("#", 2);
    if (/^[A-Za-z]:[\\/]/.test(rawPath) || isAbsolute(rawPath)) {
      failures.push(`${relative(repoRoot, sourceFile)}:${lineNumber(source, match.index)} -> absolute path ${target}`);
      continue;
    }

    let targetFile;
    try {
      targetFile = rawPath ? resolve(dirname(sourceFile), decodeURIComponent(rawPath)) : sourceFile;
    } catch {
      failures.push(`${relative(repoRoot, sourceFile)}:${lineNumber(source, match.index)} -> invalid URI ${target}`);
      continue;
    }

    const docsRelative = relative(docsRoot, targetFile);
    if (docsRelative.startsWith("..") || isAbsolute(docsRelative)) {
      failures.push(`${relative(repoRoot, sourceFile)}:${lineNumber(source, match.index)} -> outside docs ${target}`);
      continue;
    }
    if (!existsSync(targetFile) || !statSync(targetFile).isFile()) {
      failures.push(`${relative(repoRoot, sourceFile)}:${lineNumber(source, match.index)} -> missing file ${target}`);
      continue;
    }

    if (rawFragment) {
      let fragment;
      try {
        fragment = decodeURIComponent(rawFragment).toLocaleLowerCase("en-US");
      } catch {
        failures.push(`${relative(repoRoot, sourceFile)}:${lineNumber(source, match.index)} -> invalid fragment ${target}`);
        continue;
      }
      const targetHeadings = headingCache.get(targetFile) ?? headingSlugs(readFileSync(targetFile, "utf8"));
      if (!targetHeadings.has(fragment)) {
        failures.push(`${relative(repoRoot, sourceFile)}:${lineNumber(source, match.index)} -> missing heading ${target}`);
      }
    }
  }
}

if (failures.length > 0) {
  console.error(`Documentation link check failed (${failures.length}):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Documentation links OK (${files.length} files, ${checkedLinks} local links)`);

