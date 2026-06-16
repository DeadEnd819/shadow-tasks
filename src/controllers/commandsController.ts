import * as vscode from "vscode";
import { validateCommandImport } from "../domain/validators";
import { CommandGroupTreeItem } from "../tree/commandGroupTreeItem";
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

      const group = await vscode.window.showInputBox({
        prompt: "Введите группу команды",
        placeHolder: "Например: Dev, Build, Tests",
      });

      if (provider.addCommand(name, cli, group)) {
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

      const newGroup = await vscode.window.showInputBox({
        prompt: "Новая группа",
        value: item.commandItem.group ?? "",
        placeHolder: "Например: Dev, Build, Tests",
      });

      if (newGroup === undefined) {
        return;
      }

      provider.updateCommand(item.commandItem.id, newName, newCli, newGroup);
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

  const restartCmd = vscode.commands.registerCommand(
    "project-commands.restart",
    (item: CommandTreeItem) => {
      if (item?.commandItem) {
        provider.restartCommand(item.commandItem);
      }
    },
  );

  const setGroupCmd = vscode.commands.registerCommand(
    "project-commands.setGroup",
    async (item: CommandTreeItem) => {
      if (!item?.commandItem) {
        return;
      }

      const group = await vscode.window.showInputBox({
        prompt: "Введите группу команды",
        value: item.commandItem.group ?? "",
        placeHolder: "Например: Dev, Build, Tests",
      });

      if (group === undefined) {
        return;
      }

      provider.updateCommandGroup(item.commandItem.id, group);
    },
  );

  const deleteGroupCmd = vscode.commands.registerCommand(
    "project-commands.deleteGroup",
    async (item: CommandGroupTreeItem) => {
      if (!item?.groupName) {
        return;
      }

      const action = await vscode.window.showWarningMessage(
        `Удалить группу "${item.groupName}"?`,
        { modal: true },
        "Только группу",
        "Группу и команды",
      );

      if (action === "Только группу") {
        const updatedCount = provider.clearGroup(item.groupName);
        vscode.window.showInformationMessage(
          `Группа удалена. Команд без группы: ${updatedCount}.`,
        );
      }

      if (action === "Группу и команды") {
        const deletedCount = provider.deleteGroupWithCommands(item.groupName);
        vscode.window.showInformationMessage(
          `Удалено команд: ${deletedCount}.`,
        );
      }
    },
  );

  const deleteUngroupedCommandsCmd = vscode.commands.registerCommand(
    "project-commands.deleteUngroupedCommands",
    async (item: CommandGroupTreeItem) => {
      if (!item?.groupName) {
        return;
      }

      const confirm = await vscode.window.showWarningMessage(
        "Удалить все команды без группы?",
        { modal: true },
        "Удалить",
      );

      if (confirm === "Удалить") {
        const deletedCount = provider.deleteGroupWithCommands(item.groupName);
        vscode.window.showInformationMessage(
          `Удалено команд: ${deletedCount}.`,
        );
      }
    },
  );

  const quickRunCmd = vscode.commands.registerCommand(
    "project-commands.quickRun",
    async () => {
      const commands = provider.getCommands();

      if (commands.length === 0) {
        vscode.window.showInformationMessage("Список команд пуст.");
        return;
      }

      const selected = await vscode.window.showQuickPick(
        commands.map((command) => ({
          label: command.name,
          description: command.cli,
          detail: command.group,
          command,
        })),
        {
          placeHolder: "Выберите команду для запуска",
        },
      );

      if (!selected) {
        return;
      }

      provider.executeCommand(
        selected.command.cli,
        selected.command.name,
        selected.command.id,
      );
    },
  );

  const exportCmd = vscode.commands.registerCommand(
    "project-commands.export",
    async () => {
      const commands = provider.getCommands();

      if (commands.length === 0) {
        vscode.window.showInformationMessage("Нет команд для экспорта.");
        return;
      }

      const uri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file("shadow-tasks-commands.json"),
        filters: {
          JSON: ["json"],
        },
        saveLabel: "Экспортировать",
      });

      if (!uri) {
        return;
      }

      await vscode.workspace.fs.writeFile(
        uri,
        Buffer.from(JSON.stringify(commands, null, 2), "utf8"),
      );
      vscode.window.showInformationMessage("Команды экспортированы.");
    },
  );

  const importCmd = vscode.commands.registerCommand(
    "project-commands.import",
    async () => {
      const uris = await vscode.window.showOpenDialog({
        canSelectFiles: true,
        canSelectFolders: false,
        canSelectMany: false,
        filters: {
          JSON: ["json"],
        },
        openLabel: "Импортировать",
      });

      const uri = uris?.[0];

      if (!uri) {
        return;
      }

      try {
        const fileData = await vscode.workspace.fs.readFile(uri);
        const parsedData = JSON.parse(Buffer.from(fileData).toString("utf8"));
        const result = validateCommandImport(parsedData);

        if (!result.ok) {
          vscode.window.showErrorMessage(result.message);
          return;
        }

        const importedCount = provider.importCommands(result.value);
        vscode.window.showInformationMessage(
          `Импортировано команд: ${importedCount}.`,
        );
      } catch (error) {
        vscode.window.showErrorMessage(`Ошибка импорта команд: ${error}`);
      }
    },
  );

  context.subscriptions.push(
    addCmd,
    execCmd,
    editCmd,
    delCmd,
    stopCmd,
    restartCmd,
    setGroupCmd,
    deleteGroupCmd,
    deleteUngroupedCommandsCmd,
    quickRunCmd,
    exportCmd,
    importCmd,
  );
}
