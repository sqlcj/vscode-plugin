import * as assert from 'node:assert/strict';
import { openQueries, pause, sqlcj } from './support';

export async function run(): Promise<void> {
    await openQueries();
    await pause(3_000);

    assert.equal(sqlcj()?.isActive, false);
}
