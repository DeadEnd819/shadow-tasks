import * as vscode from "vscode";

export class CommandGroupTreeItem extends vscode.TreeItem {
  constructor(
    public readonly groupName: string,
    commandCount: number,
  ) {
    super(groupName, vscode.TreeItemCollapsibleState.Expanded);

    this.description = `${commandCount}`;
    this.contextValue = "commandGroup";
    this.iconPath = new vscode.ThemeIcon("folder");
  }
}
