import { Mode } from '../../src/mode/mode';
import { newTest } from '../testSimplifier';
import { setupWorkspace } from '../testUtils';

// `cc`/`S` keep the first line's indentation and then ask VS Code to reindent
// (see ChangeOperator), so on a language with indentation rules an empty line
// gets the block's indentation, as Vim would give it (#1017). These tests use
// TypeScript, which has such rules; languages without them (e.g. Python, whose
// language configuration provides none) are limited by VS Code's reindent.
suite('change line autoindent', () => {
  suiteSetup(async () => {
    await setupWorkspace({ fileExtension: '.ts' });
  });

  newTest({
    title: 'cc on empty line inside a block indents it (#1017)',
    start: ['function f() {', '|', '}'],
    keysPressed: 'cc',
    end: ['function f() {', '  |', '}'],
    endMode: Mode.Insert,
  });

  newTest({
    title: 'S on empty line inside a block indents it (#1017)',
    start: ['function f() {', '|', '}'],
    keysPressed: 'S',
    end: ['function f() {', '  |', '}'],
    endMode: Mode.Insert,
  });

  newTest({
    title: 'cc on empty line inside a nested block indents to the inner level',
    start: ['function f() {', '  if (x) {', '|', '  }', '}'],
    keysPressed: 'cc',
    end: ['function f() {', '  if (x) {', '    |', '  }', '}'],
    endMode: Mode.Insert,
  });

  newTest({
    title: 'cc on empty line after a statement inside a block keeps the indentation',
    start: ['function f() {', '  let a;', '|', '}'],
    keysPressed: 'cc',
    end: ['function f() {', '  let a;', '  |', '}'],
    endMode: Mode.Insert,
  });

  newTest({
    title: 'cc at the start of an indented line keeps its indentation',
    start: ['function f() {', '|  let a;', '}'],
    keysPressed: 'cc',
    end: ['function f() {', '  |', '}'],
    endMode: Mode.Insert,
  });

  newTest({
    title: 'cc on an empty line at the top level does not invent indentation',
    start: ['let a;', '|', 'let b;'],
    keysPressed: 'cc',
    end: ['let a;', '|', 'let b;'],
    endMode: Mode.Insert,
  });

  newTest({
    title: 'cc with a count covering an empty line and a content line',
    start: ['function f() {', '|', '  let a;', '}'],
    keysPressed: '2cc',
    end: ['function f() {', '  |', '}'],
    endMode: Mode.Insert,
  });
});
