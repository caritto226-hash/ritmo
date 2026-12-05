import { DESIGN_PREVIEW } from "../../ui/designPreview";

// Datos de ejemplo de HabitosWeb.dc.html y Habitos.dc.html para lo que la pantalla todavía no
// respalda con la API: el % de los días anteriores en el calendario de la semana móvil y los
// recordatorios cada 3 horas (docs/pendientes.md #10). Las rachas, la semana de cada tarjeta, el
// mapa de constancia y "Esta semana" ya salen de GET /habits/stats y GET /habits/progress.
// Solo existen con VITE_DESIGN_PREVIEW=true en desarrollo; en producción es null.
export const HABITS_PREVIEW = DESIGN_PREVIEW
  ? {
      // Domingo a martes de la semana móvil (Habitos.dc.html).
      mobileWeek: [1, 0.75, 0.5],
      reminders: { meta: "Tomar agua cada 3 horas", times: [7, 10, 13, 16, 19] },
    }
  : null;
