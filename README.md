# Choose Your Own Adventure Books

**Six hundred metres down, a lighthouse flickers on. Your own voice crackles over the radio. “Don’t open the door.”**

[**Download The Light Below**](https://github.com/aliyalcinkaya/choose-your-own-adventure-books/releases/download/v1.0.0/the-light-below.html) · [Compare three illustration styles](https://github.com/aliyalcinkaya/choose-your-own-adventure-books/releases/download/v1.0.0/styles.html) · [Get the offline library](https://github.com/aliyalcinkaya/choose-your-own-adventure-books/releases/download/v1.0.0/adventure-library.zip)

![A diver approaches the glowing beacon of a lighthouse on the ocean floor](books/the-light-below/art/ink-start.webp)

Open the downloaded HTML file in a browser. Press **V** for narration and **Enter** to begin.
The story plays until you have to choose. Open the door or answer the radio.
After your first ending, **Choose again** takes you back to the fork with the other option selected.

*The Light Below* is a short original comic with two endings. The reader animates the panels,
times captions to the optional recording and remembers your route in the browser when local
storage is available. All the art, fonts and audio travel with the file. You can read offline.

## Controls

| Key | Action |
| --- | --- |
| Arrow keys | Select a choice. During playback, use left and right to step through panels. |
| Enter | Begin, confirm a choice or skip to the next decision or ending. |
| V | Toggle read-aloud narration. |
| M | Toggle ambient sound and effects independently of the voice. |
| Space | Pause or resume playback. |
| R | Replay the current scene. |
| L | Open the log to revisit a turn or a discovered ending. |
| F | Toggle full screen. |
| Esc | Leave full screen, close a dialog or return to the cover. |

You can also tap the controls. The separate **styles.html** study tells the same story
in Pulp Comic, Painted Film and Noir Manga. Use left and right to switch styles, up and down
to pick a route, and Enter to play it. This version has sound effects and no voice track.

## Run from source

Use Node.js 22.13 or newer. The exporter uses only the standard library.

```sh
git clone https://github.com/aliyalcinkaya/choose-your-own-adventure-books.git
cd choose-your-own-adventure-books
node scripts/export.mjs
```

Open `dist/index.html` for the shelf or `dist/the-light-below.html` for the story.
The offline library ZIP contains those files and `styles.html`. Extract it before opening the shelf.
Run `npm run test:reader` to check the sample branches, bookmarks, recordings and exported pages.

## Make a book

1. Copy [books/the-light-below](books/the-light-below/) to a new folder such as `books/night-train`.
   In the copy, rename `narration` to `reference-audio` while you edit. The reader will use captions.
2. Add `"night-train"` to [books.json](books.json). Set a unique `presentation.storageKey` in your
   copy of [edition.json](books/the-light-below/edition.json) so each book has its own bookmark.
   Change the title, author, cover text and prompts. A slash in the cover heading starts a new line.
3. Write the numbered passages in `pages`. Use one link to advance automatically, multiple links
   for a choice, or an empty link list with `"ending": true` to finish. Keep `first` and `last` in
   sync with the passage numbers. Leave `leaves` and `offset` at zero for a digital-only book.
4. Give every passage a row in [storyboard.json](books/the-light-below/storyboard.json). Keep the
   destinations in the same order as the links. For example, the second passage uses this row.

   ```json
   ["The/Signal", "3 Open the door|4 Answer the radio", "receiver|ink-start=“Don’t", "ink-start"]
   ```

   The first field is the scene heading. The second labels each destination. The third starts on
   the radio and cuts to the wide shot at the exact words `“Don’t`. The optional fourth field
   selects the still shown behind the choices.
5. Add WebP illustrations to `art/`. In [art.json](books/the-light-below/art.json), each plate
   lists the focal point as two percentages, the environment, an image description and optional
   sound and lettering. A strip can use the top or bottom half of a two-panel image.
6. Run `node scripts/export.mjs` again. Open your new HTML file and play every route.
   To jump directly to a decision without updating your bookmark, append `#page=2&at=choice`
   to the book URL. Share only the finished HTML files you intend to distribute.

### Optional narration

The sample uses a local recording of each passage synthesized with Kokoro's Michael voice.
You can use your own recordings. Store each as `narration/p-<passage>.mp3` and supply
[timing.json](books/the-light-below/narration/timing.json) with each caption's start time
in seconds, beginning at zero, and the track duration. The `script` and `audio` fields are
SHA-256 digests of the caption array encoded as compact JSON and the MP3 bytes respectively.
[The audio loader](reader/audio.mjs) checks that the full set still matches the story.
Omit the timing file to publish a caption-only version.

## Licenses

- The reader, exporter and code examples use the [MIT License](LICENSE).
- The original *The Light Below* story, illustrations and narrated reading use
  [CC BY 4.0](CONTENT-LICENSE.md). Credit **aliyalcinkaya** and indicate any changes.
- Bangers, Barlow, Barlow Condensed, Comic Neue and Lora retain their
  [SIL Open Font License notices](reader/fonts/).

The exporter embeds these notices in each HTML file. Please contribute only stories, recordings
and artwork you have permission to share under their stated terms.
