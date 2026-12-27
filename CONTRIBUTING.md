# Contributing

## Requirements

- Node 24, version 24.5 or later. With [nvm](https://github.com/nvm-sh/nvm), run
  `nvm install` once, and `nvm use` in each new shell.
- A JDK, version 17 or later.
- For the tests on Linux, `xvfb-run` and `pgrep`.
- The JAR of the sqlcj language server. Build it in the
  [sqlcj](https://github.com/sqlcj/sqlcj) repository and copy it here. Git ignores
  it, and packaging fails without it.

```bash
mkdir -p server
cp ../sqlcj/sqlcj-language-server/target/sqlcj-language-server-*.jar server/sqlcj-language-server.jar
```

## Building and testing

```bash
npm ci
npm test
```

`npm test` packages the extension, tests the Java lookup, and then tests the
installed package in Visual Studio Code. It starts VS Code five times, on a
virtual screen and with temporary directories, so your own VS Code is not
touched. The first run downloads the oldest supported version to `.vscode-test/`.

macOS and Windows have no virtual screen, so there the windows open on yours:

```bash
npm run package
npm run test:java
npm run test:vscode
```

GitHub runs the tests on Linux, macOS, and Windows for every push to `master` and
every pull request.

To test on another version, name its executable:

```bash
SQLCJ_TEST_VSCODE=/usr/share/code/code npm test
```

## Trying it

Package the extension, install it with a profile of its own, generate the code of
a copy of the sample project, and open the copy with the same profile. It needs a
`HOME` of its own too, because VS Code keeps one file in `~/.vscode` for all
profiles:

```bash
npm run package
profile=$(mktemp -d)
cp -r sample "$profile/sample"
java -cp server/sqlcj-language-server.jar org.sqlcj.Main generate --config "$profile/sample/sqlcj.yaml"
HOME="$profile" code --user-data-dir "$profile/data" --extensions-dir "$profile/extensions" --install-extension sqlcj-0.1.0.vsix
HOME="$profile" code --user-data-dir "$profile/data" --extensions-dir "$profile/extensions" "$profile/sample"
```

Trust the folder when VS Code asks, open `db/users.sql`, and misspell `email` in
the last line. Then use **Go to Definition** on `FindUserByEmail`, and click
**Go to SQL Query** above the method that opens.
