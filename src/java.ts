import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import * as path from 'node:path';
import { promisify } from 'node:util';

const OLDEST_VERSION = 17;

const JAVA = process.platform === 'win32' ? 'java.exe' : 'java';

/**
 * The absolute path of the first usable Java: the one in the given home directory, in JAVA_HOME, or
 * in PATH. Every rejected one is logged.
 *
 * @param cwd the directory Java is started in
 */
export async function findJava(
    home: string,
    env: NodeJS.ProcessEnv,
    cwd: string,
    log: (message: string) => void,
): Promise<string | undefined> {
    const candidates: string[] = [];

    if (home) {
        const java = path.join(home, 'bin', JAVA);

        if (path.isAbsolute(java) && existsSync(java)) {
            candidates.push(java);
        } else {
            log(`sqlcj.java.home names no Java: ${home}`);
        }
    }

    if (env.JAVA_HOME) {
        candidates.push(path.join(env.JAVA_HOME, 'bin', JAVA));
    }

    for (const directory of (env.PATH ?? '').split(path.delimiter)) {
        candidates.push(path.join(directory, JAVA));
    }

    for (const java of candidates) {
        // A relative path could lead into the workspace, which must not decide what runs.
        if (!path.isAbsolute(java) || !existsSync(java)) {
            continue;
        }

        const problem = await problemOf(java, cwd);

        if (problem === undefined) {
            return java;
        }

        log(`Skipped ${java}: ${problem}`);
    }

    return undefined;
}

/** Why a Java cannot run the server, or undefined when it can. */
async function problemOf(java: string, cwd: string): Promise<string | undefined> {
    try {
        const { stderr } = await promisify(execFile)(java, ['-XshowSettings:properties', '-version'], {
            cwd,
            timeout: 10_000,
        });
        const version = /^\s*java\.specification\.version = (\S+)/m.exec(stderr)?.[1];

        if (version === undefined) {
            return 'it does not tell its version';
        }

        // Java 8 calls itself 1.8.
        return Number(version) >= OLDEST_VERSION
            ? undefined
            : `it is Java ${version}, and sqlcj needs Java ${OLDEST_VERSION} or later`;
    } catch (error) {
        return error instanceof Error ? error.message : String(error);
    }
}
