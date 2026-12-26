import * as path from 'node:path';
import { ExtensionContext, window, workspace } from 'vscode';
import { CloseAction, ErrorHandler, LanguageClient } from 'vscode-languageclient/node';
import { findJava } from './java';

let client: LanguageClient | undefined;

export async function activate(context: ExtensionContext): Promise<void> {
    const output = window.createOutputChannel('sqlcj', { log: true });

    context.subscriptions.push(output);

    const settings = workspace.getConfiguration('sqlcj');
    const cwd = context.extensionPath;
    const java = await findJava(settings.get('java.home', ''), process.env, cwd, message => output.warn(message));

    if (java === undefined) {
        void window.showErrorMessage(
            'sqlcj found no Java 17 or later. Set sqlcj.java.home to the home directory of one and reload the window.',
        );
        return;
    }

    const jar = settings.get('server.jar', '') || path.join(cwd, 'server', 'sqlcj-language-server.jar');

    output.info(`Java: ${java}`);
    output.info(`Server: ${jar}`);

    let running = false;

    client = new LanguageClient(
        'sqlcj',
        { command: java, args: ['-jar', jar], options: { cwd } },
        {
            // By name, because the language of a SQL file depends on the installed extensions.
            documentSelector: [{ scheme: 'file', pattern: '**/{*.sql,sqlcj.yaml,sqlcj.yml}' }],
            outputChannel: output,
            // A server that never started would fail again, so it is not restarted, and the failed
            // start shows the only message.
            initializationFailedHandler: () => false,
            errorHandler: {
                error: async (...failure) => ({ ...(await restarts.error(...failure)), handled: true }),
                closed: () => (running ? restarts.closed() : { action: CloseAction.DoNotRestart, handled: true }),
            },
        },
    );

    const restarts: ErrorHandler = client.createDefaultErrorHandler();

    try {
        await client.start();
        running = true;
    } catch {
        // The client has shown and logged the failure.
    }
}

export async function deactivate(): Promise<void> {
    if (client?.isRunning()) {
        await client.stop();
    }
}
