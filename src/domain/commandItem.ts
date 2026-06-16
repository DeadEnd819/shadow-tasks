export interface CommandItem {
  id: string;
  name: string;
  cli: string;
  group?: string;
}

export interface CommandInput {
  name: string;
  cli: string;
  group?: string;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; message: string };

export function createCommandId(): string {
  return Math.random().toString(36).slice(2, 11);
}

export const DEFAULT_COMMAND_GROUP = "Без группы";

export function normalizeCommandGroup(group?: string): string | undefined {
  const trimmedGroup = group?.trim();
  return trimmedGroup || undefined;
}

export function getCommandGroup(command: CommandItem): string {
  return normalizeCommandGroup(command.group) ?? DEFAULT_COMMAND_GROUP;
}
