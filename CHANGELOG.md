# Changelog

## 0.1.1

- Contains sqlcj 0.2.0. Its [changelog](https://github.com/sqlcj/sqlcj/blob/master/CHANGELOG.md)
  lists what changed.
- Marks the exact word at a syntax error, and the line of an error in a schema file
  or in `sqlcj.yaml`.
- Finds a second statement in a query, and a line that is almost a `-- name:` line.
- Shows a clear message for SQL that is nested very deeply. Before, old errors
  stayed on the screen.
- Has a new icon.

## 0.1.0

The first release.

- Shows the errors that sqlcj finds in query and schema files while you type.
- Leads from the name of a query to its generated Java method, and back with the
  link **Go to SQL Query**.
