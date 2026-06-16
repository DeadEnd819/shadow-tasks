/// <reference types="mocha" />
/// <reference types="node" />

import * as assert from "assert";
import * as vscode from "vscode";
import { CommandsRepository } from "../storage/commandsRepository";
import { TaskRunner } from "../tasks/taskRunner";
import { CommandGroupTreeItem } from "../tree/commandGroupTreeItem";
import { CommandTreeItem } from "../tree/commandTreeItem";
import { CommandsTreeProvider } from "../tree/commandsTreeProvider";

// Mock GlobalState
class MockGlobalState {
  private store: Map<string, any> = new Map();

  async update<T>(key: string, value: T): Promise<void> {
    this.store.set(key, value);
  }

  get<T>(key: string, defaultValue?: T): T | undefined {
    if (this.store.has(key)) {
      return this.store.get(key) as T;
    }
    return defaultValue;
  }

  clear() {
    this.store.clear();
  }
}

// Minimal mock context - only what's needed for CommandsTreeProvider
function createMockContext(): any {
  const mockGlobalState = new MockGlobalState();
  return {
    globalState: mockGlobalState,
  };
}

// Helper to create mock URI
function mockUri(path: string): vscode.Uri {
  return vscode.Uri.file(path);
}

suite("CommandsTreeProvider Test Suite", () => {
  let provider: CommandsTreeProvider;
  let repository: CommandsRepository;
  let taskRunner: TaskRunner;
  let mockContext: any;

  setup(() => {
    mockContext = createMockContext();
    repository = new CommandsRepository(mockContext);
    taskRunner = new TaskRunner();
    provider = new CommandsTreeProvider(repository, taskRunner);
  });

  async function getAllCommandItems(): Promise<CommandTreeItem[]> {
    return getAllCommandItemsForProvider(provider);
  }

  async function getAllCommandItemsForProvider(
    targetProvider: CommandsTreeProvider,
  ): Promise<CommandTreeItem[]> {
    const rootItems = await targetProvider.getChildren();
    const commandItems: CommandTreeItem[] = [];

    for (const rootItem of rootItems) {
      if (rootItem instanceof CommandTreeItem) {
        commandItems.push(rootItem);
        continue;
      }

      const children = await targetProvider.getChildren(rootItem);
      commandItems.push(
        ...(children.filter(
          (child): child is CommandTreeItem => child instanceof CommandTreeItem,
        )),
      );
    }

    return commandItems;
  }

  test("Storage key generation should be unique for different paths", async () => {
    const uri1 = mockUri("C:\\Users\\user\\project");
    const uri2 = mockUri("C:\\Users\\user_project");
    const uri3 = mockUri("/home/user/project");
    const uri4 = mockUri("/home/user_project");

    provider.setWorkspaceUri(uri1);
    const key1 = repository.getCurrentStorageKey();

    provider.setWorkspaceUri(uri2);
    const key2 = repository.getCurrentStorageKey();

    provider.setWorkspaceUri(uri3);
    const key3 = repository.getCurrentStorageKey();

    provider.setWorkspaceUri(uri4);
    const key4 = repository.getCurrentStorageKey();

    assert.notStrictEqual(
      key1,
      key2,
      "Ключи для путей с разной расстановкой подчеркиваний должны отличаться",
    );
    assert.notStrictEqual(
      key3,
      key4,
      "Ключи для Unix путей с разной расстановкой подчеркиваний должны отличаться",
    );
    assert.notStrictEqual(
      key1,
      key3,
      "Ключи для Windows и Unix путей должны отличаться",
    );
  });

  test("Storage key should use encodeURIComponent", async () => {
    const uri = mockUri("C:\\Program Files\\My Project");
    provider.setWorkspaceUri(uri);
    const key = repository.getCurrentStorageKey();

    assert.ok(key);

    assert.ok(
      key.includes("%"),
      "Ключ должен содержать закодированные символы %",
    );
    assert.ok(
      key.includes("%3A"),
      "Ключ должен содержать закодированное двоеточие",
    );
    assert.ok(
      key.includes("%5C"),
      "Ключ должен содержать закодированный обратный слеш",
    );
    assert.ok(
      key.startsWith("projectCommands_"),
      "Ключ должен начинаться с префикса",
    );

    // Проверяем, что закодированная часть соответствует пути (без учёта регистра)
    const encodedPart = key.substring("projectCommands_".length);
    const decoded = decodeURIComponent(encodedPart);
    assert.strictEqual(
      decoded.toLowerCase(),
      uri.fsPath.toLowerCase(),
      "Декодированный путь должен соответствовать исходному",
    );
  });

  test("Should start with empty commands list", async () => {
    const rootItems = await provider.getChildren();
    const commands = await getAllCommandItems();

    assert.strictEqual(rootItems.length, 1);
    assert.strictEqual(rootItems[0].label, "Команд пока нет");
    assert.strictEqual(
      rootItems[0].description,
      "Нажмите +, чтобы добавить первую команду",
    );
    assert.strictEqual(
      commands.length,
      0,
      "Начальный список команд должен быть пустым",
    );
  });

  test("Should add command correctly", async () => {
    provider.addCommand("Dev Server", "npm run dev");

    const commands = await getAllCommandItems();
    assert.strictEqual(
      commands.length,
      1,
      "После добавления должна быть 1 команда",
    );
    assert.strictEqual(commands[0].commandItem.name, "Dev Server");
    assert.strictEqual(commands[0].commandItem.cli, "npm run dev");
  });

  test("Should add multiple commands", async () => {
    provider.addCommand("Dev", "npm run dev");
    provider.addCommand("Build", "npm run build");
    provider.addCommand("Test", "npm test");

    const commands = await getAllCommandItems();
    assert.strictEqual(commands.length, 3);
  });

  test("Should delete command by id", async () => {
    provider.addCommand("Dev", "npm run dev");
    provider.addCommand("Build", "npm run build");

    const commandsBefore = await getAllCommandItems();
    const commandId = commandsBefore[0].commandItem.id;

    provider.deleteCommand(commandId);

    const commandsAfter = await getAllCommandItems();
    assert.strictEqual(commandsAfter.length, 1);
    assert.strictEqual(commandsAfter[0].commandItem.name, "Build");
  });

  test("Should update command correctly", async () => {
    provider.addCommand("Dev", "npm run dev");

    const commands = await getAllCommandItems();
    const commandId = commands[0].commandItem.id;

    provider.updateCommand(commandId, "Start", "npm start");

    const updatedCommands = await getAllCommandItems();
    assert.strictEqual(updatedCommands[0].commandItem.name, "Start");
    assert.strictEqual(updatedCommands[0].commandItem.cli, "npm start");
  });

  test("Should persist commands in globalState", async () => {
    const uri = mockUri("C:\\Projects\\test");
    provider.setWorkspaceUri(uri);

    provider.addCommand("Dev", "npm run dev");
    provider.addCommand("Build", "npm run build");

    // Create new provider instance with same context and URI
    const repository2 = new CommandsRepository(mockContext);
    const provider2 = new CommandsTreeProvider(repository2, taskRunner);
    provider2.setWorkspaceUri(uri);

    const commands = await getAllCommandItemsForProvider(provider2);
    assert.strictEqual(
      commands.length,
      2,
      "Команды должны загружаться из globalState",
    );
  });

  test("Should clear commands when workspace is undefined", async () => {
    const uri = mockUri("C:\\Projects\\test");
    provider.setWorkspaceUri(uri);
    provider.addCommand("Dev", "npm run dev");

    provider.setWorkspaceUri(undefined);

    const commands = await getAllCommandItems();
    assert.strictEqual(
      commands.length,
      0,
      "Список команд должен очиститься при смене workspace",
    );
  });

  test("Should handle different workspaces independently", async () => {
    const uri1 = mockUri("C:\\Projects\\project1");
    const uri2 = mockUri("C:\\Projects\\project2");

    provider.setWorkspaceUri(uri1);
    provider.addCommand("Dev1", "npm run dev:project1");

    provider.setWorkspaceUri(uri2);
    provider.addCommand("Dev2", "npm run dev:project2");

    // Switch back to first workspace
    provider.setWorkspaceUri(uri1);
    const commands1 = await getAllCommandItems();
    assert.strictEqual(commands1.length, 1);
    assert.strictEqual(commands1[0].commandItem.name, "Dev1");

    // Switch to second workspace
    provider.setWorkspaceUri(uri2);
    const commands2 = await getAllCommandItems();
    assert.strictEqual(commands2.length, 1);
    assert.strictEqual(commands2[0].commandItem.cli, "npm run dev:project2");
  });

  test("Should generate unique ids for commands", async () => {
    provider.addCommand("Dev", "npm run dev");
    provider.addCommand("Build", "npm run build");

    const commands = await getAllCommandItems();
    const id1 = commands[0].commandItem.id;
    const id2 = commands[1].commandItem.id;

    assert.notStrictEqual(id1, id2, "ID команд должны быть уникальными");
  });

  test("Should trim command name and cli", async () => {
    provider.addCommand("  Dev  ", "  npm run dev  ");

    const commands = await getAllCommandItems();
    assert.strictEqual(commands[0].commandItem.name, "Dev");
    assert.strictEqual(commands[0].commandItem.cli, "npm run dev");
  });

  test("Should group commands in tree view", async () => {
    provider.addCommand("Dev", "npm run dev", "Dev");
    provider.addCommand("Build", "npm run build", "Build");
    provider.addCommand("Test", "npm test");

    const rootItems = await provider.getChildren();
    const labels = rootItems.map((item) => item.label);

    assert.strictEqual(labels.length, 3);
    assert.ok(labels.includes("Build"));
    assert.ok(labels.includes("Dev"));
    assert.ok(labels.includes("Без группы"));
  });

  test("Should use separate context for ungrouped commands group", async () => {
    provider.addCommand("Dev", "npm run dev", "Dev");
    provider.addCommand("Test", "npm test");

    const rootItems = await provider.getChildren();
    const normalGroup = rootItems.find(
      (item) => item instanceof CommandGroupTreeItem && item.groupName === "Dev",
    );
    const ungroupedGroup = rootItems.find(
      (item) =>
        item instanceof CommandGroupTreeItem && item.groupName === "Без группы",
    );

    assert.strictEqual(normalGroup?.contextValue, "commandGroup");
    assert.strictEqual(ungroupedGroup?.contextValue, "ungroupedCommandGroup");
  });

  test("Should import commands with groups", async () => {
    const importedCount = provider.importCommands([
      {
        name: "Dev",
        cli: "npm run dev",
        group: "Dev",
      },
      {
        name: "Test",
        cli: "npm test",
      },
    ]);

    const commands = await getAllCommandItems();
    const devCommand = commands.find((command) => command.commandItem.name === "Dev");
    const testCommand = commands.find((command) => command.commandItem.name === "Test");

    assert.strictEqual(importedCount, 2);
    assert.strictEqual(commands.length, 2);
    assert.strictEqual(devCommand?.commandItem.group, "Dev");
    assert.strictEqual(testCommand?.commandItem.group, undefined);
  });

  test("Should update command group separately", async () => {
    provider.addCommand("Dev", "npm run dev");

    const commands = await getAllCommandItems();
    const commandId = commands[0].commandItem.id;

    assert.strictEqual(provider.updateCommandGroup(commandId, "Dev"), true);

    const updatedCommands = await getAllCommandItems();
    assert.strictEqual(updatedCommands[0].commandItem.group, "Dev");
  });

  test("Should clear group without deleting commands", async () => {
    provider.addCommand("Dev", "npm run dev", "Dev");
    provider.addCommand("Watch", "npm run watch", "Dev");

    assert.strictEqual(provider.clearGroup("Dev"), 2);

    const commands = await getAllCommandItems();

    assert.strictEqual(commands.length, 2);
    assert.strictEqual(commands[0].commandItem.group, undefined);
    assert.strictEqual(commands[1].commandItem.group, undefined);
  });

  test("Should delete group with commands", async () => {
    provider.addCommand("Dev", "npm run dev", "Dev");
    provider.addCommand("Build", "npm run build", "Build");

    assert.strictEqual(provider.deleteGroupWithCommands("Dev"), 1);

    const commands = await getAllCommandItems();

    assert.strictEqual(commands.length, 1);
    assert.strictEqual(commands[0].commandItem.name, "Build");
  });

  test("Should not add command with empty name or cli", async () => {
    assert.strictEqual(provider.addCommand("   ", "npm run dev"), false);
    assert.strictEqual(provider.addCommand("Dev", "   "), false);

    const commands = await getAllCommandItems();
    assert.strictEqual(commands.length, 0);
  });

  test("Should not update non-existent command", async () => {
    provider.addCommand("Dev", "npm run dev");

    // Try to update with non-existent id
    provider.updateCommand("non-existent-id", "New Name", "new cli");

    const commands = await getAllCommandItems();
    assert.strictEqual(commands.length, 1);
    assert.strictEqual(commands[0].commandItem.name, "Dev");
  });

  test("Should not delete non-existent command", async () => {
    provider.addCommand("Dev", "npm run dev");

    // Try to delete non-existent id
    provider.deleteCommand("non-existent-id");

    const commands = await getAllCommandItems();
    assert.strictEqual(commands.length, 1);
  });

  test("TreeItem should have correct properties", async () => {
    provider.addCommand("Dev Server", "npm run dev");

    const commands = await getAllCommandItems();
    const treeItem = commands[0];

    assert.strictEqual(treeItem.label, "Dev Server");
    assert.strictEqual(treeItem.description, "npm run dev");
    assert.strictEqual(treeItem.contextValue, "command");
    assert.ok(treeItem.iconPath instanceof vscode.ThemeIcon);
    assert.strictEqual((treeItem.iconPath as vscode.ThemeIcon).id, "terminal");
    assert.strictEqual(treeItem.tooltip, "Выполняет: npm run dev");
  });

  test("TreeItem should show running command state", async () => {
    provider.addCommand("Dev Server", "npm run dev");

    const commands = await getAllCommandItems();
    const runningTreeItem = new CommandTreeItem(commands[0].commandItem, "running");

    assert.strictEqual(runningTreeItem.contextValue, "commandRunning");
    assert.strictEqual(runningTreeItem.description, "npm run dev - running");
    assert.ok(runningTreeItem.iconPath instanceof vscode.ThemeIcon);
    assert.strictEqual((runningTreeItem.iconPath as vscode.ThemeIcon).id, "sync~spin");
  });

  test("TreeItem should show restartable finished command states", async () => {
    provider.addCommand("Build", "npm run build");

    const commands = await getAllCommandItems();
    const successTreeItem = new CommandTreeItem(commands[0].commandItem, "success");
    const failedTreeItem = new CommandTreeItem(commands[0].commandItem, "failed");

    assert.strictEqual(successTreeItem.contextValue, "commandSuccess");
    assert.strictEqual(failedTreeItem.contextValue, "commandFailed");
    assert.strictEqual(successTreeItem.description, "npm run build - success");
    assert.strictEqual(failedTreeItem.description, "npm run build - failed");
  });

  test("Task definition should be unique for each run", () => {
    const firstDefinition = taskRunner.createTaskDefinition("command-1");
    const secondDefinition = taskRunner.createTaskDefinition("command-1");

    assert.strictEqual(firstDefinition.type, "shadow-tasks");
    assert.strictEqual(firstDefinition.commandId, "command-1");
    assert.strictEqual(secondDefinition.commandId, "command-1");
    assert.notStrictEqual(
      firstDefinition.runId,
      secondDefinition.runId,
      "Каждый запуск должен получать уникальный runId для параллельного выполнения",
    );
  });

  test("TaskRunner should stop all active executions for command", () => {
    let terminatedCount = 0;
    const execution1 = {
      terminate: () => {
        terminatedCount += 1;
      },
    };
    const execution2 = {
      terminate: () => {
        terminatedCount += 1;
      },
    };

    (taskRunner as any).addActiveExecution("command-1", execution1);
    (taskRunner as any).addActiveExecution("command-1", execution2);

    assert.strictEqual(taskRunner.stopCommand("command-1"), true);
    assert.strictEqual(terminatedCount, 2);
  });

  test("TaskRunner should update status when task ends", () => {
    const execution = {
      terminate: () => undefined,
      task: {
        definition: {
          commandId: "command-1",
        },
      },
    };

    (taskRunner as any).addActiveExecution("command-1", execution);
    (taskRunner as any).handleTaskEnd({
      execution,
      exitCode: 0,
    });

    assert.strictEqual(taskRunner.getCommandStatus("command-1"), "success");

    (taskRunner as any).addActiveExecution("command-1", execution);
    (taskRunner as any).handleTaskEnd({
      execution,
      exitCode: 1,
    });

    assert.strictEqual(taskRunner.getCommandStatus("command-1"), "failed");
  });

  test("Should fire onDidChangeTreeData event on add", async () => {
    let eventFired = false;
    provider.onDidChangeTreeData(() => {
      eventFired = true;
    });

    provider.addCommand("Dev", "npm run dev");

    assert.ok(
      eventFired,
      "Событие onDidChangeTreeData должно сработать при добавлении",
    );
  });

  test("Should fire onDidChangeTreeData event on delete", async () => {
    provider.addCommand("Dev", "npm run dev");
    let eventFired = false;
    provider.onDidChangeTreeData(() => {
      eventFired = true;
    });

    const commands = await getAllCommandItems();
    provider.deleteCommand(commands[0].commandItem.id);

    assert.ok(
      eventFired,
      "Событие onDidChangeTreeData должно сработать при удалении",
    );
  });

  test("Should fire onDidChangeTreeData event on update", async () => {
    provider.addCommand("Dev", "npm run dev");
    let eventFired = false;
    provider.onDidChangeTreeData(() => {
      eventFired = true;
    });

    const commands = await getAllCommandItems();
    provider.updateCommand(commands[0].commandItem.id, "Start", "npm start");

    assert.ok(
      eventFired,
      "Событие onDidChangeTreeData должно сработать при обновлении",
    );
  });
});
