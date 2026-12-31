# Resume page illustration

The Resume page is a single link into the personal Visualizer. [The browser script](preview.js) reads the JSON document relative to that link and checks the name against the site’s copy. It uses the same calendar, axis and curves as Resume Viewer. A new date on the resume host appears on the next successful page load. The completed drawing stays in place if scripts, cross-origin reads or the feed are unavailable.

A live chart draws once as the visitor scrolls to it. The final drawing is visible immediately with reduced motion. Visitors open the linked Viewer for playback, selection and details.

## Rebuild

GitHub Pages renders the checked-in Jekyll tree. It does not need Node or a checkout of the Viewer. Keep both generated assets in Git.

- `docs/assets/home/resume-timeline.js` is the standalone browser module.
- `docs/_includes/feature/chart.html` contains the two static drawings for wide and narrow screens.

Refresh the module when the script or shared timeline code changes. Refresh the fallback when updating the site’s resume data. The generator expects Node 24 and a sibling `resume-viewer` checkout with its library dependencies installed. From the web repository root, run the following commands. Supply the date represented by the snapshot. Without an argument, the generator reuses the previous snapshot date.

```sh
(cd ../resume-viewer/lib && npm ci)
node projects/resume-timeline/build.mjs YYYY-MM-DD
node projects/resume-timeline/build.mjs --check
(cd docs && bash build.sh)
```

The regular site build regenerates both editions from `docs/_data/resume.json`. Check it against the personal host’s `data/resume.json` before building. The file links include PDF page counts when the machine has `pdfinfo` or `mutool`. A feed refresh alone leaves the downloads unchanged.

## Review

Check the page with the feed enabled, blocked and changed. Try a narrow screen, reduced motion and a disabled script. Confirm that the drawing links to the personal Visualizer, the old download bookmarks reach the file area, and the two JSON downloads contain the complete source.
