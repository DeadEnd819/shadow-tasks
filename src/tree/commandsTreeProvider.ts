import * as vscode from "vscode";
import { CommandInput, CommandItem, getCommandGroup } from "../domain/commandItem";
import { validateCommandInput } from "../domain/validators";
import { CommandsRepository } from "../storage/commandsRepository";
import { TaskRunner } from "../tasks/taskRunner";
import { CommandGroupTreeItem } from "./commandGroupTreeItem";
import { CommandTreeItem } from "./commandTreeItem";
import { EmptyCommandsTreeItem } from "./emptyCommandsTreeItem";

export type CommandsTreeElement =
  | CommandGroupTreeItem
  | CommandTreeItem
  | EmptyCommandsTreeItem;

export class CommandsTreeProvider
  implements vscode.TreeDataProvider<CommandsTreeElement>, vscode.Disposable {
  private _onDidChangeTreeData: vscode.EventEmitter<
    CommandsTreeElement | undefined | null | void
  > = new vscode.EventEmitter<CommandsTreeElement | undefined | null | void>();
  readonly onDidChangeTreeData: vscode.Event<
    CommandsTreeElement | undefined | null | void
  > = this._onDidChangeTreeData.event;
  private readonly statusDisposable: vscode.Disposable;

  constructor(
    private readonly repository: CommandsRepository,
    private readonly taskRunner: TaskRunner,
  ) {
    this.statusDisposable = this.taskRunner.onDidChangeStatus(() => {
      this.refresh();
    });
  }

  getTreeItem(element: CommandsTreeElement): vscode.TreeItem {
    return element;
  }

  getChildren(element?: CommandsTreeElement): Thenable<CommandsTreeElement[]> {
    const commands = this.repository.getCommands();

    if (!element && commands.length === 0) {
      return Promise.resolve([new EmptyCommandsTreeItem()]);
    }

    if (element instanceof CommandGroupTreeItem) {
      return Promise.resolve(
        commands
          .filter((command) => getCommandGroup(command) === element.groupName)
          .map((command) => this.createCommandTreeItem(command)),
      );
    }

    const groups = new Map<string, number>();

    for (const command of commands) {
      const groupName = getCommandGroup(command);
      groups.set(groupName, (groups.get(groupName) ?? 0) + 1);
    }

    return Promise.resolve(
      [...groups.entries()]
        .sort(([firstGroup], [secondGroup]) =>
          firstGroup.localeCompare(secondGroup),
        )
        .map(([groupName, commandCount]) =>
          new CommandGroupTreeItem(groupName, commandCount),
        ),
    );
  }

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  setWorkspaceUri(uri: vscode.Uri | undefined): void {
    this.repository.setWorkspaceUri(uri);
    this.refresh();
  }

  getCommands(): CommandItem[] {
    return this.repository.getCommands();
  }

  addCommand(name: string, cli: string, group?: string): boolean {
    const result = validateCommandInput(name, cli, group);

    if (!result.ok) {
      vscode.window.showErrorMessage(result.message);
      return false;
    }

    this.repository.addCommand(result.value);
    this.refresh();

    return true;
  }

  updateCommand(
    id: string,
    newName: string,
    newCli: string,
    newGroup?: string,
  ): boolean {
    const result = validateCommandInput(newName, newCli, newGroup);

    if (!result.ok) {
      vscode.window.showErrorMessage(result.message);
      return false;
    }

    const updated = this.repository.updateCommand(id, result.value);

    if (updated) {
      this.refresh();
    }

    return updated;
  }

  updateCommandGroup(id: string, newGroup?: string): boolean {
    const command = this.repository
      .getCommands()
      .find((commandItem) => commandItem.id === id);

    if (!command) {
      return false;
    }

    return this.updateCommand(command.id, command.name, command.cli, newGroup);
  }

  deleteCommand(id: string): void {
    this.repository.deleteCommand(id);
    this.refresh();
  }

  clearGroup(groupName: string): number {
    const updatedCount = this.repository.clearGroup(groupName);

    if (updatedCount > 0) {
      this.refresh();
    }

    return updatedCount;
  }

  deleteGroupWithCommands(groupName: string): number {
    const deletedCount = this.repository.deleteGroupWithCommands(groupName);

    if (deletedCount > 0) {
      this.refresh();
    }

    return deletedCount;
  }

  importCommands(commands: CommandInput[]): number {
    const importedCount = this.repository.importCommands(commands);
    this.refresh();

    return importedCount;
  }

  executeCommand(cli: string, name?: string, commandId?: string): Promise<boolean> {
    return this.taskRunner.executeCommand(
      cli,
      name,
      commandId,
      this.repository.getWorkspaceUri(),
    );
  }

  restartCommand(command: CommandItem): Promise<boolean> {
    if (this.taskRunner.hasActiveExecutions(command.id)) {
      this.taskRunner.stopCommand(command.id);
    }

    return this.executeCommand(command.cli, command.name, command.id);
  }

  stopCommand(commandId: string): boolean {
    return this.taskRunner.stopCommand(commandId);
  }

  dispose(): void {
    this.statusDisposable.dispose();
    this._onDidChangeTreeData.dispose();
  }

  private createCommandTreeItem(command: CommandItem): CommandTreeItem {
    return new CommandTreeItem(
      command,
      this.taskRunner.getCommandStatus(command.id),
    );
  }
}
