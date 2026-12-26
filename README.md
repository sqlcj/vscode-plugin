# sqlcj for Visual Studio Code

[sqlcj](https://github.com/sqlcj/sqlcj) generates type-safe Java code from your
PostgreSQL queries. This extension shows the errors sqlcj finds in your query
and schema files while you type, before you save:

```sql
-- name: FindUserByEmail :optional
SELECT *
FROM users
WHERE emial = :email;
```

Here `emial` is underlined, because `users` has no such column.

## Requirements

- Java 17 or later. The extension looks in the setting `sqlcj.java.home`, then
  in `JAVA_HOME`, and then in `PATH`.
- A folder with a `sqlcj.yaml` or `sqlcj.yml`, at any depth. After you add the
  first one to an open folder, reload the window.
- A trusted folder. The extension stays off in
  [Restricted Mode](https://code.visualstudio.com/docs/editor/workspace-trust).

## Settings

| Setting | Value |
| --- | --- |
| `sqlcj.java.home` | The absolute path of the home directory of a Java 17 or later |
| `sqlcj.server.jar` | The absolute path of a sqlcj language server JAR to use instead of the one in the extension |

Both belong in your user settings. The settings of a workspace cannot set them,
because they decide which program runs. Reload the window after a change, with
**Developer: Reload Window** in the Command Palette.

## When nothing is underlined

Open the output channel `sqlcj`. It names the Java and the server that were
started, every Java that was skipped, and the errors of the server.

## License

[Apache License 2.0](LICENSE). [NOTICE](NOTICE) names the software in the
extension.
