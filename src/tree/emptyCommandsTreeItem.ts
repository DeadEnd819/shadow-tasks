import * as vscode from "vscode";

export class EmptyCommandsTreeItem extends vscode.TreeItem {
  constructor() {
    super("Команд пока нет", vscode.TreeItemCollapsibleState.None);

    this.description = "Нажмите +, чтобы добавить первую команду";
    this.contextValue = "emptyCommands";
    this.iconPath = new vscode.ThemeIcon("info");
  }
}
