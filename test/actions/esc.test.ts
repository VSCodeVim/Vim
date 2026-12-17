import * as assert from 'assert';
import * as sinon from 'sinon';
import * as vscode from 'vscode';

import { getAndUpdateModeHandler } from '../../extension';
import { ModeHandler } from '../../src/mode/modeHandler';
import { setupWorkspace } from '../testUtils';

/**
 * The "close notification" commands that <Esc> in Normal mode asks VS Code to
 * run. Keep in sync with the list in CommandEsc (src/actions/commands/actions.ts).
 */
const cleanupCommands = [
  'closeReferenceSearchEditor',
  'closeMarkersNavigation',
  'closeDirtyDiff',
  'closeQuickDiff',
  'editor.action.inlineSuggest.hide',
];

suite('<Esc> in Normal mode', () => {
  let modeHandler: ModeHandler;
  let sandbox: sinon.SinonSandbox;

  suiteSetup(async () => {
    await setupWorkspace();
    modeHandler = (await getAndUpdateModeHandler())!;
  });

  setup(() => {
    sandbox = sinon.createSandbox();
  });

  teardown(() => {
    sandbox.restore();
  });

  test('does not execute unregistered "close notification" commands (#10126)', async () => {
    // Executing an unregistered command makes VS Code try to activate an
    // extension that might register it, which can block for up to 30 seconds.
    const executed: string[] = [];
    const executeCommand = vscode.commands.executeCommand.bind(vscode.commands);
    sandbox
      .stub(vscode.commands, 'executeCommand')
      .callsFake(async (command: string, ...rest: unknown[]) => {
        if (cleanupCommands.includes(command)) {
          executed.push(command);
          return undefined;
        }
        return executeCommand(command, ...rest);
      });

    // The first <Esc> makes sure we are in Normal mode; the second runs the cleanup.
    await modeHandler.handleMultipleKeyEvents(['<Esc>', '<Esc>']);

    const registeredCommands = await vscode.commands.getCommands();
    for (const command of cleanupCommands) {
      assert.strictEqual(
        executed.includes(command),
        registeredCommands.includes(command),
        `'${command}' should ${registeredCommands.includes(command) ? '' : 'NOT '}have been executed`,
      );
    }
  });
});
