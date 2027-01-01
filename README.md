# Prajwal Gowda's portfolio

Live at [iamprajwal.vercel.app](https://iamprajwal.vercel.app).

Five sheets of glass and one line of light. Each sheet is a project, and shows a real example from it. Built with Vite, plain JavaScript and a small WebGL renderer. No frameworks or animation libraries.

```
npm install
npm run dev
```

| To change | Edit |
|---|---|
| Text, projects, experience, links | `index.html` |
| What the project controls say and show | `src/main.js` |
| The glass and the light | `src/stage.js` |
| Spacing, type and color | `src/style.css`, following `DESIGN.md` |
| The resume | `public/Prajwal-Gowda-Resume.pdf` |

`npm test` checks layouts, accessibility, the 8-point grid and scrolling speed. Run `npx playwright install chromium` once first.

## Sources of the examples

- Thesis pages: David Ifeoluwa Adelani, [Natural Language Processing for African Languages](https://arxiv.org/abs/2507.00297), CC BY 4.0. Highlights added.
- Brain MRI: [BrainWeb](https://brainweb.bic.mni.mcgill.ca/) simulated brain database.
- Spleen CT and hippocampus MRI: [Medical Segmentation Decathlon](http://medicaldecathlon.com/), CC BY-SA 4.0. Outlines added, and `src/examples/organs.webp` is shared under the same license.
- Fonts: Wix Madefor, SIL Open Font License.
