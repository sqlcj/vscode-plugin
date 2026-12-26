import * as assert from 'node:assert/strict';
import { workspace } from 'vscode';
import { openQueries, pause, sqlcj } from './support';

export async function run(): Promise<void> {
    await openQueries();
    await pause(3_000);

    assert.equal(workspace.isTrusted, false);
    // VS Code may hide an extension that it disabled.
    assert.ok(!sqlcj()?.isActive);
}
