import * as sinon from 'sinon';
import * as vscode from 'vscode';
import { getAndUpdateModeHandler } from '../../extension';
import { setupWorkspace } from '../testUtils';

suite('Go to definition and declaration', () => {
  for (const [keys, command] of [
    ['gd', 'editor.action.revealDefinition'],
    ['gD', 'editor.action.revealDeclaration'],
  ]) {
    test(`${keys} invokes ${command}`, async () => {
      await setupWorkspace({ fileContent: ['symbol'] });
      const modeHandler = (await getAndUpdateModeHandler())!;
      const execute = sinon.stub(vscode.commands, 'executeCommand').callThrough();
      try {
        execute.withArgs(command).resolves();
        await modeHandler.handleMultipleKeyEvents(keys.split(''));
        sinon.assert.calledWithExactly(execute, command);
      } finally {
        execute.restore();
      }
    });
  }
});
