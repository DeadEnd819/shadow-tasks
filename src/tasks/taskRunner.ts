import * as vscode from "vscode";

export class TaskRunner {
  createTaskDefinition(commandId?: string): vscode.TaskDefinition {
    return {
      type: "shadow-tasks",
      commandId: commandId ?? "manual",
      runId: `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
    };
  }

  executeCommand(
    cli: string,
    name: string | undefined,
    commandId: string | undefined,
    workspaceUri: vscode.Uri | undefined,
  ): void {
    try {
      const execution = new vscode.ShellExecution(cli, {
        cwd: workspaceUri?.fsPath,
      });

      const task = new vscode.Task(
        this.createTaskDefinition(commandId),
        vscode.TaskScope.Workspace,
        name || "Command",
        "Shadow Tasks",
        execution,
        [],
      );

      task.presentationOptions = {
        echo: true,
        reveal: vscode.TaskRevealKind.Always,
        panel: vscode.TaskPanelKind.Shared,
        clear: false,
      };

      vscode.tasks.executeTask(task);
    } catch (error) {
      vscode.window.showErrorMessage(`Ошибка запуска задачи: ${error}`);
    }
  }
}
