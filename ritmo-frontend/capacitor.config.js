/**
 * App móvil de Ritmo para Android: la misma app web (dist/) dentro de una APK.
 *
 * allowMixedContent permite que la app, servida en https://localhost, llame a una API por http://
 * (la API local de desarrollo). Solo se activa al sincronizar con RITMO_ANDROID_DEV=1 (script
 * android:dev); en release queda desactivado y el script android:release se detiene si lo encuentra.
 * El HTTP sin cifrar y el permiso de red local van en el manifiesto de debug, nunca en release.
 *
 * @type {import('@capacitor/cli').CapacitorConfig}
 */
const config = {
  appId: 'com.rojasdev.ritmo',
  appName: 'Ritmo',
  webDir: 'dist',
  android: {
    allowMixedContent: process.env.RITMO_ANDROID_DEV === '1',
  },
  plugins: {
    // Barras del sistema (ENTREGA_FASE3 §7, Android 15+ / targetSdk 36): la app se dibuja de borde
    // a borde y Capacitor escribe el alto real de las barras en --safe-area-inset-* ("css"); la web
    // lo usa con --safe-top / --safe-bottom (tokens.css). index.html ya tiene viewport-fit=cover:
    // la pista evita un salto de diseño al abrir. El color de los íconos lo pone utils/systemBars.js.
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
    },
  },
};

// El CLI de Capacitor carga este archivo con require(). Como el proyecto es "type": "module",
// Node lo trata como módulo ES; con la exportación 'module.exports', require() devuelve la
// configuración directamente (no el módulo con la configuración en "default").
export { config as 'module.exports' };
export default config;
