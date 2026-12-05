import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_PREFERENCES,
  isValidPreference,
  migratePreferences,
  readPreferences,
  writePreferences,
} from "../utils/preferences";

/**
 * Preferencias del usuario (utils/preferences.js): tema, ocultar saldo, inicio de semana y desde
 * cuándo se muestran los pagos pendientes. MainLayout crea el almacén con usePreferencesStore y lo
 * comparte con PreferencesContext; las páginas lo leen con usePreferences().
 */
export const PreferencesContext = createContext(null);

const FALLBACK = { preferences: DEFAULT_PREFERENCES, setPreference: () => {} };

// { preferences, setPreference(name, value) }. Fuera del shell (/dev/ui) devuelve los valores por defecto.
export default function usePreferences() {
  return useContext(PreferencesContext) ?? FALLBACK;
}

/**
 * Almacén de preferencias de userId (null mientras llega el perfil: se usan los valores sueltos
 * anteriores). Al conocerse el usuario se cargan las suyas; cada cambio se guarda al instante.
 */
export function usePreferencesStore(userId) {
  const [state, setState] = useState(() => ({ userId, preferences: readPreferences(userId) }));

  // Cambió el usuario (llegó el perfil o es otra cuenta): se cargan sus preferencias.
  let current = state;
  if (state.userId !== userId) {
    current = { userId, preferences: readPreferences(userId) };
    setState(current);
  }

  useEffect(() => {
    migratePreferences(userId);
  }, [userId]);

  const setPreference = useCallback((name, value) => {
    if (!isValidPreference(name, value)) return;
    setState((previous) => {
      const preferences = { ...previous.preferences, [name]: value };
      writePreferences(previous.userId, preferences);
      return { ...previous, preferences };
    });
  }, []);

  const { preferences } = current;
  return useMemo(() => ({ preferences, setPreference }), [preferences, setPreference]);
}
