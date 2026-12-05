// Ganchos de módulos para correr el código de src/ con node --test, sin Vite:
// - resolve: los imports sin extensión ("../../utils/dates") prueban .js y .jsx, como Vite.
// - load: import.meta.env no existe fuera de Vite; se reemplaza por un entorno de producción
//   (DEV false), así la vista previa de diseño queda apagada en las pruebas.
const EXTENSIONS = [".js", ".jsx"];
const TEST_ENV = '({ DEV: false, PROD: true, MODE: "test", VITE_DESIGN_PREVIEW: "false" })';

export async function resolve(specifier, context, nextResolve) {
  const isRelative = specifier.startsWith("./") || specifier.startsWith("../");
  const hasExtension = /\.[cm]?[jt]sx?$|\.json$/.test(specifier);
  if (!isRelative || hasExtension) return nextResolve(specifier, context);
  for (const extension of EXTENSIONS) {
    try {
      return await nextResolve(`${specifier}${extension}`, context);
    } catch {
      // Prueba la siguiente extensión.
    }
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (!url.includes("/src/") || !/\.jsx?$/.test(url)) return nextLoad(url, context);
  const result = await nextLoad(url, { ...context, format: "module" });
  const source = String(result.source).replaceAll("import.meta.env", TEST_ENV);
  return { ...result, format: "module", source };
}
