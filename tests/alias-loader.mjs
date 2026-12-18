import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const EXTENSIONS = [".ts", ".tsx", ".js", ".mjs", ".cjs", ".json"];

function isFile(candidate) {
  return existsSync(candidate) && statSync(candidate).isFile();
}

/** Relative imports in this repo often omit the extension. Node ESM does not. */
function resolveExtensionless(target) {
  for (const ext of EXTENSIONS) {
    const file = `${target}${ext}`;
    if (isFile(file)) return file;
  }
  if (existsSync(target) && statSync(target).isDirectory()) {
    for (const ext of EXTENSIONS) {
      const file = path.join(target, `index${ext}`);
      if (isFile(file)) return file;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const base = path.join(root, "src", specifier.slice(2));
    const file = [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.mjs`].find(
      (candidate) => isFile(candidate),
    );
    if (file) {
      return nextResolve(pathToFileURL(file).href, context);
    }
  }
  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL?.startsWith("file:")
  ) {
    const parentPath = fileURLToPath(context.parentURL);
    const target = path.resolve(path.dirname(parentPath), specifier);
    if (!isFile(target)) {
      const file = resolveExtensionless(target);
      if (file) return nextResolve(pathToFileURL(file).href, context);
    }
  }
  if (specifier === "next/server") {
    return nextResolve("next/server.js", context);
  }
  return nextResolve(specifier, context);
}
