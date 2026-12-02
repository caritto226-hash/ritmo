import { useEffect, useRef, useState } from "react";

const LONG_PRESS_MS = 350;
const TOUCH_SLOP = 8;
const MOUSE_SLOP = 4;
const EDGE = 72;
const MAX_SCROLL_STEP = 14;

// Primer contenedor con desplazamiento vertical; si no hay, la ventana.
function getScrollParent(element) {
  for (let node = element?.parentElement; node && node !== document.body; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) return node;
  }
  return null;
}

/**
 * Reordenar widgets arrastrando con el mouse o con el dedo (Pointer Events). El arrastre nativo de
 * HTML (draggable) no funciona con el tacto en Android ni en iOS.
 * - Mouse: el arrastre empieza al mover el puntero unos píxeles.
 * - Tacto o lápiz: mantener presionado (350 ms) y arrastrar. Si el dedo se mueve antes, es
 *   desplazamiento de la página y no arrastra.
 * Al pasar sobre otro widget llama onMoveTo(origen, destino) y el orden cambia en vivo. Cerca del
 * borde superior o inferior la página se desplaza sola. Los botones y enlaces del widget (flechas,
 * quitar, ancho) no inician arrastre.
 * Uso: <section {...getItemProps(id)}>; draggingId marca el widget que se arrastra.
 */
export default function usePointerReorder({ enabled, onMoveTo }) {
  const [draggingId, setDraggingId] = useState(null);
  const gesture = useRef(null);
  const onMoveToRef = useRef(onMoveTo);

  useEffect(() => {
    onMoveToRef.current = onMoveTo;
  }, [onMoveTo]);

  // Al salir de Personalizar o desmontar, se cancela un gesto a medias.
  useEffect(() => {
    if (!enabled) gesture.current?.finish();
  }, [enabled]);
  useEffect(() => () => gesture.current?.finish(), []);

  function startGesture(event, id) {
    if (!enabled || gesture.current || event.button !== 0) return;
    if (event.target.closest("button, a, input, select, textarea, label")) return;

    const isMouse = event.pointerType === "mouse";
    const scroller = getScrollParent(event.currentTarget);
    const g = { id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, active: false, lastOver: null, timer: null, frame: null };
    gesture.current = g;

    function checkOver() {
      const over = document.elementFromPoint(g.x, g.y)?.closest("[data-reorder-id]");
      const overId = over?.dataset.reorderId;
      // Sobre sí mismo no hace nada; lastOver evita que dos widgets de distinto tamaño se
      // intercambien una y otra vez mientras el dedo sigue en el mismo lugar.
      if (!overId || overId === g.id || overId === g.lastOver) return;
      g.lastOver = overId;
      onMoveToRef.current(g.id, overId);
    }

    function autoScroll() {
      const top = scroller ? scroller.getBoundingClientRect().top : 0;
      const bottom = scroller ? scroller.getBoundingClientRect().bottom : window.innerHeight;
      let step = 0;
      if (g.y < top + EDGE) step = -MAX_SCROLL_STEP * (1 - Math.max(0, g.y - top) / EDGE);
      else if (g.y > bottom - EDGE) step = MAX_SCROLL_STEP * (1 - Math.max(0, bottom - g.y) / EDGE);
      if (step) {
        if (scroller) scroller.scrollTop += step;
        else window.scrollBy(0, step);
        checkOver();
      }
      g.frame = requestAnimationFrame(autoScroll);
    }

    function activate() {
      g.active = true;
      setDraggingId(id);
      g.frame = requestAnimationFrame(autoScroll);
    }

    function onMove(moveEvent) {
      if (moveEvent.pointerId !== g.pointerId) return;
      g.x = moveEvent.clientX;
      g.y = moveEvent.clientY;
      if (!g.active) {
        const moved = Math.hypot(g.x - g.startX, g.y - g.startY);
        if (isMouse && moved > MOUSE_SLOP) activate();
        else if (!isMouse && moved > TOUCH_SLOP) finish();
        if (!g.active) return;
      }
      checkOver();
    }

    function onEnd(endEvent) {
      if (endEvent.pointerId === g.pointerId) finish();
    }

    // Con el arrastre activo, el dedo no desplaza la página (el listener no puede ser pasivo).
    function onTouchMove(touchEvent) {
      if (g.active) touchEvent.preventDefault();
    }

    function finish() {
      clearTimeout(g.timer);
      cancelAnimationFrame(g.frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      window.removeEventListener("touchmove", onTouchMove);
      if (gesture.current === g) gesture.current = null;
      setDraggingId(null);
    }

    g.finish = finish;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    if (!isMouse) g.timer = setTimeout(activate, LONG_PRESS_MS);
  }

  function getItemProps(id) {
    return {
      "data-reorder-id": id,
      onPointerDown: (event) => startGesture(event, id),
      // Mantener presionado en Android abre el menú contextual o selecciona texto.
      onContextMenu: enabled ? (event) => event.preventDefault() : undefined,
    };
  }

  return { draggingId, getItemProps };
}
