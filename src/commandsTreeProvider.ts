import * as vscode from "vscode";

export interface CommandItem {
  id: string;
  name: string;
  cli: string;
}

export class CommandTreeItem extends vscode.TreeItem {
  constructor(public readonly commandItem: CommandItem) {
    super(commandItem.name, vscode.TreeItemCollapsibleState.None);

    this.tooltip = `Выполняет: ${commandItem.cli}`;
    this.description = commandItem.cli;
    this.contextValue = "command";
    this.iconPath = new vscode.ThemeIcon("terminal");

    // Клик по элементу сразу выполняет команду
    this.command = {
      command: "project-commands.execute",
      title: "Execute Command",
      arguments: [this],
    };
  }
}

export class CommandsTreeProvider implements vscode.TreeDataProvider<CommandTreeItem> {
  private _onDidChangeTreeData: vscode.EventEmitter<
    CommandTreeItem | undefined | null | void
  > = new vscode.EventEmitter<CommandTreeItem | undefined | null | void>();
  readonly onDidChangeTreeData: vscode.Event<
    CommandTreeItem | undefined | null | void
  > = this._onDidChangeTreeData.event;

  private commands: CommandItem[] = [];
  private currentStorageKey: string | undefined;

  constructor(private readonly context: vscode.ExtensionContext) {}

  getTreeItem(element: CommandTreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(_element?: CommandTreeItem): Thenable<CommandTreeItem[]> {
    return Promise.resolve(
      this.commands.map((cmd) => new CommandTreeItem(cmd)),
    );
  }

  /** Перезагружает данные и обновляет дерево */
  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  /** Переключает хранилище на новый проект */
  setWorkspaceUri(uri: vscode.Uri | undefined): void {
    if (uri) {
      // Санитизируем путь для использования в качестве ключа globalState
      const safePath = uri.fsPath.replace(/[^a-zA-Z0-9]/g, "_");
      this.currentStorageKey = `projectCommands_${safePath}`;
      this.loadCommands();
    } else {
      this.currentStorageKey = undefined;
      this.commands = [];
      this.refresh();
    }
  }

  private loadCommands(): void {
    if (!this.currentStorageKey) return;

    this.commands = this.context.globalState.get<CommandItem[]>(
      this.currentStorageKey,
      [],
    );

    this.refresh();
  }

  private async saveCommands(): Promise<void> {
    if (!this.currentStorageKey) return;

    try {
      await this.context.globalState.update(
        this.currentStorageKey,
        this.commands,
      );
    } catch (error) {
      vscode.window.showErrorMessage(`Ошибка сохранения команд: ${error}`);
    }
  }

  addCommand(name: string, cli: string): void {
    const newCmd: CommandItem = {
      id: Math.random().toString(36).substr(2, 9),
      name: name.trim(),
      cli: cli.trim(),
    };

    this.commands.push(newCmd);
    this.saveCommands();
    this.refresh();
  }

  updateCommand(id: string, newName: string, newCli: string): void {
    const index = this.commands.findIndex((c) => c.id === id);

    if (index !== -1) {
      this.commands[index].name = newName.trim();
      this.commands[index].cli = newCli.trim();
      this.saveCommands();
      this.refresh();
    }
  }

  deleteCommand(id: string): void {
    this.commands = this.commands.filter((c) => c.id !== id);
    this.saveCommands();
    this.refresh();
  }

  executeCommand(cli: string): void {
    let terminal = vscode.window.activeTerminal;

    if (!terminal) {
      terminal = vscode.window.createTerminal("Project Commands");
    }

    terminal.show();
    terminal.sendText(cli);
  }
}
