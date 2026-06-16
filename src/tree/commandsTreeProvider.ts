import * as vscode from "vscode";
import { validateCommandInput } from "../domain/validators";
import { CommandsRepository } from "../storage/commandsRepository";
import { TaskRunner } from "../tasks/taskRunner";
import { CommandTreeItem } from "./commandTreeItem";

export class CommandsTreeProvider implements vscode.TreeDataProvider<CommandTreeItem> {
  private _onDidChangeTreeData: vscode.EventEmitter<
    CommandTreeItem | undefined | null | void
  > = new vscode.EventEmitter<CommandTreeItem | undefined | null | void>();
  readonly onDidChangeTreeData: vscode.Event<
    CommandTreeItem | undefined | null | void
  > = this._onDidChangeTreeData.event;

  constructor(
    private readonly repository: CommandsRepository,
    private readonly taskRunner: TaskRunner,
  ) {
    this.taskRunner.onDidChangeStatus(() => {
      this.refresh();
    });
  }

  getTreeItem(element: CommandTreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(_element?: CommandTreeItem): Thenable<CommandTreeItem[]> {
    return Promise.resolve(
      this.repository.getCommands().map((command) =>
        new CommandTreeItem(command, this.taskRunner.getCommandStatus(command.id)),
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

  addCommand(name: string, cli: string): boolean {
    const result = validateCommandInput(name, cli);

    if (!result.ok) {
      vscode.window.showErrorMessage(result.message);
      return false;
    }

    this.repository.addCommand(result.value);
    this.refresh();

    return true;
  }

  updateCommand(id: string, newName: string, newCli: string): boolean {
    const result = validateCommandInput(newName, newCli);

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

  deleteCommand(id: string): void {
    this.repository.deleteCommand(id);
    this.refresh();
  }

  executeCommand(cli: string, name?: string, commandId?: string): Promise<boolean> {
    return this.taskRunner.executeCommand(
      cli,
      name,
      commandId,
      this.repository.getWorkspaceUri(),
    );
  }

  stopCommand(commandId: string): boolean {
    return this.taskRunner.stopCommand(commandId);
  }
}
