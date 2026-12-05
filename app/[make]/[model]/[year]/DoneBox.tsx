"use client";

// "Mark as done" checkbox. Saved only in this browser (no account), and the page works without it.

import { useEffect, useState } from "react";

const key = (id: string) => `tuunup:done:${id}`;

export default function DoneBox({ id, label }: { id: string; label: string }) {
  const [done, setDone] = useState(false);

  useEffect(() => {
    let saved = false;
    try { saved = localStorage.getItem(key(id)) === "1"; } catch { /* private mode: start unchecked */ }
    // Reading browser storage has to wait until the page is on screen; this is that one-time sync.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDone(saved);
  }, [id]);

  useEffect(() => {
    document.getElementById(`issue-${id}`)?.classList.toggle("done", done);
  }, [id, done]);

  function toggle(next: boolean) {
    setDone(next);
    try { if (next) localStorage.setItem(key(id), "1"); else localStorage.removeItem(key(id)); } catch { /* not saved, still works */ }
  }

  return (
    <label className="checkhit">
      <input type="checkbox" className="check" checked={done} onChange={(e) => toggle(e.target.checked)} aria-label={`Mark "${label}" as done`} />
    </label>
  );
}
