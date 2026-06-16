import * as vscode from "vscode";
import { CommandsTreeProvider, CommandTreeItem } from "./commandsTreeProvider";

export function activate(context: vscode.ExtensionContext) {
  const provider = new CommandsTreeProvider(context);

  // Регистрируем провайдера для TreeView
  const treeView = vscode.window.registerTreeDataProvider(
    "projectCommandsView",
    provider,
  );
  context.subscriptions.push(treeView);

  // Инициализация при запуске
  updateWorkspaceForProvider(provider);

  // Отслеживаем открытие/закрытие папок проекта
  context.subscriptions.push(
    vscode.workspace.onDidChangeWorkspaceFolders(() =>
      updateWorkspaceForProvider(provider),
    ),
  );

  // 🟢 Команда: Добавить команду
  const addCmd = vscode.commands.registerCommand(
    "project-commands.add",
    async () => {
      const name = await vscode.window.showInputBox({
        prompt: "Введите отображаемое название команды",
        placeHolder: "Например: Запуск Dev-сервера",
      });

      if (!name) {
        return;
      }

      const cli = await vscode.window.showInputBox({
        prompt: "Введите CLI-команду для выполнения",
        placeHolder: "Например: npm run dev",
      });

      if (!cli) {
        return;
      }

      provider.addCommand(name, cli);
      vscode.window.showInformationMessage(`Команда "${name}" добавлена.`);
    },
  );

  // 🟢 Команда: Выполнить (вызывается по клику или из контекстного меню)
  const execCmd = vscode.commands.registerCommand(
    "project-commands.execute",
    (item: CommandTreeItem) => {
      if (item?.commandItem?.cli) {
        provider.executeCommand(
          item.commandItem.cli,
          item.commandItem.name,
          item.commandItem.id,
        );
      }
    },
  );

  // 🟢 Команда: Редактировать
  const editCmd = vscode.commands.registerCommand(
    "project-commands.edit",
    async (item: CommandTreeItem) => {
      if (!item?.commandItem) {
        return;
      }

      const newName = await vscode.window.showInputBox({
        prompt: "Новое название",
        value: item.commandItem.name,
      });

      if (newName === undefined) {
        return;
      } // Нажато Escape

      const newCli = await vscode.window.showInputBox({
        prompt: "Новая CLI-команда",
        value: item.commandItem.cli,
      });

      if (newCli === undefined) {
        return;
      }

      provider.updateCommand(item.commandItem.id, newName, newCli);
    },
  );

  // 🟢 Команда: Удалить
  const delCmd = vscode.commands.registerCommand(
    "project-commands.delete",
    async (item: CommandTreeItem) => {
      if (!item?.commandItem) {
        return;
      }

      const confirm = await vscode.window.showWarningMessage(
        `Удалить команду "${item.commandItem.name}"?`,
        { modal: true },
        "Удалить",
      );

      if (confirm === "Удалить") {
        provider.deleteCommand(item.commandItem.id);
        vscode.window.showInformationMessage("Команда удалена.");
      }
    },
  );

  context.subscriptions.push(addCmd, execCmd, editCmd, delCmd);
}

/**
 * Определяет текущий проект и переключает провайдер на его набор команд
 */
function updateWorkspaceForProvider(provider: CommandsTreeProvider): void {
  const folders = vscode.workspace.workspaceFolders;
  if (folders && folders.length > 0) {
    // Берём первую корневую папку воркспейса
    provider.setWorkspaceUri(folders[0].uri);
  } else {
    // Проект не открыт
    provider.setWorkspaceUri(undefined);
  }
}

export function deactivate() {}
