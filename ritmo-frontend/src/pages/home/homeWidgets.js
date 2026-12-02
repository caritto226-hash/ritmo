// Catálogo de widgets del Inicio (reemplaza constants/dashboardWidgets.js).
// Web (Inicio.dc.html): sizes son los anchos posibles en columnas; tall ocupa dos filas.
// Móvil (Hoy.dc.html): size full (2 columnas), half (1) o tall (1 × 2 filas).

export const HOME_LAYOUT_KEY = (userId) => `ritmo-home-layout-v2-${userId}`;

// "semana" (calendario de la semana) y "eventos" en web son agregados fuera de los mockups
// (aprobados): van al final del catálogo y al inicio del layout por defecto.
export const WEB_WIDGETS = {
  ritmo: { title: "Tu ritmo de hoy", sizes: [1], tall: true, href: "/tasks", openLabel: "Ver agenda" },
  agenda: { title: "Agenda", sizes: [2, 3, 4], href: "/events", openLabel: "Abrir Eventos" },
  pagos: { title: "Pagos y cobros", sizes: [1, 2, 3], href: "/expenses", openLabel: "Ver recurrentes" },
  cal: { title: "Calendario", sizes: [1, 2], href: "/events", openLabel: "Abrir calendario" },
  tareas: { title: "Tareas", sizes: [1, 2], href: "/tasks", openLabel: "Abrir Tareas" },
  habitos: { title: "Hábitos", sizes: [1, 2, 3], href: "/habits", openLabel: "Abrir Hábitos" },
  fin: { title: "Finanzas", sizes: [1, 2], href: "/expenses", openLabel: "Abrir Finanzas" },
  gastos: { title: "Gastos de la semana", sizes: [2, 3], href: "/expenses", openLabel: "Abrir Finanzas" },
  semana: { title: "Semana", sizes: [4], bare: true },
  eventos: { title: "Eventos", sizes: [1, 2], href: "/events", openLabel: "Abrir Eventos" },
};

export const WEB_DEFAULT = [
  { id: "semana", span: 4 },
  { id: "ritmo", span: 1 },
  { id: "agenda", span: 3 },
  { id: "pagos", span: 2 },
  { id: "cal", span: 1 },
  { id: "tareas", span: 1 },
  { id: "eventos", span: 1 },
  { id: "habitos", span: 2 },
  { id: "fin", span: 2 },
];

export const MOBILE_WIDGETS = {
  resumen: { title: "Tu ritmo de hoy", description: "Avance del día y lo que te falta", size: "full", href: "/tasks", openLabel: "Ver agenda" },
  // "Actividad" (ritmo) se quitó: repetía las cifras de "Tu ritmo de hoy" y sus barras por hora
  // necesitan completed_at en la API (docs/pendientes.md #5). Un layout guardado con "ritmo" lo
  // descarta al leerlo (useWidgetLayout ignora los ids que no están en el catálogo).
  eventos: { title: "Eventos", description: "Los que te faltan y el próximo", size: "half", href: "/events", openLabel: "Abrir Eventos" },
  habitos: { title: "Hábitos", description: "Los que te faltan hoy", size: "half", href: "/habits", openLabel: "Abrir Hábitos" },
  tareas: { title: "Tareas", description: "Pendientes y la más urgente", size: "half", href: "/tasks", openLabel: "Abrir Tareas" },
  fin: { title: "Finanzas", description: "Pagos de hoy y vencidos, y tu saldo", size: "half", href: "/expenses", openLabel: "Abrir Finanzas" },
  pagos: { title: "Pagos y cobros", description: "Lo que vence y lo que te deben", size: "full" },
  dia: { title: "Tu día", description: "Línea de tiempo de hoy", size: "full" },
  semana: { title: "Semana", description: "Tus días; elige uno para ver sus tareas y eventos", size: "bare" },
};

// Widgets agregados después de la primera versión: aparecen solos en los layouts ya guardados
// (ver useWidgetLayout). Si alguien los quita, no vuelven.
export const WEB_INTRODUCED = ["semana", "eventos"];
export const MOBILE_INTRODUCED = ["semana"];

export const MOBILE_DEFAULT = ["semana", "resumen", "eventos", "habitos", "tareas", "fin", "pagos", "dia"].map((id) => ({ id }));

// Frases por defecto de "Tu frase de hoy" mientras no exista el journal (docs/pendientes.md #6).
export const DEFAULT_QUOTES = [
  "Pequeños pasos, gran ritmo.",
  "Hoy no tiene que ser perfecto, solo constante.",
  "Lo que repites, te construye.",
  "Respira, organiza y avanza.",
];
