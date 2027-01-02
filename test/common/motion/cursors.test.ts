import * as assert from 'assert';
import * as vscode from 'vscode';
import { Position } from 'vscode';
import { Cursor } from '../../../src/common/motion/cursor';
import { Cursors } from '../../../src/common/motion/cursors';
import { setupWorkspace } from '../../testUtils';

suite('Cursors', () => {
  suiteSetup(() => setupWorkspace({ fileContent: ['ab', 'cd'] }));

  const newCursors = () => new Cursors(() => vscode.window.activeTextEditor!.document);

  test('set stores copies', () => {
    const cursors = newCursors();
    const cursor = Cursor.atPosition(new Position(0, 0));
    cursors.set([cursor]);

    cursor.moveTo(new Position(0, 1));

    assert.ok(cursors.primary.stop.isEqual(new Position(0, 0)));
    assert.notStrictEqual(cursors.primary, cursor);
  });

  test('set ignores an empty list', () => {
    const cursors = newCursors();
    cursors.set([Cursor.atPosition(new Position(0, 1))]);

    cursors.set([]);

    assert.strictEqual(cursors.length, 1);
    assert.ok(cursors.primary.stop.isEqual(new Position(0, 1)));
  });

  test('collapseTo leaves one cursor', () => {
    const cursors = newCursors();
    cursors.set([Cursor.atPosition(new Position(0, 0)), Cursor.atPosition(new Position(1, 0))]);

    cursors.collapseTo(new Position(0, 1));

    assert.strictEqual(cursors.length, 1);
    assert.ok(cursors.primary.equals(Cursor.atPosition(new Position(0, 1))));
  });

  test('setFromSelections keeps the desired column of a cursor that stays put', () => {
    const cursors = newCursors();
    const cursor = Cursor.atPosition(new Position(0, 1));
    cursor.desiredColumn = Number.POSITIVE_INFINITY;
    cursors.set([cursor]);

    cursors.setFromSelections([
      new vscode.Selection(new Position(0, 1), new Position(0, 1)),
      new vscode.Selection(new Position(1, 1), new Position(1, 1)),
    ]);

    assert.strictEqual(cursors.length, 2);
    assert.strictEqual(cursors.all[0].desiredColumn, Number.POSITIVE_INFINITY);
    assert.strictEqual(cursors.all[1].desiredColumn, 1);
  });

  test('setFromSelections matches a backward selection by where the cursor starts', () => {
    const cursors = newCursors();
    // A backward selection from (1, 2) to (0, 0) is a cursor from (1, 1) to (0, 0)
    const cursor = new Cursor(new Position(1, 1), new Position(0, 0));
    cursor.desiredColumn = Number.POSITIVE_INFINITY;
    cursors.set([cursor]);

    cursors.setFromSelections([new vscode.Selection(new Position(1, 2), new Position(0, 0))]);

    assert.ok(cursors.primary.equals(cursor));
    assert.strictEqual(cursors.primary.desiredColumn, Number.POSITIVE_INFINITY);
  });

  test('setFromSelections resets the desired column of a cursor that moved', () => {
    const cursors = newCursors();
    const cursor = Cursor.atPosition(new Position(0, 1));
    cursor.desiredColumn = Number.POSITIVE_INFINITY;
    cursors.set([cursor]);

    cursors.setFromSelections([new vscode.Selection(new Position(0, 0), new Position(0, 0))]);

    assert.strictEqual(cursors.primary.desiredColumn, 0);
  });

  test("snapshot doesn't follow the cursors as they move", () => {
    const cursors = newCursors();
    cursors.set([Cursor.atPosition(new Position(0, 0))]);
    const snapshot = cursors.snapshot();

    cursors.primary.moveTo(new Position(0, 1));

    assert.ok(snapshot[0].stop.isEqual(new Position(0, 0)));
  });
});
