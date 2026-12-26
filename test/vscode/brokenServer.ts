import * as assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { pause, sqlcj, waitUntil } from './support';

export async function run(): Promise<void> {
    await waitUntil('the extension is active', () => sqlcj()?.isActive === true);
    await waitUntil('the start has failed', () => count("couldn't create connection to server") > 0);

    // Time for further starts, which must not come.
    await pause(3_000);

    assert.equal(count('Invalid or corrupt jarfile'), 1);
    assert.equal(count("couldn't create connection to server"), 1);
}

/** How often the log file of the output channel holds a text. */
function count(text: string): number {
    const logs = path.join(process.env.SQLCJ_TEST_DATA!, 'logs');
    const file = readdirSync(logs, { recursive: true, encoding: 'utf8' }).find(
        name => path.basename(name) === 'sqlcj.log',
    );

    return file === undefined ? 0 : readFileSync(path.join(logs, file), 'utf8').split(text).length - 1;
}
