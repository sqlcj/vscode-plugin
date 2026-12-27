import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';

export const JAVA = process.platform === 'win32' ? 'java.exe' : 'java';

/**
 * Creates the home directory of a Java that only tells its version.
 *
 * @param trace a file that it creates when it runs
 */
export function createJava(home: string, version: string, trace?: string): void {
    const java = path.join(home, 'bin', JAVA);
    const line = `    java.specification.version = ${version}`;

    mkdirSync(path.dirname(java), { recursive: true });

    if (process.platform !== 'win32') {
        writeFileSync(java, `#!/bin/sh\n${trace ? `touch '${trace}'\n` : ''}echo "${line}" >&2\n`, { mode: 0o755 });

        return;
    }

    // Windows runs no script under the name java.exe, but every Windows has this compiler.
    const source = path.join(home, 'java.cs');
    const compiler = path.join(process.env.SystemRoot!, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');

    writeFileSync(
        source,
        `class Java {
            static void Main() {
                ${trace ? `System.IO.File.WriteAllText(@"${trace}", "");` : ''}
                System.Console.Error.WriteLine("${line}");
            }
        }`,
    );
    execFileSync(compiler, ['/nologo', `/out:${java}`, source]);
}
