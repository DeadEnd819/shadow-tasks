import { CommandInput, ValidationResult } from "./commandItem";

export function validateCommandInput(
  name: string,
  cli: string,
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
    },
  };
}
