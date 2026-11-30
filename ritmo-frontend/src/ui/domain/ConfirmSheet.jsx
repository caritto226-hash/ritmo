import { useState } from "react";
import BottomSheet from "../primitives/BottomSheet";
import PillButton from "../primitives/PillButton";
import styles from "./ConfirmSheet.module.css";

/**
 * Confirmación antes de una acción (sin mockup: hoja del sistema, igual que HabitProgressSheet).
 * question va como título; detail es la línea de contexto ("Tomar agua · lunes 16").
 * onConfirm devuelve true si salió bien y la hoja se cierra; si falla, la hoja sigue abierta para
 * reintentar o cancelar. En web la hoja se muestra como diálogo centrado (BottomSheet).
 */
function ConfirmSheet({ question, detail, confirmLabel = "Sí", cancelLabel = "Cancelar", onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    const ok = await onConfirm();
    if (ok) onClose();
    else setBusy(false);
  }

  return (
    <BottomSheet open onClose={onClose} title={question} busy={busy}>
      <div className={styles.body}>
        {detail && <p className={styles.detail}>{detail}</p>}
        <div className={styles.actions}>
          <PillButton size="cta" variant="primary" block disabled={busy} onClick={confirm}>
            {busy ? "Guardando…" : confirmLabel}
          </PillButton>
          <button type="button" className={styles.textButton} disabled={busy} onClick={onClose}>
            {cancelLabel}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

export default ConfirmSheet;
