# Lab notebook

A record of every change in behavior, every test, and every result, with one
file per change. Each pull request adds its own file, so two open pull
requests never edit the same notes and cannot conflict here.

## Adding a note

- Make a new file named `YYYY-MM-DD-short-topic.md`, with the date you write
  it and a topic that nobody else would pick, such as
  `2026-12-22-toms-father-kittens.md`.
- Start with a one-line heading saying what changed (`# Toms on the map
  father kittens again`). Then say what changed and why, with sources, what
  was run, and the result as mean ± standard error where it applies.
- While the pull request is open, edit its note freely. Once it has merged,
  put later findings in a new note that names the old one, and touch the old
  one only to correct a mistake.
- Do not add an index of the notes. Every pull request would have to edit it.
- To point at a note from a code comment or another document, give its file
  name: `(notes/2026-12-22-toms-father-kittens.md)`.

## Reading the notes

The newest notes, newest first:

```
git log --diff-filter=A --name-only --format= -- 'notes/2*.md' | head -8
```

[NOTES.md](NOTES.md) holds everything from 2026-12-19 to 2026-12-22, when
all notes went in that one file. It is closed: add nothing to it. Comments
that say "NOTES.md, 2026-12-21" point at the entries under that date.
