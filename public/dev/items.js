// Galerija predmeta: svi predmeti po prodavnicama (i retki sa bosova), ikonica u okviru retkosti, ime, opis, cena,
// stablo recepta i u sta se predmet spaja. Na vrhu je provera citljivosti ikonica u 16/32/48 px.
// Screenshot: docs/img/items-gallery.png. window.__itemsReady = true kad je sve nacrtano.
import contentIndex from '../content/index.js';
import { createRegistry } from '../engine/content/registry.js';
import { iconHtml, iconUrl, RARITIES } from '../engine/ui/icons.js';
import { itemCard, recipeTree, usedIn, byRarity } from '../engine/ui/items.js';
import { TEXT } from '../siege/lang.js';

const content = createRegistry(contentIndex);
const T = TEXT.sr;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KIND = { item: 'predmet', consumable: 'potrošno', book: 'knjiga (trajno)', rare: 'retki (sa bosa)' };

function treeHtml(n) {
  const kids = n.parts.length ? `<ul>${n.parts.map(treeHtml).join('')}</ul>` : '';
  return `<li class="miss"><span class="part r-${n.rarity}">${iconHtml(n.icon, 32)}<b>${esc(n.name)}</b></span>${kids}</li>`;
}

function cardHtml(id) {
  const c = itemCard(content, id),
    it = content.item(id);
  const price =
    it.kind === 'rare'
      ? `<span class="cost">${it.value}<small>vrednost</small></span>`
      : c.recipe && !c.cost
        ? `<span class="cost">0<small>spaja se samo</small></span>`
        : `<span class="cost">${c.cost}<small>${c.recipe ? 'doplata' : it.permanent ? '+10% svaka sledeća' : 'zlata'}</small></span>`;
  const tree = c.recipe
    ? `<div class="recipe"><small>${esc(T.recipe)}</small><ul class="tree">${recipeTree(content, id)
        .parts.map(treeHtml)
        .join('')}</ul></div>`
    : '';
  const into = usedIn(content, id).map(x => itemCard(content, x));
  const partOf = into.length
    ? `<p class="part-of"><small>${esc(T.partOf)}:</small> ${into
        .map(x => `<span class="part r-${x.rarity}">${iconHtml(x.icon, 32)}<b>${esc(x.name)}</b></span>`)
        .join(' ')}</p>`
    : '';
  return (
    `<div class="detail r-${c.rarity}"><div class="d-head"><span class="ic big">${iconHtml(c.icon, 64)}</span>` +
    `<div class="d-title"><b class="nm">${esc(c.name)}</b><small class="rar">${esc(T[`rarity.${c.rarity}`])} · ` +
    `${esc(KIND[it.kind] ?? it.kind)}</small></div>${price}</div><p class="desc">${esc(c.desc)}</p>${tree}${partOf}</div>`
  );
}

const sections = content.shops.map(sh => ({
  title: sh.name,
  note: `${sh.far ? 'daleka kula · ' : ''}${sh.items.length} predmeta`,
  ids: [...sh.items].sort((a, b) => byRarity(content.item(a), content.item(b))),
}));
const rare = content.items.filter(it => it.kind === 'rare').sort(byRarity);
sections.push({ title: 'Sa bosova i događaja', note: `${rare.length} retkih`, ids: rare.map(it => it.id) });

const recipes = content.items.filter(it => it.recipe).length;
const sizes = content.items
  .map(it => {
    const ic = content.icon(it.icon);
    const imgs = [16, 32, 48]
      .map(px => `<img src="${iconUrl(ic, px / 16)}" width="${px}" height="${px}" alt="">`)
      .join('');
    return `<div title="${esc(it.name)}">${imgs}</div>`;
  })
  .join('');
const light = content.items
  .slice(0, 8)
  .map(
    it =>
      `<div class="light">${[16, 32, 48].map(px => `<img src="${iconUrl(content.icon(it.icon), px / 16)}" width="${px}" height="${px}" alt="">`).join('')}</div>`,
  )
  .join('');

document.getElementById('root').innerHTML =
  `<h1>Predmeti Junaka Bunara</h1><p class="lead">${content.items.length} predmeta · ${recipes} recepata · ` +
  `${content.icons.length} pixel ikonica (16×16, ista slika na telefonu i velikom ekranu)</p>` +
  `<div class="legend">${RARITIES.map(r => `<span class="r-${r}"><i></i>${esc(T[`rarity.${r}`])}</span>`).join('')}</div>` +
  `<div class="sizes">${sizes}${light}</div>` +
  sections
    .map(
      s =>
        `<h2>${esc(s.title)}<small>${esc(s.note)}</small></h2><div class="grid">${s.ids.map(cardHtml).join('')}</div>`,
    )
    .join('');
window.__itemsReady = true;
