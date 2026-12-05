import { Position, Selection, TextDocument } from 'vscode';

/**
 * A cursor that can't be moved, for code that only computes where a cursor should go, such as
 * motions.
 */
export type ReadonlyCursor = Readonly<Omit<Cursor, 'moveTo'>>;

export class Cursor {
  /** The anchor: the end of the selection that stays put. */
  public start: Position;
  /** The active end: where the cursor is drawn. */
  public stop: Position;
  /**
   * The column that vertical motions like `j` and `k` try to keep. It differs from
   * `stop.character` after moving through a shorter line, and is `Number.POSITIVE_INFINITY` after
   * `$`. The mode handler updates it after each action that doesn't preserve it.
   */
  public desiredColumn: number;

  /**
   * @param desiredColumn defaults to `stop`'s column
   */
  constructor(start: Position, stop: Position, desiredColumn = stop.character) {
    this.start = start;
    this.stop = stop;
    this.desiredColumn = desiredColumn;
  }

  public static atPosition(position: Position): Cursor {
    return new Cursor(position, position);
  }

  /**
   * Create a Cursor from a VSCode selection.
   */
  public static fromSelection(sel: Selection): Cursor {
    return new Cursor(sel.anchor, sel.active);
  }

  /**
   * Moves both ends of this cursor to `position`, leaving nothing selected.
   */
  public moveTo(position: Position): void {
    this.start = position;
    this.stop = position;
  }

  public clone(): Cursor {
    return new Cursor(this.start, this.stop, this.desiredColumn);
  }

  public isValid(document: TextDocument) {
    return this.start.isValid(document) && this.stop.isValid(document);
  }

  /**
   * Whether the two cursors are at the same place. Ignores `desiredColumn`.
   */
  public equals(other: ReadonlyCursor): boolean {
    return this.start.isEqual(other.start) && this.stop.isEqual(other.stop);
  }

  /**
   * Returns a new Cursor which is the same as this Cursor, but with the provided stop value.
   */
  public withNewStop(stop: Position): Cursor {
    return new Cursor(this.start, stop, this.desiredColumn);
  }

  /**
   * Returns a new Cursor which is the same as this Cursor, but with the provided start value.
   */
  public withNewStart(start: Position): Cursor {
    return new Cursor(start, this.stop, this.desiredColumn);
  }

  public toString(): string {
    return `[${this.start.toString()} | ${this.stop.toString()}]`;
  }

  public validate(document: TextDocument): Cursor {
    return new Cursor(
      document.validatePosition(this.start),
      document.validatePosition(this.stop),
      this.desiredColumn,
    );
  }
}
