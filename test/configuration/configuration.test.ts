import * as assert from 'assert';
import * as vscode from 'vscode';
import * as srcConfiguration from '../../src/configuration/configuration';
import { IConfiguration } from '../../src/configuration/iconfiguration';
import { Mode } from '../../src/mode/mode';
import { VSCodeContext } from '../../src/util/vscodeContext';
import { newTest } from '../testSimplifier';
import { setupWorkspace } from './../testUtils';

const testConfig: Partial<IConfiguration> = {
  leader: '<space>',
  normalModeKeyBindingsNonRecursive: [
    {
      before: ['leader', 'o'],
      after: ['o', 'eSc', 'k'],
    },
    {
      before: ['<leader>', 'f', 'e', 's'],
      after: ['v'],
    },
  ],
  whichwrap: 'h,l',
};

suite('Configuration', () => {
  setup(async () => {
    await setupWorkspace({ config: testConfig });
  });

  test('remappings are normalized', async () => {
    const normalizedKeybinds = srcConfiguration.configuration.normalModeKeyBindingsNonRecursive;
    const normalizedKeybindsMap = srcConfiguration.configuration.normalModeKeyBindingsMap;
    const testingKeybinds = testConfig.normalModeKeyBindingsNonRecursive;

    assert.strictEqual(normalizedKeybinds.length, testingKeybinds!.length);
    assert.strictEqual(normalizedKeybinds.length, normalizedKeybindsMap.size);
    assert.deepStrictEqual(normalizedKeybinds[0].before, [' ', 'o']);
    assert.deepStrictEqual(normalizedKeybinds[0].after, ['o', '<Esc>', 'k']);
  });

  test('textwidth is configurable per-language', async () => {
    const globalVimConfig = vscode.workspace.getConfiguration('vim');
    const jsVimConfig = vscode.workspace.getConfiguration('vim', { languageId: 'javascript' });

    try {
      assert.strictEqual(jsVimConfig.get('textwidth'), 80);
      await jsVimConfig.update('textwidth', 120, vscode.ConfigurationTarget.Global, true);

      const updatedGlobalVimConfig = vscode.workspace.getConfiguration('vim');
      assert.strictEqual(updatedGlobalVimConfig.get('textwidth'), 80);

      const updatedJsVimConfig = vscode.workspace.getConfiguration('vim', {
        languageId: 'javascript',
      });
      assert.strictEqual(updatedJsVimConfig.get('textwidth'), 120);
    } finally {
      await globalVimConfig.update('textwidth', undefined, vscode.ConfigurationTarget.Global);
      await jsVimConfig.update('textwidth', undefined, vscode.ConfigurationTarget.Global);
    }
  });

  newTest({
    title: 'textwidth can be overridden with the set command',
    config: { textwidth: 80 },
    start: ['|1 12 1 1'],
    keysPressed: ':set tw=2\ngqq',
    end: ['|1', '12', '1', '1'],
  });

  newTest({
    title: 'Can handle long key chords',
    start: ['|'],
    // <leader>fes
    keysPressed: ' fes',
    end: ['[|]'],
    endMode: Mode.Visual,
  });

  test('function key contexts are enabled only when mapped or configured in handleKeys', async () => {
    assert.strictEqual(VSCodeContext.get('vim.use<F1>'), false);
    assert.strictEqual(VSCodeContext.get('vim.use<F13>'), false);

    await setupWorkspace({
      config: {
        insertModeKeyBindings: [{ before: ['<F1>'], after: ['<Esc>'] }],
        handleKeys: { '<F13>': true },
      },
    });

    assert.strictEqual(VSCodeContext.get('vim.use<F1>'), true);
    assert.strictEqual(VSCodeContext.get('vim.use<F13>'), true);
    assert.strictEqual(VSCodeContext.get('vim.use<F2>'), false);
  });
});
