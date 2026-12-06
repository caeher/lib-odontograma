# Accessibility integration

The schematic chart's keyboard pattern, names, and text equivalent are specified in [Odontogram accessibility](../accessibility.md). This guide is the host side of that contract. Automated coverage lives in `packages/svg/src/view-navigation.test.ts`. A manual NVDA and VoiceOver pass is still required before 1.0.

## What the host must keep

- Import `@odontogram/svg/style.css`. It draws the focus ring and hides the text equivalent visually without removing it from the accessibility tree.
- Leave the chart's group, roving tabindex, and text equivalent in place. Replacing the SVG with an unlabeled image drops the text equivalent.
- Localize custom toolbar labels, legend entries, and `markCatalog` labels in the host. Built-in strings follow `locale`. An RTL locale sets direction on the surrounding interface; the chart stays left to right.
- Do not use color as the only status. The text equivalent and accessible names include presence, mark type, and status. Symbols in the legend are an extra cue.

`readOnly` and `disabled` keep the chart data. Disabled charts leave the keyboard sequence. Read-only charts still expose names and fire tooth and surface callbacks; they do not change selection from pointer or keyboard activation.

## Host announcements

`detailDidChange` reports the tooth, optional surface, marks, and trigger (`click` or keyboard focus). Use it for a host live region when the page has controls outside the chart. Do not repeat the full chart on every focus; the SVG text equivalent already lists the visible teeth.

```ts
const detail = document.querySelector("#detail")!;

const chart = new Odontogram(container, {
  plugins: [svgPlugin],
  locale: "en",
  detailDidChange: ({ tooth, surface, marks }) => {
    const where = surface ? `${tooth} ${surface}` : tooth;
    detail.textContent = `${where}, ${marks.length} mark(s)`;
  },
});
```

Custom mark types should carry a `text` description when the type string is not meaningful speech. Annotation geometry uses that text, or the type and tooth ids, as its accessible description.
