import { NavLink } from "react-router-dom";
import { DESIGN_PREVIEW } from "../designPreview";
import Icon from "../icons/Icon";
import IconButton from "../primitives/IconButton";
import cx from "../cx";
import { MOBILE_TABS } from "./navigation";
import styles from "./MobileShell.module.css";

/**
 * Pantalla móvil (< 760 px) con la barra inferior de 5 pestañas.
 * layout "home" usa los márgenes de Hoy (16) y "default" los del resto (20).
 * contained dibuja la pantalla en un marco fijo (solo para /dev/ui).
 * withFab deja espacio abajo para el Fab: la última fila no queda debajo del "+".
 * fab: el Fab dentro del marco (solo con contained; en la app lo monta MainLayout).
 */
function MobileShell({ layout = "default", contained = false, showTabBar = true, withFab = false, fab = null, children }) {
  const screen = (
    <div className={cx(styles.screen, layout === "home" && styles.home, contained && styles.contained, withFab && styles.withFab)}>
      {children}
      {showTabBar && !contained && <BottomTabBar />}
    </div>
  );

  if (!contained) return screen;
  return (
    <div className={styles.containedFrame}>
      {screen}
      {fab}
      {showTabBar && <BottomTabBar contained />}
    </div>
  );
}

/**
 * Barra superior: menú, espacio y campana (solo con onNotifications, es decir, con
 * FEATURES.notifications). El "+" ya no va aquí: es el Fab (ENTREGA_FASE3 §2).
 * elevated aplica la sombra del botón de menú de Tareas/Eventos/Hábitos.
 */
export function MobileTopBar({ onMenu, hasUnread = null, onNotifications, elevated = false }) {
  const showDot = hasUnread ?? DESIGN_PREVIEW;
  const strokeWidth = elevated ? 2 : 1.8;

  return (
    <div className={styles.topBar}>
      <IconButton icon="menu" label="Menú" size={44} variant={elevated ? "menu" : "muted"} strokeWidth={strokeWidth} onClick={onMenu} />
      <span className={styles.spacer} />
      {onNotifications && (
        <IconButton
          icon="bell"
          label={showDot ? "Notificaciones, hay nuevas" : "Notificaciones"}
          size={44}
          strokeWidth={strokeWidth}
          badge={showDot}
          onClick={onNotifications}
        />
      )}
    </div>
  );
}

// Título móvil: h1 de 30 px, subtítulo y una acción a la derecha.
export function MobilePageTitle({ title, subtitle, action }) {
  return (
    <div className={styles.titleRow}>
      <div className={styles.heading}>
        <h1 className={styles.h1}>{title}</h1>
        {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
      </div>
      {action}
    </div>
  );
}

// Píldora con círculo blanco interno: "Personalizar", "Calendario", "Progreso". Dentro de
// MobilePageTitle, en 360–390 px queda solo el ícono; el texto sigue como nombre accesible.
export function CirclePill({ icon, pressed, children, ...rest }) {
  return (
    <button type="button" aria-pressed={pressed} className={styles.circlePill} {...rest}>
      <span className={styles.circlePillIcon} aria-hidden="true">
        <Icon name={icon} size={17} strokeWidth={1.8} />
      </span>
      <span className={styles.circlePillLabel}>{children}</span>
    </button>
  );
}

export function BottomTabBar({ contained = false }) {
  return (
    <nav aria-label="Principal" className={cx(styles.tabBar, contained && styles.tabBarContained)}>
      {MOBILE_TABS.map((item) => (
        <NavLink key={item.to} to={item.to} className={styles.tab}>
          {({ isActive }) => (
            <>
              <span className={styles.tabIcon}>
                <Icon name={item.tabIcon} size={isActive ? 20 : 22} strokeWidth={isActive ? 2.2 : 2} />
              </span>
              {item.mobileLabel || item.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export default MobileShell;
