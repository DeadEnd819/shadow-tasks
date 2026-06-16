import * as vscode from "vscode";
import { CommandItem } from "../domain/commandItem";

export class CommandTreeItem extends vscode.TreeItem {
  constructor(public readonly commandItem: CommandItem) {
    super(commandItem.name, vscode.TreeItemCollapsibleState.None);

    this.tooltip = `Выполняет: ${commandItem.cli}`;
    this.description = commandItem.cli;
    this.contextValue = "command";
    this.iconPath = new vscode.ThemeIcon("terminal");

    this.command = {
      command: "project-commands.execute",
      title: "Execute Command",
      arguments: [this],
    };
  }
}
