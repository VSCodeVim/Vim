import { execFile } from 'child_process';
import { existsSync } from 'fs';
import * as path from 'path';
import * as process from 'process';
import { configurationValidator } from '../configurationValidator';
import { IConfiguration } from '../iconfiguration';
import { IConfigurationValidator, ValidatorResults } from '../iconfigurationValidator';

export class NeovimValidator implements IConfigurationValidator {
  private static readonly versionCheckTimeoutMs = 10000;

  async validate(config: IConfiguration): Promise<ValidatorResults> {
    const result = new ValidatorResults();

    if (config.enableNeovim) {
      let triedToParsePath = false;
      let timedOut = false;
      try {
        // Try to find nvim in path if it is not defined
        if (config.neovimPath === '') {
          const neovimExecutable = process.platform === 'win32' ? 'nvim.exe' : 'nvim';
          for (const dir of process.env.PATH?.split(path.delimiter) ?? []) {
            const testPath = path.join(dir, neovimExecutable);
            if (existsSync(testPath)) {
              config.neovimPath = testPath;
              triedToParsePath = true;
              break;
            }
          }
        }
        // Asynchronous, so the extension host isn't blocked while nvim starts
        await new Promise<void>((resolve, reject) => {
          execFile(
            config.neovimPath,
            ['--version'],
            { timeout: NeovimValidator.versionCheckTimeoutMs },
            (err: (Error & { killed?: boolean }) | null) => {
              if (err) {
                // The only thing that kills it is the timeout, which says nothing about the path
                timedOut = err.killed === true;
                reject(err);
              } else {
                resolve();
              }
            },
          );
        });
      } catch (e) {
        let errorMessage = timedOut
          ? `Neovim didn't respond to '--version' within ${NeovimValidator.versionCheckTimeoutMs / 1000} seconds. `
          : // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
            `Invalid neovimPath. ${e.message}.`;
        if (triedToParsePath) {
          errorMessage += `Tried to parse PATH ${config.neovimPath}.`;
        }
        result.append({
          level: 'error',
          message: errorMessage,
        });
      }
      // If Neovim config path doesn't exist, default to empty config path.
      if (config.neovimUseConfigFile && config.neovimConfigPath !== '') {
        if (!existsSync(config.neovimConfigPath)) {
          const warningMessage = `No config file found in neovimConfigPath. Neovim will search its default config path.`;
          config.neovimConfigPath = '';
          result.append({
            level: 'warning',
            message: warningMessage,
          });
        }
      }
    }

    return result;
  }

  disable(config: IConfiguration) {
    config.enableNeovim = false;
  }
}

configurationValidator.registerValidator(new NeovimValidator());
