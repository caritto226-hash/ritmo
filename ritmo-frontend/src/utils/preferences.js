// Preferencias del usuario: un solo objeto en localStorage por usuario ("ritmo-prefs-{userId}").
// No hay columna de preferencias en la API (design-handoff/RESPUESTAS_REDISENO.md, E4): duran en
// este navegador. Los valores guardados van en inglés; las etiquetas de Ajustes, en español.

export const DEFAULT_PREFERENCES = {
  theme: "light",
  hideBalance: false,
  // Primer día de las tiras de días, calendarios y comparaciones semanales.
  weekStart: "monday",
  // Desde cuándo un pago recurrente cuenta como pendiente: "reminder" (desde el aviso, 2 días
  // antes en semanales, mensuales y anuales) o "dueDate" (desde el día del pago).
  paymentsVisibleFrom: "reminder",
  // Vista de Tareas y Eventos (ViewToggle): "hours" (por horas) o "stack" (apilada). En Eventos
  // web, Día / Semana es estado de la pantalla, no preferencia (ENTREGA_FASE3 §2).
  tasksView: "hours",
  eventsView: "hours",
};

export const VIEW_OPTIONS = ["hours", "stack"];

const ALLOWED_VALUES = {
  theme: ["light", "dark"],
  hideBalance: [true, false],
  weekStart: ["monday", "sunday"],
  paymentsVisibleFrom: ["reminder", "dueDate"],
  tasksView: VIEW_OPTIONS,
  eventsView: VIEW_OPTIONS,
};

export const preferencesKey = (userId) => `ritmo-prefs-${userId}`;

// Tema del dispositivo: main.jsx lo aplica antes del primer render y lo usan las pantallas sin
// sesión (login, registro). Se mantiene igual al tema del último usuario que lo cambió.
export const DEVICE_THEME_KEY = "ritmo-theme";

// Claves sueltas anteriores a este módulo: se leen una vez para migrarlas al objeto del usuario.
const LEGACY_HIDE_BALANCE_KEY = "ritmo.finance.hideBalance";

export function isValidPreference(name, value) {
  return Object.hasOwn(ALLOWED_VALUES, name) && ALLOWED_VALUES[name].includes(value);
}

// Solo las claves conocidas con valores válidos; lo demás toma el valor por defecto.
function sanitize(saved) {
  const preferences = { ...DEFAULT_PREFERENCES };
  if (saved && typeof saved === "object") {
    Object.keys(DEFAULT_PREFERENCES).forEach((name) => {
      if (isValidPreference(name, saved[name])) preferences[name] = saved[name];
    });
  }
  return preferences;
}

function readItem(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeItem(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Sin almacenamiento (modo privado): la preferencia dura solo esta visita.
  }
}

// Valores sueltos de antes (tema del dispositivo y "ocultar saldo"), para no perder lo guardado.
function readLegacy() {
  return sanitize({
    theme: readItem(DEVICE_THEME_KEY) === "dark" ? "dark" : "light",
    hideBalance: readItem(LEGACY_HIDE_BALANCE_KEY) === "1",
  });
}

/**
 * Preferencias guardadas del usuario. Sin userId (el perfil todavía no llega) o si el usuario aún
 * no tiene objeto guardado, se parte de los valores sueltos anteriores (migración).
 */
export function readPreferences(userId) {
  if (userId === null || userId === undefined) return readLegacy();
  const raw = readItem(preferencesKey(userId));
  if (raw === null) return readLegacy();
  try {
    return sanitize(JSON.parse(raw));
  } catch {
    return readLegacy();
  }
}

// Primera vez de un usuario con este módulo: guarda su objeto con los valores sueltos anteriores,
// para que desde ahí sean suyos (aunque otra cuenta cambie el tema del dispositivo).
export function migratePreferences(userId) {
  if (userId === null || userId === undefined || readItem(preferencesKey(userId)) !== null) return;
  writeItem(preferencesKey(userId), JSON.stringify(readLegacy()));
}

// Guarda el objeto del usuario (si ya se conoce) y el tema del dispositivo.
export function writePreferences(userId, preferences) {
  if (userId !== null && userId !== undefined) {
    writeItem(preferencesKey(userId), JSON.stringify(sanitize(preferences)));
  }
  writeItem(DEVICE_THEME_KEY, preferences.theme);
}
