import * as assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import * as path from 'node:path';
import {
    CodeLens,
    commands,
    languages,
    Location,
    Position,
    Range,
    TextDocument,
    window,
    workspace,
    WorkspaceEdit,
} from 'vscode';
import { openQueries, sqlcj, waitUntil } from './support';

const QUERY = 'FindUserByEmail';
const METHOD = 'findUserByEmail';

export async function run(): Promise<void> {
    await waitUntil('the extension is active', () => sqlcj()?.isActive === true);

    const queries = await openQueries();
    const packageDirectory = path.join(
        workspace.workspaceFolders![0].uri.fsPath,
        'target/generated-sources/sqlcj/com/example/app/db',
    );
    const repository = await workspace.openTextDocument(
        path.join(packageDirectory, 'repositories', 'UserRepository.java'),
    );
    // The name is in a comment and in strings too, but only its declaration has a parameter.
    const method = rangeOf(repository, METHOD, `${METHOD}(String email)`);

    await assertLeadsToMethod(queries, repository, method);

    await insert(queries, new Position(0, 0), '-- Two lines that are\n-- not saved\n\n');
    await assertLeadsToMethod(queries, repository, method);

    await insert(
        queries,
        queries.positionAt(queries.getText().length),
        '\n-- name: FindUserByName :optional\nSELECT *\nFROM users\nWHERE nmae = :name;\n',
    );
    await waitUntil('the error is marked', () =>
        languages.getDiagnostics(queries.uri).some(diagnostic => queries.getText(diagnostic.range) === 'nmae'),
    );
    await assertLeadsToMethod(queries, repository, method);

    await window.showTextDocument(repository);
    await waitUntil('the method has a link', async () => (await links(repository)).length > 0);

    const [link, ...others] = await links(repository);

    assert.equal(others.length, 0);
    assert.equal(link.command?.title, 'Go to SQL Query');
    assert.deepEqual(link.range, method);

    await commands.executeCommand(link.command.command, ...(link.command.arguments ?? []));
    await waitUntil('the query is selected', () => {
        const editor = window.activeTextEditor;

        return editor?.document === queries && editor.selection.isEqual(rangeOf(queries, QUERY));
    });
    assert.ok(queries.isDirty);

    // The provider has answered above, so an empty answer is no early one.
    for (const file of ['OrderRepository.java', 'repositories/OrderRepository.java']) {
        assert.deepEqual(await links(await writeRepository(path.join(packageDirectory, file))), [], file);
    }
}

/** Waits until the query's name leads somewhere, and checks that it is only the method. */
async function assertLeadsToMethod(queries: TextDocument, repository: TextDocument, method: Range): Promise<void> {
    let targets: Location[] = [];

    await waitUntil('the query leads to a method', async () => {
        targets = await commands.executeCommand<Location[]>(
            'vscode.executeDefinitionProvider',
            queries.uri,
            rangeOf(queries, QUERY).start,
        );

        return targets.length > 0;
    });

    assert.equal(targets.length, 1);
    assert.equal(targets[0].uri.fsPath, repository.uri.fsPath);
    assert.deepEqual(targets[0].range, method);
    assert.equal(repository.getText(targets[0].range), METHOD);
}

async function links(document: TextDocument): Promise<CodeLens[]> {
    return commands.executeCommand<CodeLens[]>('vscode.executeCodeLensProvider', document.uri);
}

/** A repository that sqlcj did not generate. */
async function writeRepository(file: string): Promise<TextDocument> {
    writeFileSync(file, `public class OrderRepository {\n    public void ${METHOD}(String email) {\n    }\n}\n`);

    return workspace.openTextDocument(file);
}

async function insert(document: TextDocument, position: Position, text: string): Promise<void> {
    const edit = new WorkspaceEdit();

    edit.insert(document.uri, position, text);
    assert.ok(await workspace.applyEdit(edit));
}

/** Where a word is, at the start of a text that the document holds once. */
function rangeOf(document: TextDocument, word: string, text = word): Range {
    const parts = document.getText().split(text);

    assert.equal(parts.length, 2);

    return new Range(document.positionAt(parts[0].length), document.positionAt(parts[0].length + word.length));
}
