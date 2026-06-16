import * as vscode from "vscode";
import {
  CommandInput,
  CommandItem,
  createCommandId,
  normalizeCommandGroup,
} from "../domain/commandItem";

export class CommandsRepository {
  private commands: CommandItem[] = [];
  private currentStorageKey: string | undefined;
  private workspaceUri: vscode.Uri | undefined;

  constructor(private readonly context: vscode.ExtensionContext) {}

  static createStorageKey(uri: vscode.Uri): string {
    return `projectCommands_${encodeURIComponent(uri.fsPath)}`;
  }

  getWorkspaceUri(): vscode.Uri | undefined {
    return this.workspaceUri;
  }

  getCurrentStorageKey(): string | undefined {
    return this.currentStorageKey;
  }

  getCommands(): CommandItem[] {
    return [...this.commands];
  }

  setWorkspaceUri(uri: vscode.Uri | undefined): void {
    this.workspaceUri = uri;

    if (uri) {
      this.currentStorageKey = CommandsRepository.createStorageKey(uri);
      this.loadCommands();
    } else {
      this.currentStorageKey = undefined;
      this.commands = [];
    }
  }

  addCommand(input: CommandInput): CommandItem {
    const newCommand: CommandItem = {
      id: createCommandId(),
      name: input.name,
      cli: input.cli,
      group: normalizeCommandGroup(input.group),
    };

    this.commands.push(newCommand);
    this.saveCommands();

    return newCommand;
  }

  updateCommand(id: string, input: CommandInput): boolean {
    const index = this.commands.findIndex((command) => command.id === id);

    if (index === -1) {
      return false;
    }

    this.commands[index] = {
      ...this.commands[index],
      name: input.name,
      cli: input.cli,
      group: normalizeCommandGroup(input.group),
    };
    this.saveCommands();

    return true;
  }

  importCommands(inputs: CommandInput[]): number {
    const importedCommands = inputs.map((input) => ({
      id: createCommandId(),
      name: input.name,
      cli: input.cli,
      group: normalizeCommandGroup(input.group),
    }));

    this.commands.push(...importedCommands);
    this.saveCommands();

    return importedCommands.length;
  }

  deleteCommand(id: string): void {
    this.commands = this.commands.filter((command) => command.id !== id);
    this.saveCommands();
  }

  private loadCommands(): void {
    if (!this.currentStorageKey) {
      return;
    }

    this.commands = this.context.globalState.get<CommandItem[]>(
      this.currentStorageKey,
      [],
    );
  }

  private async saveCommands(): Promise<void> {
    if (!this.currentStorageKey) {
      return;
    }

    try {
      await this.context.globalState.update(
        this.currentStorageKey,
        this.commands,
      );
    } catch (error) {
      vscode.window.showErrorMessage(`Ошибка сохранения команд: ${error}`);
    }
  }
}
