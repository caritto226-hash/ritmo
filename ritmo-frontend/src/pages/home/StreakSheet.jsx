import { Link } from "react-router-dom";
import BottomSheet from "../../ui/primitives/BottomSheet";
import CheckRow from "../../ui/domain/CheckRow";
import styles from "./StreakSheet.module.css";

const days = (count) => `${count} ${count === 1 ? "día" : "días"}`;

/**
 * Hoja "Tu racha" (se abre con la burbuja "racha" del Inicio): la racha actual y la mejor, en
 * general y por hábito, de GET /habits/stats. La global cuenta los días en que se cumplieron todos
 * los hábitos que aplicaban; hoy sin cumplir no la corta. Fuera del mockup (aprobado).
 * stats: { streak: { current, best }, habits: [{ habitId, streak }] }; habits: GET /habits.
 */
function StreakSheet({ open, stats, habits, onClose }) {
  const names = new Map(habits.map((habit) => [habit.id, habit.name]));
  const perHabit = (stats?.habits || [])
    .filter((entry) => names.has(entry.habitId))
    .sort((a, b) => b.streak.current - a.streak.current);

  return (
    <BottomSheet open={open} onClose={onClose} title="Tu racha" className={styles.sheet}>
      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={styles.value}>{days(stats?.streak.current ?? 0)}</span>
          <span className={styles.caption}>seguidos cumpliendo todos tus hábitos</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.value}>{days(stats?.streak.best ?? 0)}</span>
          <span className={styles.caption}>tu mejor racha</span>
        </div>
      </div>
      <p className={styles.note}>Un día cuenta cuando cumples todos los hábitos que tocan ese día. Hoy no la corta hasta que termine.</p>
      {perHabit.length > 0 && (
        <div className={styles.list}>
          {perHabit.map((entry) => (
            <CheckRow
              key={entry.habitId}
              title={names.get(entry.habitId)}
              meta={`Racha ${days(entry.streak.current)} · mejor ${days(entry.streak.best)}`}
            />
          ))}
        </div>
      )}
      <Link to="/habits" className={styles.open}>Abrir Hábitos</Link>
    </BottomSheet>
  );
}

export default StreakSheet;
