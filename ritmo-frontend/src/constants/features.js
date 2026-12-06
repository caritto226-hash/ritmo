// Funciones sin respaldo todavía (antes avisaban "Próximamente"). Apagadas, no se muestran en la
// interfaz; para volver a activar una basta con poner su bandera en true (vuelve el aviso
// "Próximamente" hasta que exista la función real).
export const FEATURES = {
  search: false, // Botón Buscar (Inicio y Tareas web)
  notifications: false, // Campana (barra web y móvil)
  journal: false, // "Mi journal" (rail del Inicio y de Hábitos)
  meetings: false, // "Reuniones" (rail de Eventos)
  places: false, // "Lugares" (rail de Eventos)
  reports: false, // "Reportes" (rail de Finanzas)
  habitStats: false, // "Estadísticas" (Hábitos web) / "Progreso" (Hábitos móvil)
  editQuotes: false, // Lápiz "Editar mis frases" (Tu ritmo, Inicio web)
  eventReminder: false, // Fila "Recordatorio —" del detalle de evento
  taskDeltas: false, // Deltas "—" de las cifras del encabezado de Tareas web
  eventDeltas: false, // Delta "—" de "Esta semana" en el encabezado de Eventos web
  // Pantalla /calendar (ENTREGA_FASE3 3.9 y 4.7, versión reducida: Mes y Día): píldora
  // "Calendario" de Tareas y Eventos móvil, widget Calendario del Inicio web y "Calendario" del
  // menú y del rail web.
  calendar: true,
};

// Ítem de rail solo si su bandera está activa: ...whenEnabled(FEATURES.journal, { ... }).
export function whenEnabled(enabled, item) {
  return enabled ? [item] : [];
}
