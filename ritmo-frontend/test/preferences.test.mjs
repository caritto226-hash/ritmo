// Fase 1 · Parte 2: preferencias por usuario (lectura, migración de claves sueltas, escritura y
// valores inválidos), con un localStorage en memoria.
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};

const { readPreferences, writePreferences, migratePreferences, isValidPreference, DEFAULT_PREFERENCES } = await import("../src/utils/preferences.js");

// Sin nada guardado: valores por defecto.
assert.deepEqual(readPreferences(7), DEFAULT_PREFERENCES);

// Valores sueltos anteriores (tema oscuro, saldo oculto): se respetan y se migran al usuario.
store.set("ritmo-theme", "dark");
store.set("ritmo.finance.hideBalance", "1");
assert.deepEqual(readPreferences(null), { ...DEFAULT_PREFERENCES, theme: "dark", hideBalance: true });
assert.deepEqual(readPreferences(7), { ...DEFAULT_PREFERENCES, theme: "dark", hideBalance: true });
migratePreferences(7);
assert.deepEqual(JSON.parse(store.get("ritmo-prefs-7")), { ...DEFAULT_PREFERENCES, theme: "dark", hideBalance: true });

// Guardar: objeto del usuario y tema del dispositivo.
writePreferences(7, { ...readPreferences(7), theme: "light", weekStart: "sunday", paymentsVisibleFrom: "dueDate" });
assert.deepEqual(readPreferences(7), {
  theme: "light", hideBalance: true, weekStart: "sunday", paymentsVisibleFrom: "dueDate", tasksView: "hours", eventsView: "hours",
});
assert.equal(store.get("ritmo-theme"), "light");

// Otra cuenta en el mismo navegador no pisa las del usuario 7; la migración no reescribe.
migratePreferences(8);
writePreferences(8, { ...readPreferences(8), theme: "dark" });
assert.equal(readPreferences(7).theme, "light");
migratePreferences(7);
assert.equal(readPreferences(7).weekStart, "sunday");

// Valores dañados o desconocidos: se ignoran.
store.set("ritmo-prefs-9", JSON.stringify({ weekStart: "friday", theme: "dark", extra: 1 }));
assert.deepEqual(readPreferences(9), { ...DEFAULT_PREFERENCES, theme: "dark" });
store.set("ritmo-prefs-10", "{no es json");
assert.equal(readPreferences(10).weekStart, "monday");
assert.equal(isValidPreference("weekStart", "sunday"), true);
assert.equal(isValidPreference("weekStart", "tuesday"), false);
assert.equal(isValidPreference("unknown", "x"), false);

// Fase 3 · Parte A: vista de Tareas y Eventos (ViewToggle). Por defecto "hours"; solo hours/stack.
assert.equal(DEFAULT_PREFERENCES.tasksView, "hours");
assert.equal(DEFAULT_PREFERENCES.eventsView, "hours");
writePreferences(11, { ...readPreferences(11), tasksView: "stack" });
assert.equal(readPreferences(11).tasksView, "stack");
assert.equal(readPreferences(11).eventsView, "hours");
assert.equal(isValidPreference("eventsView", "stack"), true);
assert.equal(isValidPreference("eventsView", "week"), false);
store.set("ritmo-prefs-12", JSON.stringify({ tasksView: "day", eventsView: "stack" }));
assert.deepEqual(readPreferences(12), { ...DEFAULT_PREFERENCES, eventsView: "stack" });
