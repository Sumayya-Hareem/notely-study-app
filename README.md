# Notely

A study tool that turns class notes into key terms, a summary, flashcards and a quiz. It is plain HTML, CSS and JavaScript with no framework, no build step and no backend. Open the folder with any static web server and it works.

Everything runs in the browser. Notes and progress are kept in `localStorage`, so nothing is uploaded.

This is a portfolio project, so the plans on the pricing page cannot be bought and the feedback form does not send anything.

## Pages

| Page | What it does |
|---|---|
| `index.html` | Home: what Notely does, a live "see what Notely picks out" box, study set tiles |
| `workspace.html` | The app: a notes library with search, an editor that highlights key terms, and the summary, flashcards and quiz panel |
| `sets.html` | Seven ready-made study sets with subject filters, search and a preview dialog |
| `how.html` | Explains the engine step by step, with a live inspector that shows term counts and sentence scores |
| `pricing.html` | Plans with a monthly and yearly toggle, a comparison table and a waitlist form |
| `about.html` | The story, principles, how it is built, a roadmap and a feedback form |

Query strings the workspace understands: `?set=<id>` opens a study set as a note, `?new=1` starts a blank note.

## How it is organised

```
assets/js/engine.js      the notes engine (no DOM, no storage)
assets/js/notes.js       the notes library on top of localStorage
assets/js/workspace.js   editor, notes list and study panel
assets/js/sets.js        the study sets as plain text
assets/js/site.js        header, footer, storage helper, photos, toast
assets/js/<page>.js      one small script per page
assets/css/              site.css (shared), study.css (study components), one file per area
tests/                   Playwright tests that walk through every page
tools/                   fetch_photos.py, make_credits.py
```

## The engine in plain words

`NotelyEngine.analyse(text)` does five things:

1. Splits the text into sentences. Bullets are removed and abbreviations such as "e.g." do not end a sentence.
2. Counts words and word pairs after removing common words. Words that repeat become the key terms. A plural counts as the same word.
3. Scores each sentence by the key terms it holds. Very long sentences are marked down and the first sentence gets a small boost.
4. Keeps the top sentences, in their original order, as the summary.
5. Builds cards. A sentence shaped like "X is Y" becomes a question card. Other high-scoring sentences get one key term blanked out for a fill-in card.

`NotelyEngine.buildQuiz` reuses the fill-in cards. The wrong answers are other key terms from the same notes, matched on plural form and number of words so the right answer does not stand out.

Passive sentences ("The oxygen is released as...") are not turned into definition cards, because they describe an event rather than define a term.

## Using a language model

`workspace.js` has one clearly marked hook, `LLM_PROVIDER`. Set it to an async function that takes the notes and returns any of `summary`, `cards` and `quiz`. Anything it leaves out falls back to the built-in engine. Remember that the notes then leave the browser, which the page text currently says they do not.

## Running it

```
python3 -m http.server 8000
```

then open http://localhost:8000. To run the tests, install Playwright and run `BASE=http://localhost:8000/ node tests/workspace.test.js`.

## Photos

The photographs are from Pexels and are listed in `CREDITS.md`. They are not stored in the repository until you run `python3 tools/fetch_photos.py`, which downloads each one into `assets/img/`. If a photo is missing, the tinted box behind it stays so the layout does not break.

## Questions to be ready for

- *Why no framework?* Each page is mostly content with one or two interactive parts. A framework would add a build step and a larger bundle for very little gain.
- *How does the engine choose the summary?* It scores sentences by how many repeated key terms they hold, then keeps the best ones in their original order. It is a simplified version of extractive summarisation.
- *Where is the engine weak?* It does not understand meaning, so it can pick a word that is frequent but not important. That is why every card shows the sentence it came from.
- *How would you improve it?* Add a part-of-speech filter so verbs are never blanked, use a language model through `LLM_PROVIDER` for the summary, and add a spaced-repetition schedule instead of rounds.
- *How is data kept private?* There is no server. Notes live in `localStorage` and the "Delete all notes and progress" button clears every key the app uses.
