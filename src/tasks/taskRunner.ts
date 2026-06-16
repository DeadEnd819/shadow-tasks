import * as vscode from "vscode";
import { CommandRunStatus } from "../domain/commandStatus";

export class TaskRunner implements vscode.Disposable {
  private readonly activeExecutions = new Map<string, Set<vscode.TaskExecution>>();
  private readonly statuses = new Map<string, CommandRunStatus>();
  private readonly onDidChangeStatusEmitter = new vscode.EventEmitter<string>();
  readonly onDidChangeStatus = this.onDidChangeStatusEmitter.event;
  private readonly taskEndDisposable: vscode.Disposable;

  constructor() {
    this.taskEndDisposable = vscode.tasks.onDidEndTaskProcess((event) => {
      this.handleTaskEnd(event);
    });
  }

  createTaskDefinition(commandId?: string): vscode.TaskDefinition {
    return {
      type: "shadow-tasks",
      commandId: commandId ?? "manual",
      runId: `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
    };
  }

  getCommandStatus(commandId: string): CommandRunStatus {
    return this.statuses.get(commandId) ?? "idle";
  }

  hasActiveExecutions(commandId: string): boolean {
    return (this.activeExecutions.get(commandId)?.size ?? 0) > 0;
  }

  async executeCommand(
    cli: string,
    name: string | undefined,
    commandId: string | undefined,
    workspaceUri: vscode.Uri | undefined,
  ): Promise<boolean> {
    const safeCommandId = commandId ?? "manual";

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

      const taskExecution = await vscode.tasks.executeTask(task);
      this.addActiveExecution(safeCommandId, taskExecution);
      this.setStatus(safeCommandId, "running");

      return true;
    } catch (error) {
      this.setStatus(safeCommandId, "failed");
      vscode.window.showErrorMessage(`Ошибка запуска задачи: ${error}`);
      return false;
    }
  }

  stopCommand(commandId: string): boolean {
    const executions = this.activeExecutions.get(commandId);

    if (!executions || executions.size === 0) {
      return false;
    }

    for (const execution of executions) {
      execution.terminate();
    }

    return true;
  }

  dispose(): void {
    this.taskEndDisposable.dispose();
    this.onDidChangeStatusEmitter.dispose();
  }

  private addActiveExecution(
    commandId: string,
    execution: vscode.TaskExecution,
  ): void {
    const executions = this.activeExecutions.get(commandId) ?? new Set();
    executions.add(execution);
    this.activeExecutions.set(commandId, executions);
  }

  private handleTaskEnd(event: vscode.TaskProcessEndEvent): void {
    const commandId = event.execution.task.definition.commandId;

    if (typeof commandId !== "string") {
      return;
    }

    const executions = this.activeExecutions.get(commandId);
    executions?.delete(event.execution);

    if (executions && executions.size > 0) {
      this.setStatus(commandId, "running");
      return;
    }

    this.activeExecutions.delete(commandId);
    this.setStatus(commandId, event.exitCode === 0 ? "success" : "failed");
  }

  private setStatus(commandId: string, status: CommandRunStatus): void {
    this.statuses.set(commandId, status);
    this.onDidChangeStatusEmitter.fire(commandId);
  }
}
