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

Here `emial` is underlined, because `users` has no such column:

![The word emial is underlined, and sqlcj asks whether email was meant](images/errors.png)

New to sqlcj? The [quickstart](https://sqlcj.org/docs/latest/quickstart/) sets up a first project.

## Between a query and its method

- **From SQL to Java:** use **Go to Definition** (F12) on the name
  `FindUserByEmail` in the line `-- name:`. It opens the generated repository at
  the method `findUserByEmail`.
- **From Java to SQL:** click **Go to SQL Query** above the method in the
  generated repository. It opens the query file with the name `FindUserByEmail`
  selected.

![The link Go to SQL Query above the generated method findUserByEmail](images/link.png)

Generate the code with sqlcj first, and again after you rename a query. The
extension does not generate it.

Your own Java code reaches the SQL through the generated method: go to the
method's definition with your Java extension, and click the link there.

The setting `editor.codeLens` of VS Code hides the link when it is off.

## Requirements

- A JDK, version 17 or later. The extension looks in the setting
  `sqlcj.java.home`, then in `JAVA_HOME`, and then in `PATH`, and takes the first
  Java 17 or later. If that is a plain Java runtime without the compiler, errors
  are still underlined, but the ways between a query and its method are missing.
- A folder with a `sqlcj.yaml` or `sqlcj.yml`, at any depth. After you add the
  first one to an open folder, reload the window.
- A trusted folder. The extension stays off in
  [Restricted Mode](https://code.visualstudio.com/docs/editor/workspace-trust).

## Settings

| Setting | Value |
| --- | --- |
| `sqlcj.java.home` | The absolute path of the home directory of a JDK 17 or later |
| `sqlcj.server.jar` | The absolute path of a sqlcj language server JAR to use instead of the one in the extension |

Both belong in your user settings. The settings of a workspace cannot set them,
because they decide which program runs. Reload the window after a change, with
**Developer: Reload Window** in the Command Palette.

## When something is missing

If nothing is underlined, or a query and its method do not lead to each other,
open the output channel `sqlcj`. It names the Java and the server that were
started, every Java that was skipped, and the errors of the server. Once you try
to go from one to the other, it also says when the Java is no JDK.

## License

[Apache License 2.0](LICENSE). [NOTICE](NOTICE) names the software in the
extension.
