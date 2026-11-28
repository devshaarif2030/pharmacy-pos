"use client";
import { useState } from "react";
import { adjustStock } from "@/app/(app)/actions";
import { ADJUST_REASONS } from "@/lib/types";
import { ActionForm } from "./ActionForm";
import { btn, input } from "./ui";

export function AdjustBatch({ batchId, batchNo, remaining, expired }: { batchId: string; batchNo: string; remaining: number; expired: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(expired ? "expired" : "damaged");
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className={`text-xs font-medium hover:underline ${expired ? "text-expired" : "text-leaf"}`}>
        {expired ? "Write off" : "Adjust"}
      </button>
    );
  const isCount = reason === "count";
  return (
    <ActionForm action={adjustStock} onOk={() => setOpen(false)} className="min-w-[260px] space-y-2 text-left">
      {(pending) => (
        <>
          <input type="hidden" name="batch_id" value={batchId} />
          <div className="mono text-xs text-muted">{batchNo} · {remaining} left</div>
          <select name="reason" value={reason} onChange={(e) => setReason(e.target.value)} className={input}>
            {ADJUST_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <input name="qty" type="number" min={0} required defaultValue={reason === "expired" ? remaining : undefined}
            placeholder={isCount ? "Counted on shelf" : "Quantity to remove"} className={input} />
          <input name="note" placeholder={reason === "other" ? "Note (required)" : "Note (optional)"} className={input} />
          <div className="flex gap-2">
            <button className={reason === "expired" || reason === "damaged" ? btn.danger : btn.primary} disabled={pending}>{pending ? "Saving…" : "Save"}</button>
            <button type="button" className={btn.ghost} onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </>
      )}
    </ActionForm>
  );
}
