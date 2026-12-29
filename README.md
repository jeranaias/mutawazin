# Mutawazin · متوازن

Learn to touch-type Arabic in your browser, on the keyboard your computer already has or on Mutawazin ("balanced"), a layout that gives each hand half the work.

**[Start typing](https://jeranaias.github.io/mutawazin/)**

![A line of Arabic, half typed, above a full keyboard. Letters typed by the left hand have turned gold and those by the right hand blue. The next key is lit.](.github/screenshot.jpg)

- 22 short lessons, from the first two letters to the vowel marks. Start anywhere.
- 896 common words and 160 sentences, news and proverbs among them, with every vowel mark and an English meaning.
- Your own texts, and vocabulary lists written as `كتاب | book`.
- Speed and accuracy by day, the letters that need work, and how your two hands compare.
- In English or Arabic, dark or light, on a computer or a phone.

There is nothing to install and no account. The page reads which key you press, not which letter your computer thinks it is, so you can learn a layout before you have it. After the first visit it works offline. Your progress and your texts stay in your browser.

## The layout

Mutawazin was designed in 2020 by **Abd al-Rahman Latif ([@orchard0](https://github.com/orchard0))**. The original, with the thinking behind it, is at [orchard0/Mutawazin-Arabic-keyboard](https://github.com/orchard0/Mutawazin-Arabic-keyboard). This trainer is a separate project built around it.

| | Standard (Arabic 101) | Mutawazin |
|---|---|---|
| Left hand / right hand | 40 / 60 | 50 / 50 |
| Letters under the resting fingers | 34% | 60% |
| Finger travel per 100 letters | 74 key widths | 42 |
| One finger hits two keys in a row, per 100 letters | 7.0 times | 4.1 |
| Letters on the home row | 61% | 64% |
| Letters that need Shift | 3.2% | 3.5% |
| Letters typed by the little fingers | 13% | 15% |

Measured over 58,885 of the most frequent Arabic words, weighted by frequency, with the usual touch-typing fingers and without vowel marks, spaces or the reach for Shift. Travel is the distance from each letter to its finger's resting key. The لا key of the standard layout counts as one letter. That is 43% less travel, the same as the designer found for the text of the Quran. In a second text, 107,291 words of mostly classical Arabic, the split is the same and the savings are smaller: 40% less travel, and 28% fewer repeats instead of 41%.

The balance is for ordinary writing. All eight vowel marks are typed by the left hand with Shift, on both layouts, so in fully vowelled text the left hand types 73 of every 100 characters on Mutawazin and 68 on the standard layout, and one finger hits two keys in a row 47% more often on Mutawazin.

`python scripts/measure.py test.txt` reproduces every figure. The second text is [`test.txt`](https://github.com/AliOsm/arabic-text-diacritization/blob/master/dataset/test.txt) from a cleaned copy of the Tashkeela corpus.

To type with Mutawazin in other programs, use the files for Windows, Mac and Linux in [`public/downloads`](public/downloads). The [instructions](public/downloads/README.txt) say how, and how they differ from the original files.

## Working on it

```
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # a static site in dist/, for any host and any folder
```

| Folder | What's in it |
|---|---|
| `src/layouts` | What each key types, and the order the letters are taught. Everything else reads these files. |
| `src/content` | Words and sentences, with vowel marks and meanings. |
| `src/engine` | Typing, memory, what to show next, levels and achievements. No interface code. |
| `src/shape` | Draws Arabic as outlines, so each letter and mark can take its own color. |
| `src/ui` | The pages, in English and Arabic (`strings.ts`). |
| `scripts` | Make the fonts, icons, keyboard files and measurements. |

A push to `main` tests, builds and publishes the site. In a copy of this repository, first choose "GitHub Actions" under Settings > Pages, and change the addresses in `index.html`, which link previews need in full.

Found a mistake, above all in the Arabic? Please [open an issue](https://github.com/jeranaias/mutawazin/issues).

## License

The code, lessons, words and sentences are under the [MIT License](LICENSE).

The Mutawazin layout is Abd al-Rahman Latif's, under the [GNU GPL, version 3](LICENSE-GPL). That covers `src/layouts/mutawazin.json` and the keyboard files in `public/downloads`. The app contains the layout, so the GPL also applies when you share the app as a whole.

Also in here:

- [Scheherazade New](https://software.sil.org/scheherazade/) and [Rubik](https://github.com/googlefonts/rubik), cut down to what the app uses, under the SIL Open Font License (see `public/fonts`)
- [HarfBuzz](https://github.com/harfbuzz/harfbuzzjs) and [Preact](https://preactjs.com), MIT License
- [Lucide](https://lucide.dev) icons, ISC License
- the frequency of words from [wordfreq](https://github.com/rspeer/wordfreq), whose data is under CC BY-SA 4.0
