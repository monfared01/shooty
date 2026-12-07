# Repository Guidelines

## TypeScript

- Use strict TypeScript. Do not use `any`; define an appropriate type or use `unknown` with narrowing.
- Build UI with Web Components.

## Checks and formatting

- Run linting and the TypeScript type check together with `bun lint`.
- Format code with `bun format`.

## Commit messages

- Use the format `type(scope): title`.
- Follow the title with a bullet list describing the changes in details.
- Do not add a co-authored-by message.
- Commit all changes made for the task, including modified, untracked, and deleted files.
