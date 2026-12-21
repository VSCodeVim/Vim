import * as assert from 'assert';

import { Notation } from '../../src/configuration/notation';

suite('Notation', () => {
  test('Normalize', () => {
    const leaderKey = '//';
    const testCases: { [key: string]: string } = {
      '<cTrL+w>': '<C-w>',
      'cTrL+x': '<C-x>',
      'CtRl+y': '<C-y>',
      'c-z': '<C-z>',
      '<CmD+a>': '<D-a>',
      eScapE: '<Esc>',
      hOme: '<Home>',
      inSert: '<Insert>',
      eNd: '<End>',
      '<LeAder>': '//',
      LEaDer: '//',
      '<cR>': '\n',
      '<EnTeR>': '\n',
      '<space>': ' ',
      '<uP>': '<up>',
      '<Shift+Tab>': '<S-tab>',
      '<S-j>': 'J',
      '<S-J>': 'J',
      '<s-j>': 'J',
      '<s-J>': 'J',
      f1: '<F1>',
      '<f1>': '<F1>',
      '<F12>': '<F12>',
      F24: '<F24>',
      '<c-f1>': '<C-F1>',
      '<s-f13>': '<S-F13>',
      f25: '<f25>',
    };

    for (const test in testCases) {
      if (testCases.hasOwnProperty(test)) {
        const expected = testCases[test];

        const actual = Notation.NormalizeKey(test, leaderKey);
        assert.strictEqual(actual, expected);
      }
    }
  });
});
