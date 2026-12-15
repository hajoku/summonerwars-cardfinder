# Summoner Wars Card Finder & Deck Builder

Search and filter all cards of Summoner Wars (Second Edition): deck symbol, faction, class, structure, attack type, play phase, ability/effect groups, cost, life and strength. List and table view.

Build decks with the + / − buttons on every card. The Deck tab shows the current deck and checks it against the deck construction rules (summoner, champions, commons, standard and epic events, copy limits, deck symbols, starting units). Adding a summoner also adds its starting units and two copies of its epic event. The deck is stored in your browser and can be shared as a link. Decks can be exported as JSON for the Summoner Wars Online app, and decks exported from the app can be imported.

**Live:** https://hajoku.github.io/summonerwars-cardfinder/

## Files

- `index.html`, `style.css`, `deck.css`, `deck.js`: the card finder and deck builder
- `data/cards.json`: card data used by the page
- `data/units.csv`, `data/units_full.csv`, `data/events.csv`, `data/abilities.csv`: the same data as spreadsheets (units with ability names, units with full ability text, events, and every ability with its text and groups)
- `img/symbols/`: deck symbols

The page loads its data with `fetch`, so open it through a web server (e.g. GitHub Pages), not as a local file.

Unofficial fan-made reference. Not affiliated with or endorsed by Plaid Hat Games. Summoner Wars, card names, card texts, faction logos and deck symbols © Plaid Hat Games. Card data compiled from sw-zone.com, rulespal.com and the official web app; it may contain errors — the printed cards are authoritative.

## Updating the card data

All card data comes from the official web app. When new factions or errata are released, run

```
python3 tools/update_from_app.py
```

It downloads the app's current JavaScript bundle and regenerates `data/cards.json` and the CSV files. Ability and event groups are not in the app; new abilities or events without groups are listed at the end — add their groups in `data/abilities.csv` / `data/events.csv` and run the script again.
