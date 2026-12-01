import { useEffect, useRef } from "react";

// Overlays (detail, player) are not URLs, so the Android/browser Back button would leave the page.
// Each open overlay pushes a history entry; Back pops only the top overlay.
const stack: { close: () => void }[] = [];
let skip = 0;
let listening = false;

function onPop() {
  if (skip > 0) { skip--; return; }
  stack[stack.length - 1]?.close();
}

export function useBackClose(onClose: () => void) {
  const cb = useRef(onClose);
  cb.current = onClose;
  useEffect(() => {
    if (!listening) { window.addEventListener("popstate", onPop); listening = true; }
    const entry = { close: () => { closedByBack = true; cb.current(); } };
    let closedByBack = false;
    stack.push(entry);
    window.history.pushState(window.history.state, "");
    return () => {
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
      if (!closedByBack) { skip++; window.history.back(); }
    };
  }, []);
}
