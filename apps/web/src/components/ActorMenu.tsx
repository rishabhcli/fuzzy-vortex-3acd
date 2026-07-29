"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export function ActorMenu({ actorId }: { actorId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  async function signOut() {
    await api.logout();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="actor-menu" ref={ref}>
      <button
        type="button"
        className="actor-menu-trigger"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {actorId}
        <span aria-hidden style={{ fontSize: 10 }}>
          {open ? "▲" : "▼"}
        </span>
      </button>
      {open ? (
        <div className="actor-menu-dropdown" role="menu">
          <button type="button" role="menuitem" onClick={signOut}>
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
