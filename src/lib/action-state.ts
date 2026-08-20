/**
 * Shared shape for server action results. Kept out of the "use server" module
 * because such files may only export async functions.
 */
export type ActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

export const IDLE: ActionState = { status: "idle", message: "" };
