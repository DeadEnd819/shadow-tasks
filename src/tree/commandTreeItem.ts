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
    this.contextValue = getContextValue(status);
    this.iconPath = getIcon(status);

    this.command = {
      command: "project-commands.execute",
      title: "Execute Command",
      arguments: [this],
    };
  }
}

function getContextValue(status: CommandRunStatus): string {
  switch (status) {
    case "running":
      return "commandRunning";
    case "success":
      return "commandSuccess";
    case "failed":
      return "commandFailed";
    case "idle":
    default:
      return "command";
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
