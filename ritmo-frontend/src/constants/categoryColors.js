// Paleta pastel del rediseño, según el diseño de las pantallas. No son estilos: son los valores
// que se guardan en la columna categories.color, por eso viven aquí y no en tokens.css.
const categoryColors = [
  "#EAF98F", "#F1F9C4", "#B9DECD", "#DDEFE6", "#D6F2E0",
  "#8ED0CD", "#D6EEEC", "#DCE0EB", "#E3E6EE", "#E4DEFB",
  "#EAE4FD", "#D6ECFB", "#FCE5D6", "#FBE3E4", "#ECEDEF",
];

export const DEFAULT_CATEGORY_COLOR = "#DCE0EB";

/**
 * Colores con que el backend crea las categorías por defecto (categories.repository.js) → su
 * equivalente del tema. La API los sigue guardando así (docs/pendientes.md #13); el frontend los
 * muestra con estos pasteles (ver utils/categoryTheme.js). Si se edita y guarda la categoría, se
 * guarda el color nuevo.
 */
export const LEGACY_CATEGORY_COLORS = {
  "#2E7D32": "#B9DECD", // Ingresos · Salud y bienestar → menta
  "#1565C0": "#D6ECFB", // Vivienda y servicios · Secundarias · Crecimiento → cielo
  "#EF6C00": "#FCE5D6", // Alimentación · Administrativo → durazno
  "#596579": "#DCE0EB", // Transporte → gris lavanda
  "#4A9CD6": "#8ED0CD", // Salud y cuidado personal → teal
  "#6D4C41": "#D6EEEC", // Educación · Mantenimiento → teal suave
  "#D35A9A": "#FBE3E4", // Compras y ocio → rosa
  "#7558C7": "#EAE4FD", // Ahorro → lila
  "#C62828": "#A99EC7", // Deudas y créditos · Top 3 del día → lavanda del tema
  "#F9A825": "#F1F9C4", // Gastos Hormiga → amarillo pálido
  "#00897B": "#DDEFE6", // Cuentas por cobrar → menta suave
};

export default categoryColors;
