import { access } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const extensions = [".ts", ".tsx", ".js", ".jsx"];

export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    if (error?.code !== "ERR_MODULE_NOT_FOUND" || !specifier.startsWith(".")) throw error;
    const base = path.dirname(fileURLToPath(context.parentURL));
    for (const extension of extensions) {
      const candidate = path.resolve(base, `${specifier}${extension}`);
      try {
        await access(candidate);
        return nextResolve(pathToFileURL(candidate).href, context);
      } catch {
        // tenta a próxima extensão
      }
    }
    throw error;
  }
}
