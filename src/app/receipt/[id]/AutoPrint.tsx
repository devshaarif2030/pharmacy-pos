"use client";
import { useEffect } from "react";

export function AutoPrint() {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 300);
    return () => clearTimeout(t);
  }, []);
  return (
    <button onClick={() => window.print()} className="no-print mb-3 w-full rounded-full bg-black py-2 font-sans text-sm text-white">
      Print again
    </button>
  );
}
