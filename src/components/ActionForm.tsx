"use client";
import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/app/(app)/actions";
import { Notice } from "./ui";

type Props = {
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  children: React.ReactNode | ((pending: boolean) => React.ReactNode);
  className?: string;
  resetOnOk?: boolean;
  onOk?: () => void;
};

export function ActionForm({ action, children, className, resetOnOk = true, onOk }: Props) {
  const [state, run, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) {
      if (resetOnOk) ref.current?.reset();
      onOk?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.at]);
  return (
    <form ref={ref} action={run} className={className}>
      {typeof children === "function" ? children(pending) : children}
      {(state.ok || state.error) && (
        <div className="mt-4" key={state.at}>
          <Notice tone={state.ok ? "ok" : "error"}>{state.ok ?? state.error}</Notice>
        </div>
      )}
    </form>
  );
}
