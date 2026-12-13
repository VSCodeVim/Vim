import * as assert from 'assert';
import childProcess from 'child_process';
import fs from 'fs';
import * as path from 'path';
import * as sinon from 'sinon';
import { NeovimValidator } from '../../../src/configuration/validators/neovimValidator';
import { Configuration } from '../../testConfiguration';

suite('Neovim Validator', () => {
  let sandbox: sinon.SinonSandbox;
  let oldPath: string | undefined;

  setup(() => {
    sandbox = sinon.createSandbox();
    oldPath = process.env.PATH;
  });

  teardown(() => {
    sandbox.restore();
    if (oldPath === undefined) {
      delete process.env.PATH;
    } else {
      process.env.PATH = oldPath;
    }
  });

  test('neovim enabled without path', async () => {
    // setup
    const configuration = new Configuration();
    configuration.enableNeovim = true;
    configuration.neovimPath = '';

    process.env.PATH = '';

    // test
    const validator = new NeovimValidator();
    const actual = await validator.validate(configuration);
    validator.disable(configuration);

    // assert
    assert.strictEqual(actual.numErrors, 1);
    assert.strictEqual(actual.hasError, true);
    assert.strictEqual(configuration.enableNeovim, false);
  });

  test('neovim enabled with nvim in path', async () => {
    // setup
    const configuration = new Configuration();
    configuration.enableNeovim = true;
    configuration.neovimPath = '';

    process.env.PATH = `/usr/bin${path.delimiter}/some/other/path`;
    const nvimPath = path.join('/usr/bin', process.platform === 'win32' ? 'nvim.exe' : 'nvim');
    sandbox.stub(fs, 'existsSync').withArgs(nvimPath).returns(true);
    const execFile = sandbox.stub(childProcess, 'execFile');
    // Fail any unexpected call rather than leaving validate() waiting forever
    execFile.yields(new Error('unexpected execFile call'));
    execFile.withArgs(nvimPath, sinon.match.array).yields(null);

    // test
    const validator = new NeovimValidator();
    const actual = await validator.validate(configuration);

    // assert
    assert.strictEqual(actual.numErrors, 0);
    assert.strictEqual(configuration.enableNeovim, true);
    assert.strictEqual(configuration.neovimPath, nvimPath);
  });

  test('neovim enabled but nvim --version times out', async () => {
    // setup
    const configuration = new Configuration();
    configuration.enableNeovim = true;
    configuration.neovimPath = '/usr/bin/nvim';

    sandbox
      .stub(childProcess, 'execFile')
      .yields(Object.assign(new Error('Command failed'), { killed: true }));

    // test
    const validator = new NeovimValidator();
    const actual = await validator.validate(configuration);

    // assert
    assert.strictEqual(actual.numErrors, 1);
    const message = actual.get()[0].message;
    assert.ok(message.includes("didn't respond"), message);
    assert.ok(!message.includes('Invalid neovimPath'), message);
  });

  test('neovim disabled', async () => {
    // setup
    const configuration = new Configuration();
    configuration.enableNeovim = false;
    configuration.neovimPath = '';

    // test
    const validator = new NeovimValidator();
    const actual = await validator.validate(configuration);

    // assert
    assert.strictEqual(actual.numErrors, 0);
  });
});
