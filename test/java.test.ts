import * as assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { findJava } from '../src/java';

let directory: string;
let logged: string[];

beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'sqlcj-java-'));
    logged = [];
});

afterEach(() => rmSync(directory, { recursive: true }));

/** Creates a Java home whose Java only tells its version. */
function javaHome(name: string, version: string): string {
    const home = path.join(directory, name);

    mkdirSync(path.join(home, 'bin'), { recursive: true });
    writeFileSync(
        path.join(home, 'bin', 'java'),
        `#!/bin/sh\necho "    java.specification.version = ${version}" >&2\n`,
        { mode: 0o755 },
    );

    return home;
}

function find(home: string, javaHome?: string, ...searched: string[]): Promise<string | undefined> {
    return findJava(
        home,
        { JAVA_HOME: javaHome, PATH: searched.join(path.delimiter) },
        directory,
        message => logged.push(message),
    );
}

test('takes the setting, then JAVA_HOME, then PATH', async () => {
    const setting = javaHome('setting', '17');
    const environment = javaHome('environment', '21');
    const first = path.join(javaHome('first', '17'), 'bin');
    const second = path.join(javaHome('second', '25'), 'bin');

    assert.equal(await find(setting, environment, first, second), path.join(setting, 'bin', 'java'));
    assert.equal(await find('', environment, first, second), path.join(environment, 'bin', 'java'));
    assert.equal(await find('', undefined, first, second), path.join(first, 'java'));
    assert.deepEqual(logged, []);
});

test('skips and logs a Java that is too old or does not run', async () => {
    const eight = javaHome('eight', '1.8');
    const broken = javaHome('broken', '17');
    const good = path.join(javaHome('good', '17'), 'bin');

    writeFileSync(path.join(broken, 'bin', 'java'), '#!/bin/sh\nexit 1\n');

    assert.equal(await find(eight, broken, good), path.join(good, 'java'));
    assert.equal(logged.length, 2);
    assert.ok(logged[0].includes(path.join(eight, 'bin', 'java')) && logged[0].includes('Java 1.8'), logged[0]);
    assert.ok(logged[1].includes(path.join(broken, 'bin', 'java')), logged[1]);
});

test('logs a setting that names no Java', async () => {
    const good = javaHome('good', '17');
    const missing = path.join(directory, 'missing');

    assert.equal(await find(missing, good), path.join(good, 'bin', 'java'));
    assert.equal(logged.length, 1);
    assert.ok(logged[0].includes(missing), logged[0]);
});

test('skips relative paths', async () => {
    const relative = path.relative(process.cwd(), javaHome('relative', '17'));

    assert.equal(await find(relative, relative, path.join(relative, 'bin')), undefined);
});

test('finds none', async () => {
    assert.equal(await find('', undefined, directory), undefined);
});
