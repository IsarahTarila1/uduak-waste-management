"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

import type { ActionState } from "@/lib/action-state";

export const labelClass = "block text-xs font-medium text-slate-600";

export const fieldClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

const TONE_CLASS = {
  primary: "bg-emerald-600 text-white hover:bg-emerald-700",
  neutral: "bg-slate-100 text-slate-700 hover:bg-slate-200",
  danger: "bg-white text-rose-600 ring-1 ring-inset ring-rose-200 hover:bg-rose-50",
} as const;

export type Tone = keyof typeof TONE_CLASS;

export function SubmitButton({
  children,
  tone = "primary",
  pendingLabel = "Working…",
  className = "",
}: {
  children: ReactNode;
  tone?: Tone;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${TONE_CLASS[tone]} ${className}`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (state.status === "idle") return null;

  const isError = state.status === "error";
  return (
    <p
      role="status"
      className={`mt-3 rounded-lg px-3 py-2 text-xs ${
        isError ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
      }`}
    >
      {state.message}
    </p>
  );
}
