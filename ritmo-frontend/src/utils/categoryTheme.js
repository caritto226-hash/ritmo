import { LEGACY_CATEGORY_COLORS } from "../constants/categoryColors";

/**
 * Cambia, en una respuesta de la API, los colores con que el backend crea las categorías por
 * defecto por su equivalente del tema (LEGACY_CATEGORY_COLORS). Recorre objetos y listas y solo
 * toca las propiedades "color" cuyo valor está en ese mapa, así que no afecta otros datos.
 * Devuelve la misma estructura (copiando solo lo que cambia).
 */
export function themeCategoryColors(value) {
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map((item) => {
      const themed = themeCategoryColors(item);
      if (themed !== item) changed = true;
      return themed;
    });
    return changed ? next : value;
  }
  if (!value || typeof value !== "object") return value;

  let next = value;
  for (const [key, item] of Object.entries(value)) {
    let themed = item;
    if (key === "color" && typeof item === "string") themed = LEGACY_CATEGORY_COLORS[item.toUpperCase()] ?? item;
    else if (item && typeof item === "object") themed = themeCategoryColors(item);
    if (themed !== item) {
      if (next === value) next = { ...value };
      next[key] = themed;
    }
  }
  return next;
}
