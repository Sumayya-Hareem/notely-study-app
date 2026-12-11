# Notely

A study app that turns pasted class notes into a summary, flashcards and a multiple-choice quiz. It runs entirely in the browser, with no server and no libraries. Your notes never leave the page.

## What it does

- Highlights key terms in your notes as you type.
- Summary in three lengths, plus a list of key terms. Select a term to see only that one highlighted.
- Flashcards from definitions ("X is ...") and fill-in-the-blank sentences. Mark each card "Got it" or "Again". A card leaves the round after two correct answers, and progress is kept in `localStorage`.
- A multiple-choice quiz with distractors taken from your other key terms.
- Keyboard friendly: arrow keys move between tabs, and every control is a real button.

## How to run it

Open `index.html` in a browser.

## How the engine works

It is a small text-ranking engine, not a language model.

1. **Sentences**: the text is split on line breaks and sentence endings. Abbreviations like "e.g." and decimals are protected first.
2. **Key terms**: words are lower-cased, stop words are dropped, and plurals are folded together with a light stemmer. Two-word phrases that repeat ("learning rate") are kept as one term. Terms are ranked by how often they appear.
3. **Sentence score**: each sentence is scored by the key terms it contains, divided by a power of its length so long sentences do not always win. The first sentence gets a small bonus. The summary is the top sentences, shown in their original order.
4. **Definition cards**: a regular expression finds sentences shaped like "subject is / are / means / refers to ...".
5. **Blank cards and quiz**: for the best sentences, one key term is replaced with a blank. The quiz picks three other key terms as wrong options, preferring ones with the same plural form so the answer is not given away.
6. The text in the editor is mirrored by a transparent layer behind it. That layer carries the yellow highlights, and its scroll position follows the textarea.

## Plugging in a language model

Near the top of the script there is `LLM_PROVIDER = null`. Set it to an async function that takes the notes as a string and returns any of these:

```js
{
  summary: ["sentence", "..."],
  cards: [{ q: "question", a: "answer" }],
  quiz: [{ q: "question", options: ["a", "b", "c", "d"], answer: 0, explain: "why" }]
}
```

Whatever it leaves out falls back to the offline engine. Do not put an API key in the page. Call your own small server and let that call the model.

## Questions to be ready for

- *Why not just call a model?* An offline engine is instant, free and private. It also shows how ranking works, and the hook is there when a model is wanted.
- *Where does it fail?* It works best on English notes that define terms and repeat them. Very short or very varied notes give few terms, and the quiz asks for more text.
- *How is "known" decided?* A card is known once you press "Got it" on it twice. "Again" resets it.
