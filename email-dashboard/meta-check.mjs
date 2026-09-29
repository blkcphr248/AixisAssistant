// Dry run: fetch page metadata for each extracted link and report coverage. Sends nothing to TypeSafe.
import { pageMeta, loadLinks } from "./server.js";
const { items } = loadLinks();
let ok = 0, titled = 0, described = 0, i = 0;
const byHost = {};
const queue = [...items];
await Promise.all(Array.from({ length: 6 }, async () => {
  while (queue.length) {
    const it = queue.shift();
    const m = await pageMeta(it.url);
    const h = (byHost[it.from] ||= { n: 0, title: 0, desc: 0 });
    h.n++; if (m.title) h.title++; if (m.description) h.desc++;
    if (m.title || m.description) ok++;
    if (m.title) titled++;
    if (m.description) described++;
    i++;
  }
}));
console.log(`links ${items.length}; any metadata ${ok}; title ${titled}; description ${described}`);
console.table(byHost);
