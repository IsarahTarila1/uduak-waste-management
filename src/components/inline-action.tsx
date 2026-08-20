"use client";

import { useActionState } from "react";

import { IDLE, type ActionState } from "@/lib/action-state";
import { SubmitButton, type Tone } from "./form-bits";

type ServerAction = (state: ActionState, formData: FormData) => Promise<ActionState>;

/**
 * A one-button form for row-level actions ("Request pickup", "Mark collected").
 * Errors surface next to the button rather than blowing up the page.
 */
export function InlineAction({
  action,
  fields = {},
  label,
  tone = "neutral",
  pendingLabel,
}: {
  action: ServerAction;
  fields?: Record<string, string>;
  label: string;
  tone?: Tone;
  pendingLabel?: string;
}) {
  const [state, formAction] = useActionState(action, IDLE);

  return (
    <form action={formAction} className="inline-flex flex-col items-start gap-1">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <SubmitButton tone={tone} pendingLabel={pendingLabel ?? "…"} className="whitespace-nowrap">
        {label}
      </SubmitButton>
      {state.status === "error" ? (
        <span className="max-w-56 text-xs text-rose-600">{state.message}</span>
      ) : null}
    </form>
  );
}
