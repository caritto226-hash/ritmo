// Barras del sistema en el APK (ENTREGA_FASE3 §7). Capacitor 8 dibuja la app de borde a borde y
// los íconos de la barra de estado siguen el tema del TELÉFONO; con el tema propio de Ritmo se
// verían oscuros sobre fondo oscuro. Esto los pone claros con el tema oscuro y oscuros con el
// claro. En el navegador no hace nada.
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";

export function syncSystemBars(theme) {
  if (!Capacitor.isNativePlatform()) return;
  // Dark = íconos claros (para fondo oscuro); Light = íconos oscuros.
  SystemBars.setStyle({ style: theme === "dark" ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {
    // Sin el plugin (APK viejo) la barra queda como la deja Android.
  });
}
