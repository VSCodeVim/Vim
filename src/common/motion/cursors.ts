import { Position, Selection, TextDocument } from 'vscode';
import { Logger } from '../../util/logger';
import { Cursor, ReadonlyCursor } from './cursor';

/**
 * Every cursor in an editor. Never empty; the first is the primary cursor.
 *
 * These cursors belong to this object: the methods that take cursors store copies, so a cursor
 * passed in can't move one of these by being changed later, and vice versa. Change one of these
 * cursors in place, or replace them with `set` or `collapseTo`.
 */
export class Cursors implements Iterable<Cursor> {
  private cursors: Cursor[] = [Cursor.atPosition(new Position(0, 0))];

  private readonly getDocument: () => TextDocument;

  constructor(getDocument: () => TextDocument) {
    this.getDocument = getDocument;
  }

  /**
   * The 'primary' or 'active' cursor.
   * What this means is somewhat context dependent, but generally it's safe to
   * use this when you only care about a single cursor.
   */
  public get primary(): Cursor {
    return this.cursors[0];
  }
  public set primary(cursor: ReadonlyCursor) {
    this.cursors[0] = cursor.clone();
  }

  /**
   * Every cursor, primary first. Use it for array methods like `map` and `entries`.
   */
  public get all(): readonly Cursor[] {
    return this.cursors;
  }

  public get length(): number {
    return this.cursors.length;
  }

  public [Symbol.iterator](): Iterator<Cursor> {
    return this.cursors[Symbol.iterator]();
  }

  /**
   * Replaces every cursor with copies of `cursors`, dropping any that are at the same location as
   * an earlier one. Does nothing if `cursors` is empty.
   */
  public set(cursors: readonly ReadonlyCursor[]): void {
    if (cursors.length === 0) {
      Logger.warn('Tried to set the cursors to an empty array');
      return;
    }

    const document = this.getDocument();
    const map = new Map<string, Cursor>();
    for (const cursor of cursors) {
      if (!cursor.isValid(document)) {
        Logger.warn(`Invalid cursor position: ${cursor.toString()}`);
      }

      // use a map to ensure no two cursors are at the same location.
      if (!map.has(cursor.toString())) {
        map.set(cursor.toString(), cursor.clone());
      }
    }

    this.cursors = [...map.values()];
  }

  /**
   * Replaces every cursor with one for each of VS Code's `selections`. A cursor at the same place
   * as an existing one keeps that one's `desiredColumn`, so a selection change that doesn't move
   * it, like adding another cursor, doesn't lose it.
   */
  public setFromSelections(selections: readonly Selection[]): void {
    const oldCursors = this.cursors;
    this.set(
      selections.map(({ anchor, active }) => {
        // A backward selection includes the character at its anchor, which a cursor's start doesn't
        const cursor = new Cursor(anchor.isAfter(active) ? anchor.getLeft() : anchor, active);
        const oldCursor = oldCursors.find((c) => c.equals(cursor));
        if (oldCursor) {
          cursor.desiredColumn = oldCursor.desiredColumn;
        }
        return cursor;
      }),
    );
  }

  /**
   * Replaces every cursor with a single one, a copy of `cursor`, or a cursor at `position`.
   */
  public collapseTo(cursorOrPosition: ReadonlyCursor | Position): void {
    this.set([
      cursorOrPosition instanceof Position ? Cursor.atPosition(cursorOrPosition) : cursorOrPosition,
    ]);
  }

  /**
   * Copies of every cursor, which don't follow the cursors as they move.
   */
  public snapshot(): readonly ReadonlyCursor[] {
    return this.cursors.map((cursor) => cursor.clone());
  }
}
