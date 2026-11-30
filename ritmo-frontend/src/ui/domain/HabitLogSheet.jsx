import { useState } from "react";
import BottomSheet from "../primitives/BottomSheet";
import PillButton from "../primitives/PillButton";
import styles from "./HabitLogSheet.module.css";

/**
 * Registrar un hábito de cantidad o tiempo desde el Inicio (sin mockup: hoja del sistema, igual que
 * HabitProgressSheet y ConfirmSheet). En lugar de dar la meta por cumplida, pregunta qué se hizo,
 * con las mismas acciones que la tarjeta del módulo de Hábitos:
 * - Cantidad: "+ 1 vaso" (onIncrement), "Cumplí la meta" (onComplete) y "Otra cantidad…" (onAdjust).
 * - Tiempo: "Cumplí la meta" (onComplete) y "Registrar tiempo…" (onAdjust).
 * progress: selectHabitProgress(habit). onIncrement y onComplete devuelven true si salió bien y la
 * hoja se cierra; si fallan, sigue abierta. onAdjust cambia a HabitProgressSheet (lo decide la página).
 * En web la hoja se muestra como diálogo centrado (BottomSheet).
 */
function HabitLogSheet({ name, progress, onIncrement, onComplete, onAdjust, onClose }) {
  const [busy, setBusy] = useState(false);
  const isDuration = progress.type === "duration";
  const unit = progress.unitLabel ? ` ${progress.unitLabel}` : "";
  const goalText = `${progress.goal}${unit}`;
  const oneText = progress.unitOne ? `+ 1 ${progress.unitOne}` : "+ 1";

  async function run(action) {
    setBusy(true);
    const ok = await action();
    if (ok) onClose();
    else setBusy(false);
  }

  return (
    <BottomSheet open onClose={onClose} title={name} busy={busy}>
      <div className={styles.body}>
        <p className={styles.detail}>
          ¿Qué registras hoy? <span className={styles.progress}>Llevas {progress.count} de {goalText}.</span>
        </p>
        <div className={styles.actions}>
          {!isDuration && (
            <PillButton
              size="cta"
              variant="primary"
              block
              disabled={busy}
              onClick={() => run(onIncrement)}
              aria-label={`Sumar ${progress.unitOne ? `un ${progress.unitOne}` : "uno"}: ${name}`}
            >
              {oneText}
            </PillButton>
          )}
          <PillButton
            size="cta"
            variant={isDuration ? "primary" : "secondary"}
            block
            disabled={busy}
            onClick={() => run(onComplete)}
            aria-label={`Cumplí la meta de ${goalText}: ${name}`}
          >
            Cumplí la meta · {goalText}
          </PillButton>
          <PillButton size="cta" variant="secondary" block disabled={busy} onClick={onAdjust}>
            {isDuration ? "Registrar tiempo…" : "Otra cantidad…"}
          </PillButton>
          <button type="button" className={styles.textButton} disabled={busy} onClick={onClose}>
            Cancelar
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

export default HabitLogSheet;
