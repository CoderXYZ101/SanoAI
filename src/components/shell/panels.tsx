"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export interface Panel {
  width: number;
  hidden: boolean;
  setWidth: (w: number) => void;
  setHidden: (h: boolean) => void;
  reset: () => void;
}

/** A side panel whose width and visibility are remembered on this device. */
export function usePanel(key: string, initial: number, fit: (w: number) => number): Panel {
  const [state, setState] = useState({ width: initial, hidden: false });
  const storage = `sano.panel.${key}`;
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(storage) ?? "null") as { width?: number; hidden?: boolean } | null;
      if (saved) setState({ width: fit(Number(saved.width) || initial), hidden: saved.hidden === true });
    } catch {
      /* private mode or a damaged value: keep the defaults */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const change = useCallback(
    (patch: Partial<{ width: number; hidden: boolean }>) =>
      setState((old) => {
        const next = { ...old, ...patch };
        try {
          window.localStorage.setItem(storage, JSON.stringify(next));
        } catch {
          /* not remembered, still applied */
        }
        return next;
      }),
    [storage],
  );
  return { ...state, setWidth: (w) => change({ width: fit(w) }), setHidden: (hidden) => change({ hidden }), reset: () => change({ width: initial }) };
}

/** Drag (or use the arrow keys) to make a panel thinner or wider. Double-click restores the normal width. */
export function ResizeHandle({ panel, label }: { panel: Panel; label: string }) {
  const start = useRef<{ x: number; width: number } | null>(null);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={panel.width}
      tabIndex={0}
      title="Drag to resize · double-click to reset"
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { x: e.clientX, width: panel.width };
      }}
      onPointerMove={(e) => start.current && panel.setWidth(start.current.width + e.clientX - start.current.x)}
      onPointerUp={() => (start.current = null)}
      onPointerCancel={() => (start.current = null)}
      onDoubleClick={panel.reset}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        // big enough a step to cross between the icon rail and the full menu
        panel.setWidth(panel.width + (e.key === "ArrowRight" ? 1 : -1) * (panel.width < 200 ? 100 : 24));
      }}
      className="group absolute inset-y-0 -right-1 z-10 hidden w-2 cursor-col-resize touch-none md:block"
    >
      <span className="mx-auto block h-full w-0.5 bg-transparent transition group-hover:bg-sano-400 group-focus-visible:bg-sano-400" />
      <span className="absolute left-1/2 top-1/2 h-10 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-navy-300/60 transition group-hover:bg-sano-400" />
    </div>
  );
}
