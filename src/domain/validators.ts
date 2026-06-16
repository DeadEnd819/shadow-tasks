import {
  CommandInput,
  ValidationResult,
  normalizeCommandGroup,
} from "./commandItem";

export function validateCommandInput(
  name: string,
  cli: string,
  group?: string,
): ValidationResult<CommandInput> {
  const trimmedName = name.trim();
  const trimmedCli = cli.trim();

  if (!trimmedName) {
    return {
      ok: false,
      message: "Название команды не может быть пустым.",
    };
  }

  if (!trimmedCli) {
    return {
      ok: false,
      message: "CLI-команда не может быть пустой.",
    };
  }

  return {
    ok: true,
    value: {
      name: trimmedName,
      cli: trimmedCli,
      group: normalizeCommandGroup(group),
    },
  };
}

export function validateCommandImport(data: unknown): ValidationResult<CommandInput[]> {
  if (!Array.isArray(data)) {
    return {
      ok: false,
      message: "Файл должен содержать массив команд.",
    };
  }

  const commands: CommandInput[] = [];

  for (const [index, item] of data.entries()) {
    if (!item || typeof item !== "object") {
      return {
        ok: false,
        message: `Команда #${index + 1} должна быть объектом.`,
      };
    }

    const rawCommand = item as Partial<Record<keyof CommandInput, unknown>>;

    if (typeof rawCommand.name !== "string") {
      return {
        ok: false,
        message: `У команды #${index + 1} название должно быть строкой.`,
      };
    }

    if (typeof rawCommand.cli !== "string") {
      return {
        ok: false,
        message: `У команды #${index + 1} CLI-команда должна быть строкой.`,
      };
    }

    if (rawCommand.group !== undefined && typeof rawCommand.group !== "string") {
      return {
        ok: false,
        message: `У команды #${index + 1} группа должна быть строкой.`,
      };
    }

    const result = validateCommandInput(
      rawCommand.name,
      rawCommand.cli,
      rawCommand.group,
    );

    if (!result.ok) {
      return {
        ok: false,
        message: `Команда #${index + 1}: ${result.message}`,
      };
    }

    commands.push(result.value);
  }

  return {
    ok: true,
    value: commands,
  };
}
