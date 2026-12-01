import { useEffect } from "react";

/** Arrow-key focus movement so the app works with an Android TV remote (D-pad). */
export function useSpatialNav() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (!dir) return;
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.tagName === "INPUT" || active.tagName === "VIDEO") && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return;
      const traps = document.querySelectorAll<HTMLElement>("[data-nav-trap]");
      const scope: ParentNode = traps[traps.length - 1] ?? document;
      const all = [...scope.querySelectorAll<HTMLElement>("button, a[href], input, [tabindex='0']")].filter(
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
      const pick = (pool: HTMLElement[]) => {
        let best: HTMLElement | null = null, bestScore = Infinity;
        for (const el of pool) {
          if (el === active) continue;
          const r = el.getBoundingClientRect();
          const x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay;
          const along = x * dx + y * dy;
          if (along <= 1) continue;
          const across = Math.abs(x * dy - y * dx);
          const score = along + across * 2;
          if (score < bestScore) { bestScore = score; best = el; }
        }
        return best;
      };
      const columns = all.filter((el) => el.closest("[data-nav-col]"));
      // Horizontal moves jump between columns only: the search box must never steal the step to the channel list.
      // Inside a poster grid, left/right move between posters first; only the grid's edge leaves for the categories.
      const grid = active.closest("[data-nav-grid]");
      const inGrid = grid && dx !== 0 ? pick(all.filter((el) => grid.contains(el))) : null;
      let best = inGrid ?? (dx !== 0 ? pick(columns) ?? pick(all) : pick(all));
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
