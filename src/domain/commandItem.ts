export interface CommandItem {
  id: string;
  name: string;
  cli: string;
}

export interface CommandInput {
  name: string;
  cli: string;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; message: string };

export function createCommandId(): string {
  return Math.random().toString(36).slice(2, 11);
}
