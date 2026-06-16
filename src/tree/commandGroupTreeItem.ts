import * as vscode from "vscode";
import { DEFAULT_COMMAND_GROUP } from "../domain/commandItem";

export class CommandGroupTreeItem extends vscode.TreeItem {
  constructor(
    public readonly groupName: string,
    commandCount: number,
  ) {
    super(groupName, vscode.TreeItemCollapsibleState.Expanded);

    this.description = `${commandCount}`;
    this.contextValue = groupName === DEFAULT_COMMAND_GROUP
      ? "ungroupedCommandGroup"
      : "commandGroup";
    this.iconPath = new vscode.ThemeIcon("folder");
  }
}
