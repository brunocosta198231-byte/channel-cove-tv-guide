import { useEffect } from "react";

/** Arrow-key focus movement so the app works with an Android TV remote (D-pad). */
export function useSpatialNav() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (!dir) return;
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.tagName === "INPUT" || active.tagName === "VIDEO") && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return;
      const all = [...document.querySelectorAll<HTMLElement>("button, a[href], input, [tabindex='0']")].filter(
        (el) => !el.hasAttribute("disabled") && el.getAttribute("tabindex") !== "-1" && el.offsetParent !== null,
      );
      if (!active || active === document.body || !all.includes(active)) {
        all[0]?.focus();
        e.preventDefault();
        return;
      }
      const a = active.getBoundingClientRect();
      const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
      const [dx, dy] = dir as [number, number];
      let best: HTMLElement | null = null, bestScore = Infinity;
      for (const el of all) {
        if (el === active) continue;
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay;
        const along = x * dx + y * dy;
        if (along <= 1) continue;
        const across = Math.abs(x * dy - y * dx);
        const score = along + across * 2;
        if (score < bestScore) { bestScore = score; best = el; }
      }
      if (best && dx !== 0) {
        const col = best.closest<HTMLElement>("[data-nav-col]");
        if (col && col !== active.closest("[data-nav-col]")) {
          const current = col.querySelector<HTMLElement>("[data-active='true'], [aria-current='page']");
          if (current && all.includes(current)) best = current;
        }
      }
      if (best) {
        e.preventDefault();
        best.focus();
        best.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
