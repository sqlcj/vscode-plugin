import { downloadAndUnzipVSCode, resolveCliArgsFromVSCodeExecutablePath, runTests } from '@vscode/test-electron';
import { execFile, execFileSync } from 'node:child_process';
import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import * as path from 'node:path';
import { Writable } from 'node:stream';
import { promisify } from 'node:util';
import { createJava } from './fakeJava';

const root = path.join(__dirname, '..', '..');
const manifest = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const vsix = path.join(root, `${manifest.name}-${manifest.version}.vsix`);

/** One start of VS Code, with directories of its own. */
interface Start {
    /** The name of the test in the directory vscode. */
    name: string;
    trust?: boolean;
    /** Changes the workspace, and gives the user settings the start needs. */
    prepare: (workspace: string, fake: Fake) => object;
}

/** A Java that only leaves a trace of its run, and a corrupt JAR. */
interface Fake {
    settings: { 'sqlcj.java.home': string; 'sqlcj.server.jar': string };
    trace: string;
}

const starts: Start[] = [
    {
        name: 'project',
        prepare: (workspace, fake) => {
            mkdirSync(path.join(workspace, '.vscode'));
            writeFileSync(path.join(workspace, '.vscode', 'settings.json'), JSON.stringify(fake.settings));
            return {};
        },
    },
    {
        name: 'noConfiguration',
        prepare: workspace => {
            rmSync(path.join(workspace, 'sqlcj.yaml'));
            return {};
        },
    },
    {
        name: 'untrusted',
        trust: true,
        // User settings would be obeyed, so only the missing trust keeps the Java from running.
        prepare: (_, fake) => ({ ...fake.settings, 'security.workspace.trust.startupPrompt': 'never' }),
    },
    {
        name: 'brokenServer',
        prepare: (_, fake) => ({ 'sqlcj.server.jar': fake.settings['sqlcj.server.jar'] }),
    },
    {
        name: 'navigation',
        prepare: workspace => {
            // The JAR in the package holds the compiler's command line too.
            execFileSync('java', [
                '-cp',
                path.join(root, 'server', 'sqlcj-language-server.jar'),
                'org.sqlcj.Main',
                'generate',
                '--config',
                path.join(workspace, 'sqlcj.yaml'),
            ]);
            return {};
        },
    },
];

function createFake(directory: string): Fake {
    const home = path.join(directory, 'java');
    const jar = path.join(directory, 'corrupt.jar');
    const trace = path.join(directory, 'trace');

    createJava(home, '17', trace);
    writeFileSync(jar, 'not a JAR');

    return { settings: { 'sqlcj.java.home': home, 'sqlcj.server.jar': jar }, trace };
}

async function run(start: Start, executable: string, directory: string): Promise<void> {
    const workspace = path.join(directory, 'workspace');
    const data = path.join(directory, 'data');
    const stub = path.join(directory, 'stub');
    // Whatever its directories are, VS Code adapts .vscode/argv.json in the home directory to the
    // telemetry setting.
    const home = path.join(directory, 'home');
    const env = { HOME: home, USERPROFILE: home };
    const fake = createFake(path.join(directory, 'fake'));

    cpSync(path.join(root, 'sample'), workspace, { recursive: true });
    mkdirSync(home);
    mkdirSync(path.join(data, 'User'), { recursive: true });
    writeFileSync(
        path.join(data, 'User', 'settings.json'),
        JSON.stringify({
            'extensions.autoCheckUpdates': false,
            'extensions.autoUpdate': false,
            'telemetry.telemetryLevel': 'off',
            'update.mode': 'none',
            ...start.prepare(workspace, fake),
        }),
    );

    // An extension under development ignores trust and missing libraries, so VS Code gets an empty
    // one, and sqlcj is installed.
    mkdirSync(stub);
    writeFileSync(
        path.join(stub, 'package.json'),
        JSON.stringify({ name: 'stub', publisher: 'stub', version: '0.0.0', engines: { vscode: '*' } }),
    );

    const profile = [`--user-data-dir=${data}`, `--extensions-dir=${path.join(directory, 'extensions')}`];
    const [cli, ...cliArgs] = resolveCliArgsFromVSCodeExecutablePath(executable, { reuseMachineInstall: true });

    // On Windows the command line of VS Code is a batch file, which only a shell can run.
    const shell = process.platform === 'win32';

    await promisify(execFile)(shell ? `"${cli}"` : cli, [...cliArgs, ...profile, '--install-extension', vsix], {
        env: { ...process.env, ...env },
        shell,
    });

    const printed: Buffer[] = [];
    const output = new Writable({
        write: (chunk, _encoding, done) => {
            printed.push(chunk);
            done();
        },
    });

    try {
        await runTests({
            vscodeExecutablePath: executable,
            extensionDevelopmentPath: stub,
            extensionTestsPath: path.join(__dirname, 'vscode', `${start.name}.js`),
            extensionTestsEnv: { ...env, SQLCJ_TEST_DATA: data },
            launchArgs: [workspace, ...profile, ...(process.platform === 'linux' ? ['--ozone-platform=x11'] : [])],
            enableWorkspaceTrust: start.trust,
            stdout: output,
            stderr: output,
        });

        if (start.name !== 'brokenServer' && existsSync(fake.trace)) {
            throw new Error('The fake Java ran');
        }
    } catch (error) {
        console.error(Buffer.concat(printed).toString());
        throw error;
    }
}

async function main(): Promise<void> {
    // These variables would open the windows on the desktop, or join a VS Code that already runs.
    for (const name of Object.keys(process.env)) {
        if (name === 'WAYLAND_DISPLAY' || /^(VSCODE|ELECTRON)_/.test(name)) {
            delete process.env[name];
        }
    }

    const executable =
        process.env.SQLCJ_TEST_VSCODE ??
        (await downloadAndUnzipVSCode({
            version: manifest.engines.vscode.replace('^', ''),
            cachePath: path.join(root, '.vscode-test'),
        }));

    // Short, because VS Code creates a socket in it, and the path of a socket is limited. The one
    // that macOS gives is too long. The real path, because VS Code and the tests compare paths.
    const temporary = realpathSync.native(process.platform === 'darwin' ? '/tmp' : tmpdir());
    const directory = mkdtempSync(path.join(temporary, 'sqlcj-'));

    try {
        const results: PromiseSettledResult<void>[] = [];
        // Five at once are too many for a small machine.
        const atOnce = availableParallelism() < 8 ? 1 : starts.length;

        for (let first = 0; first < starts.length; first += atOnce) {
            const group = starts.slice(first, first + atOnce);

            results.push(
                ...(await Promise.allSettled(
                    group.map(start => run(start, executable, path.join(directory, start.name))),
                )),
            );
        }

        results.forEach((result, index) => {
            const passed = result.status === 'fulfilled';

            console.log(`${passed ? 'passed' : 'FAILED'}: ${starts[index].name}${passed ? '' : `: ${result.reason}`}`);

            if (!passed) {
                process.exitCode = 1;
            }
        });
    } finally {
        rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
}

void main();
