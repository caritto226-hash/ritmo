import cx from "../cx";
import styles from "./Skeleton.module.css";

/**
 * Bloque gris con la forma de un contenido que se está cargando. width/height en px o cualquier
 * medida CSS; circle lo vuelve un círculo de height × height.
 */
export function SkeletonBlock({ width = "100%", height = 16, radius, circle = false, className }) {
  return (
    <span
      aria-hidden="true"
      className={cx(styles.block, circle && styles.circle, className)}
      style={{ width: circle ? height : width, height, borderRadius: radius }}
    />
  );
}

/**
 * Esqueleto de carga (ENTREGA_FASE3 §2): reemplaza "Cargando tus …". El texto (label) queda solo
 * para lectores de pantalla, en role="status". Sin children dibuja la forma de una lista:
 * título, subtítulo, semana (week) y rows tarjetas. Con children, los bloques que se le pasen.
 */
function Skeleton({ label = "Cargando…", week = true, rows = 2, children, className }) {
  return (
    <div role="status" className={cx(styles.skeleton, className)}>
      <span className={styles.srOnly}>{label}</span>
      {children ?? (
        <>
          <SkeletonBlock width="55%" height={30} radius="var(--radius-box-sm)" />
          <SkeletonBlock width="37%" height={16} />
          {week && (
            <div className={styles.week}>
              {Array.from({ length: 7 }, (_, index) => <SkeletonBlock key={index} circle height={40} />)}
            </div>
          )}
          {Array.from({ length: rows }, (_, index) => (
            <SkeletonBlock key={index} height={64} radius="var(--radius-box-md)" />
          ))}
        </>
      )}
    </div>
  );
}

export default Skeleton;
