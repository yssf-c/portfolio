import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Lets `node --test` import the route handlers directly. Importing this file
// registers the hooks.
const REPO_ROOT = resolvePath(import.meta.dirname, "..");

// Resolve Next.js extensionless imports, relative extensionless TS imports,
// and `@/` path aliases when running route handlers directly under `node --test`.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") {
      return nextResolve("next/server.js", context);
    }
    if (specifier.startsWith("@/")) {
      const base = resolvePath(REPO_ROOT, specifier.slice(2));
      for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}.js`]) {
        if (existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:") &&
      !context.parentURL.includes("/node_modules/")
    ) {
      const base = resolvePath(dirname(fileURLToPath(context.parentURL)), specifier);
      if (!existsSync(base)) {
        for (const ext of [".ts", ".tsx", ".js", ".mjs"]) {
          if (existsSync(`${base}${ext}`)) {
            return nextResolve(pathToFileURL(`${base}${ext}`).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});
