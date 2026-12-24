# 4 Souls Card Creator

Make custom cards for *The Binding of Isaac: Four Souls* in your browser and download them as PNGs.

**Use it here:** https://akhan328.github.io/foursouls-cardcreator/

Everything runs in the browser. Pictures you add are never uploaded anywhere.

## Card types

- Character, Eternal (active and passive) and Item (active and passive)
- Loot, Trinket (loot, active, passive and soul) and Bonus Soul
- Monster, Boss and Mega Boss, each with a choice of floor
- Event, Curse and Room (rooms are sideways)

## Text codes

Type these in the card's text box. Text that is too long shrinks to fit.

| Code | What it does | Where |
| --- | --- | --- |
| `[tap]` `[stap]` `[paid]` `[lvl]` | Adds the tap, Steven tap, paid or level icon | Start of a line |
| `g+` | Makes the line grey | Start of a line, after any icon |
| `f20` | Sets the line's font size (30 is normal) | Start of a line, after any icon and `g+` |
| `[line]` `[bline]` | Draws a grey or black line across the card | On a line of its own |
| `[c]` | Adds the ¢ symbol | Anywhere, including a monster's reward |
| `[s]` `[s2]` | Adds 1 or 2 souls | Start of a monster's reward (bosses already show theirs) |

For example, `[tap]g+f24Loot 1.` is a tap icon with small grey text.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Other commands:

- `npm test` checks the card drawing.
- `npm run lint` looks for code problems.
- `npm run build` makes the finished site in `dist`.

## Where things are

- `src/CardCreator.tsx`: the page and its form.
- `src/drawCard.ts`: draws the card.
- `src/cardAssets.ts`: the list of card types, floors, icons and fonts.
- `public`: the art and fonts the site uses.
- `assets-source`: the full set of original templates. The site doesn't use this folder, so copy any art you need into `public`.

Pushing to `main` puts the new version online through GitHub Pages.

## Credits

- Based on the original [4-Souls Card Creator](https://jaemspio.github.io/card-creator.html).
- Card title and text fonts: [font-souls](https://github.com/AssisrMatheus/font-souls) by Matheus Assis, under the [MIT License](assets-source/font-souls-master/font-souls-master/LICENSE).
- *The Binding of Isaac: Four Souls* and its original art and lettering are by Edmund McMillen and the game's publishers. This is a fan project.
