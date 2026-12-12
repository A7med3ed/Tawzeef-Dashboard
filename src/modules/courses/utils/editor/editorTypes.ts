import type { ConfirmDialogState } from "@/shared/components/feedback/ConfirmDialog";

/** Runs one editor write and reports the given success message. */
export type RunMutation = (run: () => Promise<unknown>, success?: string) => void;
export type AskConfirmation = (dialog: ConfirmDialogState, operation: () => Promise<unknown>) => void;
