import * as assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { languages, Range, TextDocument, workspace, WorkspaceEdit } from 'vscode';
import { openQueries, sqlcj, waitUntil } from './support';

export async function run(): Promise<void> {
    await waitUntil('the extension is active', () => sqlcj()?.isActive === true);

    const document = await openQueries();

    await replace(document, 'WHERE email', 'WHERE emial');
    await waitUntil('the word is marked', () => isMarked(document, 'emial', 3));

    await replace(document, '-- name', '\n\n-- name');
    await waitUntil('the mark has moved', () => isMarked(document, 'emial', 5));

    await replace(document, 'WHERE emial', 'WHERE email');
    await waitUntil('the mark is gone', () => isClean(document));

    await languages.setTextDocumentLanguage(document, 'plaintext');
    await replace(document, 'WHERE email', 'WHERE emali');
    await waitUntil('the word is marked in plain text', () => isMarked(document, 'emali', 5));
    assert.equal(document.languageId, 'plaintext');

    await replace(document, 'WHERE emali', 'WHERE email');
    await waitUntil('the mark is gone in plain text', () => isClean(document));

    const [server] = servers();

    process.kill(server, 'SIGKILL');
    await waitUntil('the server is gone', () => !servers().includes(server));

    await replace(document, 'WHERE email', 'WHERE mail');
    await waitUntil('the word is marked after the restart', () => isMarked(document, 'mail', 5));

    assert.ok(document.isDirty);
}

async function replace(document: TextDocument, before: string, after: string): Promise<void> {
    const start = document.getText().indexOf(before);
    const edit = new WorkspaceEdit();

    assert.notEqual(start, -1);
    edit.replace(
        document.uri,
        new Range(document.positionAt(start), document.positionAt(start + before.length)),
        after,
    );
    assert.ok(await workspace.applyEdit(edit));
}

/** Whether the document has one mark, on exactly this word in this line. */
function isMarked(document: TextDocument, word: string, line: number): boolean {
    const diagnostics = languages.getDiagnostics(document.uri);

    return (
        diagnostics.length === 1 &&
        diagnostics[0].range.start.line === line &&
        document.getText(diagnostics[0].range) === word
    );
}

function isClean(document: TextDocument): boolean {
    return languages.getDiagnostics(document.uri).length === 0;
}

/** The language servers this extension host has started. */
function servers(): number[] {
    if (process.platform === 'win32') {
        const query =
            `ParentProcessId = ${process.pid} AND Name = 'java.exe' ` +
            "AND CommandLine LIKE '%sqlcj-language-server.jar%'";

        return execFileSync(
            'powershell',
            ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "${query}").ProcessId`],
            { encoding: 'utf8' },
        )
            .split(/\s+/)
            .filter(Boolean)
            .map(Number);
    }

    try {
        return execFileSync('pgrep', ['-P', String(process.pid), '-f', 'sqlcj-language-server.jar'], {
            encoding: 'utf8',
        })
            .trim()
            .split('\n')
            .map(Number);
    } catch {
        // pgrep fails when it finds none.
        return [];
    }
}
