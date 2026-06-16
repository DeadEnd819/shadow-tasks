# План развития Shadow Tasks

## Summary

Перед добавлением новых возможностей сначала разложить текущий код по слоям, чтобы расширение развивалось без разрастания `commandsTreeProvider.ts`. Затем двигаться по итерациям: стабилизация, статусы/stop, быстрый запуск, группы, импорт/экспорт.

## Этап 0: Зафиксировать roadmap

- Создать `ROADMAP.md` в корне проекта.
- Включить архитектурный этап как обязательный первый шаг.
- Описать дальнейшие фичи в порядке: стабилизация, статусы и stop, QuickPick запуск, группы, импорт/экспорт.

## Этап 1: Архитектурная декомпозиция без изменения поведения

- Вынести доменные типы и валидацию в `src/domain`.
- Вынести работу с `globalState` в repository-слой: загрузка, сохранение, storage key, будущие миграции.
- Вынести запуск VS Code задач в `TaskRunner`: создание `vscode.Task`, уникальный `runId`, запуск команд.
- Оставить TreeProvider адаптером отображения: построение `TreeItem`, refresh, выдача children.
- Оставить `extension.ts` composition root: создание сервисов и регистрация команд.

## Этап 2: Стабилизация базы

- Обновить README под актуальное имя `Shadow Tasks`.
- Запретить сохранение команд с пустым именем или пустым CLI после `trim()`.
- Проверить согласованность `package.json` и `package-lock.json`, включая test-версию и `@vscode/vsce`.

## Этап 3: Статусы запусков и остановка задач - готово

- В `TaskRunner` хранить активные `TaskExecution` по `commandId`.
- Добавить статусы `idle`, `running`, `success`, `failed`.
- Добавить `project-commands.stop` и inline-кнопку остановки для running-команд.
- Слушать `vscode.tasks.onDidEndTaskProcess` и обновлять состояние TreeView.

## Этап 4: Улучшение UX - готово

- Добавить `Shadow Tasks: Run Command` через QuickPick.
- Добавить группы команд через поле `group?: string`; старые команды показывать в `Без группы`.
- Добавить экспорт/импорт команд текущего workspace в JSON с сохранением результата в `globalState`.

## Следующий пункт

- Ручная проверка UX в Extension Development Host.
- Сборка тестового `.vsix`.
- После проверки определить следующий набор улучшений: multi-root workspace, reorder команд или настройки терминала.

## Public Interfaces

- Базовая модель команды остается совместимой: `id`, `name`, `cli`.
- Новые команды по мере этапов: `project-commands.stop`, `project-commands.quickRun`, `project-commands.export`, `project-commands.import`.
- Текущие команды `add`, `execute`, `edit`, `delete` должны сохранить прежнее поведение и command ids.

## Test Plan

- После архитектурной декомпозиции все текущие тесты должны проходить без изменения пользовательского поведения.
- Добавить unit tests для repository storage key, загрузки/сохранения и валидации команд.
- Добавить tests для `TaskRunner`: уникальный `runId`, запуск, stop, обработка завершения.
- Перед завершением каждой итерации запускать `tsc -p .`, `eslint src`, `vscode-test`.

## Assumptions

- Хранение команд остается в `ExtensionContext.globalState`; расширение не создает конфиги в пользовательских проектах.
- Multi-root workspace пока не трогаем: текущая логика первой workspace folder сохраняется до отдельной задачи.
- Код пишем маленькими слоями: Domain, Storage Repository, Task Runner, Tree Adapter, Controller/Composition Root.
