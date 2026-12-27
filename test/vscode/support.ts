import * as path from 'node:path';
import { Extension, extensions, TextDocument, window, workspace } from 'vscode';

export function sqlcj(): Extension<void> | undefined {
    return extensions.getExtension('sqlcj.sqlcj');
}

export async function openQueries(): Promise<TextDocument> {
    const document = await workspace.openTextDocument(
        path.join(workspace.workspaceFolders![0].uri.fsPath, 'db', 'users.sql'),
    );

    await window.showTextDocument(document);

    return document;
}

export function pause(milliseconds: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, milliseconds));
}

export async function waitUntil(what: string, condition: () => boolean | Promise<boolean>): Promise<void> {
    const end = Date.now() + 30_000;

    while (!(await condition())) {
        if (Date.now() > end) {
            throw new Error(`Waited in vain until ${what}`);
        }

        await pause(50);
    }
}
