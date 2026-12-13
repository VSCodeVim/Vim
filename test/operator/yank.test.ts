import { newTest } from '../testSimplifier';
import { setupWorkspace } from '../testUtils';

suite('yank operator', () => {
  suiteSetup(setupWorkspace);

  suite('Cursor after a linewise yank', () => {
    newTest({
      title: 'yip moves the cursor to the start of the paragraph',
      start: ['a|b', 'a much longer line'],
      keysPressed: 'yip',
      end: ['|ab', 'a much longer line'],
    });

    newTest({
      title: 'yip from a later line moves the cursor to the start of the paragraph',
      start: ['ab', 'a much lon|ger line'],
      keysPressed: 'yip',
      end: ['|ab', 'a much longer line'],
    });

    newTest({
      title: 'yk keeps the column, clamped to the shorter line',
      start: ['ab', 'a much lon|ger line'],
      keysPressed: 'yk',
      end: ['a|b', 'a much longer line'],
    });

    newTest({
      title: "yj doesn't move the cursor",
      start: ['ab', 'a much lon|ger line', 'xyz'],
      keysPressed: 'yj',
      end: ['ab', 'a much lon|ger line', 'xyz'],
    });

    newTest({
      title: "yy doesn't move the cursor",
      start: ['ab', 'a much lon|ger line'],
      keysPressed: 'yy',
      end: ['ab', 'a much lon|ger line'],
    });

    newTest({
      title: "2yy doesn't move the cursor",
      start: ['ab', 'a much lon|ger line', 'xyz'],
      keysPressed: '2yy',
      end: ['ab', 'a much lon|ger line', 'xyz'],
    });

    newTest({
      title: "Y doesn't move the cursor",
      start: ['ab', 'a much lon|ger line'],
      keysPressed: 'Y',
      end: ['ab', 'a much lon|ger line'],
    });
  });
});
