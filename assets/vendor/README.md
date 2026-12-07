# Vendored Motion bundle

`motion-15.0.1.js` is a minified, browser-ready ES module containing
[Motion 15.0.1](https://www.npmjs.com/package/motion/v/15.0.1). It exposes only:

| Export | What it does |
| --- | --- |
| `animate` | Animates a value or element |
| `scroll` | Creates scroll-linked effects |
| `inView` | Runs a callback when an element enters the viewport |
| `stagger` | Delays a group of animations in sequence |

The file is committed so the site has no runtime build step. `node_modules` is
needed only to regenerate the bundle.

The existing `motion-mini-15.0.1.js` is separate and unchanged, as are both
license files in this folder.

## Source and license

- Package: `motion@15.0.1` from npm
- License: MIT, reproduced in `motion-LICENSE.txt`
- Build tool: `esbuild@0.28.2` (development only)

Both versions are pinned exactly in `package.json` and recorded in
`package-lock.json`.

## Reproducing the bundle

From the project root:

```sh
npm install
npm run vendor:motion
```

The `vendor:motion` script runs this exact build:

```sh
esbuild scripts/motion-entry.js \
  --bundle \
  --format=esm \
  --minify \
  --target=es2020 \
  --platform=browser \
  --legal-comments=none \
  --outfile=assets/vendor/motion-15.0.1.js
```

It then runs `scripts/verify-motion-bundle.mjs`.

`scripts/motion-entry.js` is the complete source entry point:

```js
export { animate, scroll, inView, stagger } from "motion";
```

esbuild follows Motion's imports, tree-shakes everything else, and writes a
single self-contained ESM file. The pinned tool versions make the output
deterministic.

## Output

- File: `assets/vendor/motion-15.0.1.js`
- Size: 85,915 bytes (83.9 KiB); 32,696 bytes gzipped
- SHA-256: `52998b11a01726144bdc614428e923ea974bb398516d8ca44f30386dad0f2727`
- Exports: `animate`, `inView`, `scroll`, `stagger` (nothing else)

The verification step fails if the bundle contains an import or export-from
statement, or if its exports differ from that list. It can also be run alone:

```sh
node scripts/verify-motion-bundle.mjs
```

## Using it at runtime

Import the file directly from a module script. No build step, package manager,
CDN, or import map is needed:

```html
<script type="module">
  import {
    animate,
    scroll,
    inView,
    stagger,
  } from "./assets/vendor/motion-15.0.1.js";

  inView(".card", (element) => {
    animate(element, { opacity: [0, 1] }, { duration: 0.4 });
  });
</script>
```

Pages inside a subfolder use the matching relative path, for example
`../assets/vendor/motion-15.0.1.js`.
