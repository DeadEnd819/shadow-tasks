import * as vscode from "vscode";
import { CommandItem } from "../domain/commandItem";
import { CommandRunStatus } from "../domain/commandStatus";

export class CommandTreeItem extends vscode.TreeItem {
  constructor(
    public readonly commandItem: CommandItem,
    status: CommandRunStatus,
  ) {
    super(commandItem.name, vscode.TreeItemCollapsibleState.None);

    this.tooltip = `Выполняет: ${commandItem.cli}`;
    this.description = getDescription(commandItem.cli, status);
    this.contextValue = status === "running" ? "commandRunning" : "command";
    this.iconPath = getIcon(status);

    this.command = {
      command: "project-commands.execute",
      title: "Execute Command",
      arguments: [this],
    };
  }
}

function getDescription(cli: string, status: CommandRunStatus): string {
  if (status === "idle") {
    return cli;
  }

  return `${cli} - ${status}`;
}

function getIcon(status: CommandRunStatus): vscode.ThemeIcon {
  switch (status) {
    case "running":
      return new vscode.ThemeIcon("sync~spin");
    case "success":
      return new vscode.ThemeIcon("check");
    case "failed":
      return new vscode.ThemeIcon("error");
    case "idle":
    default:
      return new vscode.ThemeIcon("terminal");
  }
}
