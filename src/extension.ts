import * as vscode from "vscode";
import { registerCommands } from "./controllers/commandsController";
import { CommandsRepository } from "./storage/commandsRepository";
import { TaskRunner } from "./tasks/taskRunner";
import { CommandsTreeProvider } from "./tree/commandsTreeProvider";

export function activate(context: vscode.ExtensionContext) {
  const repository = new CommandsRepository(context);
  const taskRunner = new TaskRunner();
  const provider = new CommandsTreeProvider(repository, taskRunner);
  context.subscriptions.push(taskRunner, provider);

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

  registerCommands(context, provider);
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
