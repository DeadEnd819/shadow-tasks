import * as vscode from "vscode";
import { CommandTreeItem } from "../tree/commandTreeItem";
import { CommandsTreeProvider } from "../tree/commandsTreeProvider";

export function registerCommands(
  context: vscode.ExtensionContext,
  provider: CommandsTreeProvider,
): void {
  const addCmd = vscode.commands.registerCommand(
    "project-commands.add",
    async () => {
      const name = await vscode.window.showInputBox({
        prompt: "Введите отображаемое название команды",
        placeHolder: "Например: Запуск Dev-сервера",
      });

      if (name === undefined) {
        return;
      }

      const cli = await vscode.window.showInputBox({
        prompt: "Введите CLI-команду для выполнения",
        placeHolder: "Например: npm run dev",
      });

      if (cli === undefined) {
        return;
      }

      if (provider.addCommand(name, cli)) {
        vscode.window.showInformationMessage(`Команда "${name.trim()}" добавлена.`);
      }
    },
  );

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
      }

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

  const stopCmd = vscode.commands.registerCommand(
    "project-commands.stop",
    (item: CommandTreeItem) => {
      if (item?.commandItem?.id) {
        provider.stopCommand(item.commandItem.id);
      }
    },
  );

  context.subscriptions.push(addCmd, execCmd, editCmd, delCmd, stopCmd);
}
