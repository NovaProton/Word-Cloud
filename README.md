# Word Cloud

A full-page word cloud written in plain browser JavaScript, with no libraries, build step or server. The bigger a word's weight, the bigger it appears. Words are packed tightly from the centre outwards.

Everything runs from local files. The page makes no network requests, so it works offline and when opened straight from disk (`file://`).

## Files

| File | Purpose |
| --- | --- |
| `wordcloud.js` | Lays out and draws the cloud |
| `words.js` | Your word list, as a `WORDS` const |
| `words-maker.html` | Helper page for making `words.js` without editing code |
| `words.csv` | Optional fallback list, used only if `WORDS` isn't defined |

## Quick start

1. Put `wordcloud.js` and `words.js` in the same folder.
2. Create an `index.html` next to them:

   ```html
   <!doctype html>
   <html lang="en">
   <head>
     <meta charset="utf-8">
     <title>Word Cloud</title>
     <script src="words.js"></script>
     <script src="wordcloud.js"></script>
   </head>
   <body></body>
   </html>
   ```

3. Double-click `index.html` to open it.

`words.js` must be loaded before `wordcloud.js`.

## Adding your words

### The easy way: `words-maker.html`

Open `words-maker.html` in a browser (double-clicking it is fine). Then:

1. **Add words:** paste a list (commas or new lines, `word:5` to set a size) or a paragraph of text to count. You can also open an existing `words.js`, `.csv` or `.txt` file.
2. **Edit:** change words, set sizes from 1 to 20 with the number box or slider, sort, randomise or remove them.
3. **Preview:** see roughly how the sizes compare.
4. **Download:** click **Download words.js** and save it in the same folder as `wordcloud.js`, replacing the old one. Then refresh the word cloud page.

Like the rest of the project, the maker uses no libraries and makes no network requests.

### By hand

Edit `words.js`. `WORDS` can take any of these forms:

```js
// Word and weight pairs (a bigger number gives a bigger word)
const WORDS = [['audience', 10], ['discover', 6], ['crowd', 2]];

// Object
const WORDS = { audience: 10, discover: 6, crowd: 2 };

// Plain list (repeated words add up; all equal = sizes varied at random)
const WORDS = ['audience', 'discover', 'crowd'];

// word:weight strings
const WORDS = ['audience:10', 'discover:6', 'crowd'];

// Free text (common words like "the" and "and" are ignored)
const WORDS = `Paste a paragraph here and the most frequent words get bigger.`;
```

After editing, refresh the page or use the **Reload words** button.

### Using a CSV instead

If `WORDS` isn't defined, the script tries to load `words.csv` from the same folder:

```csv
word,weight
audience,10
discover,6
crowd
```

The header row is optional, and a word with no weight counts as 1. Browsers block reading a CSV from a page opened by double-clicking (`file://`). In that case the page shows a **Choose words.csv** button so you can pick the file by hand. You can also serve the folder (for example with VS Code Live Server or GitHub Pages) and it will load the CSV automatically.

## Controls

The buttons are in the bottom-right corner and only appear when you hover over that area.

| Button | Key | Action |
| --- | --- | --- |
| Reshuffle | `R` | New layout and colours |
| Reload words | | Reload the page to pick up edits to `words.js` |
| SVG | `S` | Download as `wordcloud.svg` |
| PNG | `P` | Download as `wordcloud.png` (2× resolution) |

The cloud is laid out again whenever the window is resized.

## Settings

The `CONFIG` object at the top of `wordcloud.js` holds the settings:

| Setting | Default | Description |
| --- | --- | --- |
| `background` | `#f8f9fb` | Page colour |
| `maxWords` | `80` | Most words to show (highest weights first) |
| `gap` | `4` | Space between words in pixels |
| `margin` | `0.04` | Empty edge around the cloud, as a share of the page |
| `fontFamily` | Source Sans 3, Segoe UI, Arial | Fonts to try, in order |
| `palette` | 21 colours | Colours picked at random for the words |
| `csvFile` | `words.csv` | Fallback file name |

## How it works

1. **Parsing:** `WORDS` (or the CSV) is turned into a list of words and weights. Repeated words add up, and common stop words are removed from free text.
2. **Sizing:** each word's font size is based on the square root of its weight, so the biggest words don't swamp the rest. Sizes also scale with the window size and the number of words.
3. **Measuring:** a hidden `<canvas>` and `measureText()` give each word's real width, ascent and descent in the font being shown. This lets the words pack tightly.
4. **Placing:** words are placed from biggest to smallest. Each one starts at the centre and moves out along a spiral, stretched to the window's shape, until its box doesn't overlap any word already placed. If a word won't fit, it's shrunk by 15% and tried again, up to 8 times.
5. **Centring:** the finished group is shifted so it sits in the middle of the page.
6. **Drawing:** the result is built as an SVG and added to the page. PNG export draws that SVG onto a canvas in the browser.

## Fonts

No fonts are downloaded. The first font in `fontFamily` that's installed on the computer is used. For the same look on every machine, put a font file in the folder and add a local `@font-face` rule:

```html
<style>
  @font-face {
    font-family: 'Source Sans 3';
    src: url('SourceSans3-Regular.woff2') format('woff2');
  }
</style>
```

## Browser support

Works in any current browser: Chrome, Edge, Firefox and Safari.

## Licence

Just Enjoy!