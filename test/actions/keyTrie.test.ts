import * as assert from 'assert';

import { KeyTrie } from '../../src/actions/keyTrie';
import { configuration } from '../../src/configuration/configuration';

interface Entry {
  readonly order: number;
  readonly name: string;
}

suite('KeyTrie', () => {
  let order = 0;
  const entry = (name: string): Entry => ({ order: order++, name });

  function trieOf(...actions: Array<[Entry, string[][]]>): KeyTrie<Entry> {
    const trie = new KeyTrie<Entry>();
    for (const [e, sequences] of actions) {
      for (const sequence of sequences) {
        trie.insert(sequence, e);
      }
    }
    return trie;
  }

  function names(entries: readonly Entry[]): string[] {
    return entries.map((e) => e.name);
  }

  test('finds complete and prefix matches', () => {
    const g = entry('g');
    const gg = entry('gg');
    const gj = entry('gj');
    const trie = trieOf([g, [['g']]], [gg, [['g', 'g']]], [gj, [['g', 'j']]]);

    assert.deepStrictEqual(names(trie.lookup(['g']).complete), ['g']);
    assert.deepStrictEqual(names(trie.lookup(['g']).prefixed), ['g', 'gg', 'gj']);
    assert.deepStrictEqual(names(trie.lookup(['g', 'g']).complete), ['gg']);
    assert.deepStrictEqual(names(trie.lookup(['g', 'g']).prefixed), ['gg']);
    assert.deepStrictEqual(names(trie.lookup(['x']).complete), []);
    assert.deepStrictEqual(names(trie.lookup(['x']).prefixed), []);
    assert.deepStrictEqual(names(trie.lookup(['g', 'g', 'g']).prefixed), []);
  });

  test('matches wildcard tokens', () => {
    const find = entry('find');
    const register = entry('register');
    const count = entry('count');
    const trie = trieOf(
      [find, [['f', '<character>']]],
      [register, [['"', '<register>']]],
      [count, [['<number>']]],
    );

    assert.deepStrictEqual(names(trie.lookup(['f', 'x']).complete), ['find']);
    assert.deepStrictEqual(names(trie.lookup(['f', '<Esc>']).complete), []);
    assert.deepStrictEqual(names(trie.lookup(['"', 'a']).complete), ['register']);
    assert.deepStrictEqual(names(trie.lookup(['7']).complete), ['count']);
    assert.deepStrictEqual(names(trie.lookup(['a']).complete), []);
  });

  test('returns matches through several nodes in order, once each', () => {
    const literal = entry('literal');
    const wildcard = entry('wildcard');
    const both = entry('both');
    const trie = trieOf(
      [literal, [['r', 'x']]],
      [wildcard, [['r', '<character>']]],
      [
        both,
        [
          ['r', 'x'],
          ['r', '<any>'],
        ],
      ],
    );

    assert.deepStrictEqual(names(trie.lookup(['r', 'x']).complete), [
      'literal',
      'wildcard',
      'both',
    ]);
    assert.deepStrictEqual(names(trie.lookup(['r', 'y']).complete), ['wildcard', 'both']);
    assert.deepStrictEqual(names(trie.lookup(['r']).prefixed), ['literal', 'wildcard', 'both']);
  });

  test('lists an entry with several sequences once', () => {
    const tab = entry('tab');
    const trie = trieOf([
      tab,
      [
        ['g', 't'],
        ['g', 'T'],
      ],
    ]);

    assert.deepStrictEqual(names(trie.lookup(['g']).prefixed), ['tab']);
  });

  test('rejects entries inserted out of order', () => {
    const first = entry('first');
    const second = entry('second');

    const backwards = new KeyTrie<Entry>();
    backwards.insert(['b'], second);
    assert.throws(() => backwards.insert(['a'], first));

    const interleaved = new KeyTrie<Entry>();
    interleaved.insert(['a'], first);
    interleaved.insert(['b'], second);
    assert.throws(() => interleaved.insert(['c'], first));
  });

  test('matches the leader only to <leader>', () => {
    const savedLeader = configuration.leader;
    try {
      configuration.leader = ' ';
      const right = entry('right');
      const leaderW = entry('leaderW');
      const trie = trieOf([right, [[' ']]], [leaderW, [['<leader>', 'w']]]);

      assert.deepStrictEqual(names(trie.lookup([' ']).complete), []);
      assert.deepStrictEqual(names(trie.lookup([' ']).prefixed), ['leaderW']);
      assert.deepStrictEqual(names(trie.lookup([' ', 'w']).complete), ['leaderW']);

      // The leader is read at lookup time, so changing it needs no rebuild
      configuration.leader = ',';
      assert.deepStrictEqual(names(trie.lookup([' ']).complete), ['right']);
      assert.deepStrictEqual(names(trie.lookup([',', 'w']).complete), ['leaderW']);
    } finally {
      configuration.leader = savedLeader;
    }
  });
});
