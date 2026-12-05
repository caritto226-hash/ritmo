// Rango base de "Tu día" (LollipopTimeline): 7 a. m. a 8 p. m. (Hoy.dc.html).
export const LOLLIPOP_DAY_START = 7;
export const LOLLIPOP_DAY_END = 20;

/**
 * Rango visible de LollipopTimeline: el base, ampliado si una actividad queda fuera, con la misma
 * regla que HorizontalTimeline y VerticalTimeline. pins: [{ hours }]. { start, end } en horas enteras.
 */
export default function getLollipopRange(pins) {
  return {
    start: Math.min(LOLLIPOP_DAY_START, ...pins.map((pin) => Math.floor(pin.hours))),
    end: Math.max(LOLLIPOP_DAY_END, ...pins.map((pin) => Math.ceil(pin.hours))),
  };
}
