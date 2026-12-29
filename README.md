# Slate

A game about running a film studio, live at [slate.dexo.games](https://slate.dexo.games).

You have to keep two sides happy: the bank, who want money, and the artists, who want good films.
Lose either one and the studio closes. Your score is money times art, so you need both.

For each film you find a script, sign a director and cast, shoot five scenes, cut it, and choose
the poster, the route and the season.

- **Negotiating:** people ask for things. You can say no, meet halfway, promise it or put it in the
  contract. Contracts have to be kept. Promises can be broken, but it costs you the person and
  sometimes your reputation.
- **Compromise:** meeting halfway is free twice on each film. After that it hurts both scores.
- **Gambles:** odd ideas usually cost a little, and now and then they catch on.

## Stack

React 18 + Vite + TypeScript (strict), plain CSS, no runtime dependencies beyond React and the
dexo.games sign-in module, which is built in the Accounts project and copied into `src/account/`.
Game state lives in `localStorage` (`slate:` namespace); saves are versioned and the whole
engine is deterministic from a seed (mulberry32 threaded through `GameState`).

```
npm run dev       # dev server
npm run build     # type-check + production build
npm run test      # engine unit tests (vitest)
npm run sim       # play many studios and print the balance table
```

## Where things live

- `src/engine/`: pure, React-free game logic. Every formula's constants are in
  `engine/tuning.ts`: that file is the balance dial panel.
- `src/engine/sim/`: simple computer players that run whole studios through the real rules.
  `balance.test.ts` checks that chasing only money or only art loses, and that mixing them wins.
- `src/data/`: scenes, on-set moments, letters and taglines.
- `src/state/`: saving, and the `useGame` hook. The studio being run is always in the browser.
  When someone is signed in, `persistence.ts` keeps their account in step: a different studio from
  another device is offered on the title screen, and if the same one differs, the copy that is
  further along wins.
- `src/account/`: the account button and what gets synced. Don't edit the `dexo-*` files here.
- `src/screens/`, `src/ui/`: the screens and the shared pieces they are built from.

Deployed to GitHub Pages via `.github/workflows/deploy.yml` (CNAME: `slate.dexo.games`).
