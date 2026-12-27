// Lays the panels out as GitHub Markdown.
import { listing } from './cipher.mjs';
import { escapeXml } from './svg.mjs';

/** One panel as a themed picture. `align="top"` closes the gap under inline images. */
export const picture = ({ name, width, alt, version, live }) => {
  const source = theme => (live ? `${live}/api/${name}-${theme}.svg` : `./profile/${name}-${theme}.svg?v=${version}`);
  return (
    `<picture><source media="(prefers-color-scheme: dark)" srcset="${source('dark')}">` +
    `<img src="${source('light')}" width="${width}" align="top" alt="${escapeXml(alt)}"></picture>`
  );
};

const linked = panel => (panel.url ? `<a href="${panel.url}">${picture(panel)}</a>` : picture(panel));

/** Panels sit on one line on purpose: a space between two halves would wrap them. */
export function readme(panels, bytes, summary) {
  return `<!-- Built by scripts/build.mjs from profile.config.json. Edit those, not this file. -->
<p>${panels.map(linked).join('')}</p>

<details>
<summary>${escapeXml(summary)}</summary>

\`\`\`asm
${listing(bytes)}
\`\`\`

</details>
`;
}
