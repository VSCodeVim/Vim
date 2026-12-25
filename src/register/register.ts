import { mkdirAsync, readFileAsync, writeFileAsync } from 'platform/fs';
import type { SerializedAction } from '../actions/types';
import { Globals } from '../globals';
import { Logger } from '../util/logger';
import { RecordedState } from './../state/recordedState';
import { SavedAction } from './../state/savedAction';
import { VimState } from './../state/vimState';
import { Clipboard } from './../util/clipboard';

/**
 * This is included in the register file.
 * Whenever the format saved to disk changes, so should this.
 */
const REGISTER_FORMAT_VERSION = '1.1';

/**
 * Versions that can be read. Version 1.0 had no way to save macros, but its text is the same.
 */
const READABLE_REGISTER_FORMAT_VERSIONS = ['1.0', REGISTER_FORMAT_VERSION];

/**
 * There are two different modes of copy/paste in Vim - copy by character
 * and copy by line. Copy by line typically happens in Visual Line mode, but
 * also shows up in some other actions that work over lines (most notably dd,
 * yy).
 */
export enum RegisterMode {
  CharacterWise,
  LineWise,
  BlockWise,
}

export type RegisterContent = string | RecordedState;

export interface IRegisterContent {
  text: RegisterContent;
  registerMode: RegisterMode;
}

/**
 * How the content of a register is saved to disk.
 */
type SavedRegisterContent = { registerMode: RegisterMode } & (
  { text: string } | { macro: SerializedAction[] }
);

export class Register {
  private static readonly specialRegisters: readonly string[] = [
    '"', // Unnamed (default)
    '*', // Clipboard
    '+', // Clipboard
    '.', // Last inserted text
    '-', // Last deleted text less than a line
    '/', // Most recently executed search
    ':', // Most recently executed command
    '%', // Current file path (relative to workspace root)
    '#', // Previous file path (relative to workspace root)
    '_', // Black hole (always empty)
    '=', // Expression register
  ];

  private static registers: Map<string, IRegisterContent[]>;

  /**
   * Puts given content in the currently selected register, using the current RegisterMode.
   *
   * @param copyToUnnamed: If true, set the unnamed register (") as well
   */
  public static put(
    vimState: VimState,
    content: RegisterContent,
    multicursorIndex?: number,
    copyToUnnamed?: boolean,
  ): void {
    const register = vimState.recordedState.registerName;

    if (!Register.isValidRegister(register)) {
      throw new Error(`Invalid register ${register}`);
    }

    if (Register.isBlackHoleRegister(register) || Register.isReadOnlyRegister(register)) {
      return;
    }

    if (Register.isValidUppercaseRegister(register)) {
      Register.appendToRegister(vimState, register.toLowerCase(), content, multicursorIndex ?? 0);
    } else {
      Register.overwriteRegister(vimState, register, content, multicursorIndex ?? 0);
    }

    if (copyToUnnamed && register !== '"') {
      Register.registers.set('"', Register.registers.get(register)!);
    }
  }

  public static isValidRegister(register: string): boolean {
    return (
      Register.isValidLowercaseRegister(register) ||
      Register.isValidUppercaseRegister(register) ||
      /^[0-9]$/.test(register) ||
      this.specialRegisters.includes(register)
    );
  }

  public static isValidRegisterForMacro(register: string): boolean {
    return /^[a-zA-Z0-9:]$/.test(register);
  }

  private static isBlackHoleRegister(registerName: string): boolean {
    return registerName === '_';
  }

  private static isClipboardRegister(registerName: string): boolean {
    return registerName === '*' || registerName === '+';
  }

  private static isReadOnlyRegister(registerName: string): boolean {
    return ['.', '%', ':', '#', '/'].includes(registerName);
  }

  private static isValidLowercaseRegister(register: string): boolean {
    return /^[a-z]$/.test(register);
  }

  public static isValidUppercaseRegister(register: string): boolean {
    return /^[A-Z]$/.test(register);
  }

  /**
   * Puts the content at the specified index of the multicursor Register.
   * If multicursorIndex === 0, the register will be completely overwritten. Otherwise, just that index will be.
   */
  public static overwriteRegister(
    vimState: VimState,
    register: string,
    content: RegisterContent,
    multicursorIndex: number,
  ): void {
    if (multicursorIndex === 0 || !Register.registers.has(register)) {
      Register.registers.set(register, []);
    }

    Register.registers.get(register)![multicursorIndex] = {
      registerMode: vimState.currentRegisterMode,
      text: content,
    };

    if (
      multicursorIndex === 0 &&
      this.isClipboardRegister(register) &&
      !(content instanceof RecordedState)
    ) {
      void Clipboard.Copy(content);
    }

    this.processNumberedRegisters(vimState, content);
  }

  /**
   * Appends the content at the specified index of the multicursor Register.
   */
  private static appendToRegister(
    vimState: VimState,
    register: string,
    content: RegisterContent,
    multicursorIndex: number,
  ): void {
    if (!Register.registers.has(register)) {
      Register.registers.set(register, []);
    }

    const contentByCursor = Register.registers.get(register)!;
    const oldContent = contentByCursor[multicursorIndex];
    if (oldContent === undefined) {
      contentByCursor[multicursorIndex] = {
        registerMode: vimState.currentRegisterMode,
        text: content,
      };
    } else {
      // Line-wise trumps other RegisterModes
      const registerMode =
        vimState.currentRegisterMode === RegisterMode.LineWise
          ? RegisterMode.LineWise
          : oldContent.registerMode;
      let newText: RegisterContent;
      if (oldContent.text instanceof RecordedState || content instanceof RecordedState) {
        newText = oldContent.text;
      } else {
        newText = oldContent.text + (registerMode === RegisterMode.LineWise ? '\n' : '') + content;
      }
      contentByCursor[multicursorIndex] = {
        registerMode,
        text: newText,
      };
    }

    if (multicursorIndex === 0 && this.isClipboardRegister(register)) {
      const newContent = contentByCursor[multicursorIndex].text;
      if (!(newContent instanceof RecordedState)) {
        void Clipboard.Copy(newContent);
      }
    }
  }

  /**
   * Updates a readonly register's content. This is the only way to do so.
   */
  public static setReadonlyRegister(
    register: '.' | '%' | ':' | '#' | '/',
    content: RegisterContent,
  ) {
    Register.registers.set(register, [
      {
        text: content,
        registerMode: RegisterMode.CharacterWise,
      },
    ]);
  }

  /**
   * Handles special cases for Yank- and DeleteOperator.
   */
  private static processNumberedRegisters(vimState: VimState, content: RegisterContent): void {
    // Find the operator, or else the last command, of the current actions
    const { recordedState } = vimState;
    const baseOperator =
      recordedState.operator ??
      recordedState.actionsRun.findLast((a) => a.actionType === 'command');
    if (!baseOperator) {
      return;
    }

    if (baseOperator.name === 'yank_op' || baseOperator.name === 'yank_full_line') {
      // 'yank' to 0 only if no register was specified
      const registerCommand = vimState.recordedState.actionsRun.find((value) => {
        return value.name === 'cmd_register';
      });

      if (!registerCommand) {
        Register.registers.set('0', [
          {
            text: content,
            registerMode: vimState.currentRegisterMode,
          },
        ]);
      }
    } else if (
      (baseOperator.name === 'delete_op' ||
        baseOperator.name === 'delete_char' ||
        baseOperator.name === 'delete_last_char' ||
        baseOperator.name === 'delete_char_visual_line_mode' ||
        baseOperator.name === 'delete_char_with_del') &&
      !vimState.isReplayingMacro
    ) {
      if (
        !content.toString().match(/\n/g) &&
        vimState.currentRegisterMode !== RegisterMode.LineWise
      ) {
        Register.registers.set('-', [
          {
            text: content,
            registerMode: RegisterMode.CharacterWise,
          },
        ]);
      } else {
        // shift 'delete-history' register
        for (let index = 9; index > 1; index--) {
          const previous = Register.registers.get(String(index - 1));
          if (previous) {
            Register.registers.set(String(index), { ...previous });
          }
        }

        // Paste last delete into register '1'
        Register.registers.set('1', [
          {
            text: content,
            registerMode: vimState.currentRegisterMode,
          },
        ]);
      }
    }
  }

  /**
   * @returns content of the given register
   */
  public static async get(
    register: string,
    multicursorIndex = 0,
  ): Promise<IRegisterContent | undefined> {
    if (Register.isClipboardRegister(register)) {
      const contentByCursor = Register.registers.get(register);
      const clipboardContent = (await Clipboard.Paste()).replace(/\r\n/g, '\n');
      const currentRegisterContent = (contentByCursor?.[0]?.text as string)?.replace(/\r\n/g, '\n');
      if (currentRegisterContent !== clipboardContent) {
        // System clipboard seems to have changed
        const registerContent = {
          text: clipboardContent,
          registerMode: RegisterMode.CharacterWise,
        };
        Register.registers.set(register, [registerContent]);
      }
    }

    return Register._get(register, multicursorIndex);
  }

  /**
   * @returns content of the given register
   *
   * NOTE: The clipboard register is silently converted to the unnamed register
   */
  public static getSync(register: string, multicursorIndex = 0): IRegisterContent | undefined {
    if (Register.isClipboardRegister(register)) {
      register = '"';
    }

    return Register._get(register, multicursorIndex);
  }

  private static _get(register: string, multicursorIndex: number): IRegisterContent | undefined {
    if (!Register.isValidRegister(register)) {
      throw new Error(`Invalid register ${register}`);
    }

    register = register.toLowerCase();

    const contentByCursor = Register.registers.get(register);
    if (contentByCursor === undefined) {
      return undefined;
    }

    // Default to first cursor if the requested multicursor index doesn't exist
    return contentByCursor[multicursorIndex] ?? contentByCursor[0];
  }

  public static has(register: string): boolean {
    return Register.registers.has(register);
  }

  public static getKeys(): string[] {
    return [...Register.registers.keys()];
  }

  public static clearAllRegisters(): void {
    Register.registers.clear();
  }

  public static async saveToDisk(supportNode: boolean): Promise<void> {
    if (supportNode) {
      const serializableRegisters = new Array<[string, SavedRegisterContent[]]>();
      for (const [name, contentByCursor] of Register.registers) {
        // Not macros, though `.` and `:` hold a RecordedState too
        if (
          Register.isReadOnlyRegister(name) &&
          contentByCursor.some(({ text }) => text instanceof RecordedState)
        ) {
          continue;
        }

        serializableRegisters.push([
          name,
          contentByCursor.map(({ text, registerMode }) =>
            text instanceof RecordedState
              ? { registerMode, macro: text.actionsRun.map((action) => action.serialize()) }
              : { registerMode, text },
          ),
        ]);
      }
      const path = await import('path');
      // VS Code doesn't create the extension's global storage directory
      await mkdirAsync(Globals.extensionStoragePath, { recursive: true });
      await writeFileAsync(
        path.join(Globals.extensionStoragePath, '.registers'),
        JSON.stringify({
          version: REGISTER_FORMAT_VERSION,
          registers: serializableRegisters,
        }),
        'utf8',
      );
    }
  }

  public static async loadFromDisk(supportNode: boolean): Promise<void> {
    Register.registers = new Map();
    if (supportNode) {
      const path = await import('path');
      const registersPath = path.join(Globals.extensionStoragePath, '.registers');
      let savedRegisters: string;
      try {
        savedRegisters = await readFileAsync(registersPath, 'utf8');
      } catch (err) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        if (err.code === 'ENOENT') {
          Logger.debug(`Registers file does not exist. path=${registersPath}`);
        } else {
          Logger.warn(`Failed to load registers. path=${registersPath} err=${err}.`);
        }
        return;
      }

      try {
        const { version, registers } = JSON.parse(savedRegisters) as {
          version: string;
          registers: Array<[string, Array<SavedRegisterContent | null>]>;
        };
        if (READABLE_REGISTER_FORMAT_VERSIONS.includes(version)) {
          for (const [name, savedByCursor] of registers) {
            const contentByCursor: IRegisterContent[] = [];
            for (const [index, saved] of savedByCursor.entries()) {
              // JSON has `null` for cursors without content
              const content = saved ? Register.deserialize(name, saved) : undefined;
              if (content) {
                contentByCursor[index] = content;
              }
            }
            if (contentByCursor.length > 0) {
              Register.registers.set(name, contentByCursor);
            }
          }
        }
      } catch (err) {
        Logger.warn(`Failed to parse registers. path=${registersPath} err=${err}.`);
      }
    }
  }

  private static deserialize(
    name: string,
    saved: SavedRegisterContent,
  ): IRegisterContent | undefined {
    const { registerMode } = saved;
    if ('macro' in saved) {
      const macro = new RecordedState();
      macro.registerName = name;
      macro.actionsRun = saved.macro.map((action) => new SavedAction(action));
      return { registerMode, text: macro };
    }

    // Version 1.0 saved macros as objects that can't be run
    return typeof saved.text === 'string' ? { registerMode, text: saved.text } : undefined;
  }
}
