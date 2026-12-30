/**
 * Makes `src/features/food/foods/list.json` from the official list of the U.S. Department of
 * Agriculture (FoodData Central, Survey Foods / FNDDS). See docs/food.md.
 *
 *   node scripts/food/build-food-list.mjs <unzipped FoodData_Central_survey_food_csv folder>
 *
 * It stops when anything does not fit, so a wrong number can never slip in silently.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { URL } from 'node:url';

const [folder] = process.argv.slice(2);
if (!folder) throw new Error('Give the folder with the USDA files.');
const here = (path) => new URL(path, import.meta.url);

/* global console */
function readCsv(name) {
  const text = readFileSync(join(folder, `${name}.csv`), 'utf8').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let at = 0; at < text.length; at += 1) {
    const letter = text[at];
    if (quoted) {
      if (letter !== '"') cell += letter;
      else if (text[at + 1] === '"') {
        cell += '"';
        at += 1;
      } else quoted = false;
    } else if (letter === '"') quoted = true;
    else if (letter === ',') {
      row.push(cell);
      cell = '';
    } else if (letter === '\n') {
      rows.push([...row, cell.replace(/\r$/, '')]);
      row = [];
      cell = '';
    } else cell += letter;
  }
  const [head, ...rest] = rows;
  return rest.map((one) => Object.fromEntries(head.map((key, index) => [key, one[index]])));
}

/* ---------- the official numbers, for 100 grams ---------- */
// USDA's own numbers for: energy in kcal, protein, carbohydrate, fat, fiber.
const wanted = [
  ['208', '1008'],
  ['203', '1003'],
  ['205', '1005'],
  ['204', '1004'],
  ['291', '1079'],
];
const numbers = new Map();
for (const { fdc_id, nutrient_id, amount } of readCsv('food_nutrient')) {
  const place = wanted.findIndex((ids) => ids.includes(nutrient_id));
  if (place < 0) continue;
  const list = numbers.get(fdc_id) ?? [];
  list[place] = Number(amount);
  numbers.set(fdc_id, list);
}
const portions = new Map();
for (const { fdc_id, seq_num, portion_description, gram_weight } of readCsv('food_portion'))
  portions.set(fdc_id, [
    ...(portions.get(fdc_id) ?? []),
    { order: Number(seq_num), words: portion_description, grams: Number(gram_weight) },
  ]);
// The food code stays the same in every release. The FDC ID does not.
const codes = new Map(readCsv('survey_fndds_food').map((one) => [one.fdc_id, one.food_code]));
const foods = readCsv('food').flatMap(({ fdc_id, description }) => {
  const per100 = numbers.get(fdc_id) ?? [];
  if (!wanted.every((_, place) => Number.isFinite(per100[place]) && per100[place] >= 0)) return [];
  return [
    {
      code: codes.get(fdc_id),
      name: description,
      per100,
      portions: (portions.get(fdc_id) ?? [])
        .filter((one) => one.grams > 0)
        .sort((a, b) => a.order - b.order),
    },
  ];
});
const byName = new Map(foods.map((food) => [food.name, food]));
const find = (name) => {
  const food = byName.get(name);
  if (!food) throw new Error(`USDA has no food called "${name}".`);
  return food;
};
const tidy = (value) => Math.round(value * 100) / 100;

/* ---------- everyday foods, with the names people say ---------- */
const used = new Set();
const everyday = readFileSync(here('./everyday.txt'), 'utf8')
  .split('\n')
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => {
    const cells = line.split('|');
    if (cells.length !== 8) throw new Error(`Not 8 parts: ${line}`);
    const [key, name, note, picture, units, weight, entry, other] = cells;
    const [one, many] = units.split(',');
    const grams = Number(weight.replace('~', ''));
    const parts = entry.includes('@')
      ? entry.split(' + ').map((part) => {
          const at = part.lastIndexOf('@');
          return { food: find(part.slice(0, at)), grams: Number(part.slice(at + 1)) };
        })
      : [{ food: find(entry), grams }];
    const mixed = entry.includes('@');
    if (!mixed) {
      used.add(entry);
      const official = parts[0].food.portions.some((portion) => portion.grams === grams);
      if (!official && !weight.startsWith('~'))
        throw new Error(`${name}: USDA has no portion of ${weight} g.`);
    }
    const total = parts.reduce((sum, part) => sum + part.grams, 0);
    if (!(grams > 0) || Math.abs(total - grams) > 1)
      throw new Error(`${name}: the parts weigh ${total} g and not ${weight} g.`);
    const per100 = wanted.map((_, place) =>
      tidy(parts.reduce((sum, part) => sum + part.food.per100[place] * part.grams, 0) / total),
    );
    return [
      key,
      name,
      note,
      picture,
      one,
      many,
      grams,
      ...per100,
      mixed ? 1 : 0,
      other ? other.split(';') : [],
    ];
  });
const keys = everyday.map(([key]) => key);
if (new Set(keys).size !== keys.length) throw new Error('A key is there twice.');

/* ---------- everything else ---------- */
const leaveOut =
  /baby|infant|toddler|formula|human milk|as ingredient|NS as to|school|quantity|^Cheese, paneer$/i;
const pictures = [
  ['pizza', /pizza|calzone/],
  ['burger', /burger|whopper|big mac|quarter pounder|mcdouble|hot dog|frankfurter/],
  ['shake', /shake|protein powder|nutritional|cocoa|chocolate milk/],
  [
    'sweet',
    /cookie|cake|brownie|candy|chocolate|doughnut|pudding|syrup|sugar|jam|jelly|honey|pie\b|pastry|danish|gelatin|frosting|icing/,
  ],
  ['bar', /\bbar\b/],
  [
    'drink',
    /coffee|\btea\b|soft drink|beer|wine|whiskey|vodka|\brum\b|\bgin\b|liqueur|cocktail|energy drink|drink|water/,
  ],
  [
    'mixed',
    /taco|burrito|enchilada|nachos|stew|casserole|pasta with|spaghetti|dinner|soup|chili|fajita|gumbo|goulash/,
  ],
  [
    'bread',
    /bread|toast|bagel|roll\b|bun\b|biscuit|muffin|croissant|tortilla|waffle|pancake|sandwich|cracker|pretzel/,
  ],
  ['rice', /\brice\b|sushi/],
  ['egg', /\begg/],
  ['chicken', /chicken|turkey|duck|poultry|cornish/],
  ['fish', /fish|salmon|tuna|shrimp|crab|lobster|clam|oyster|scallop|cod\b|squid|mussel|seafood/],
  ['meat', /beef|pork|ham\b|lamb|veal|sausage|bacon|steak|venison|salami|bologna|meat|liver|ribs/],
  ['dairy', /milk|cheese|yogurt|cream|butter/],
  ['beans', /bean|lentil|pea\b|peas|hummus|chickpea|soy|tofu/],
  ['nuts', /nut|almond|cashew|pistachio|pecan|seed/],
  ['fatty', /oil|mayonnaise|dressing|margarine|lard|dip\b|sauce|gravy/],
  [
    'grain',
    /cereal|oat|pasta|noodle|macaroni|grits|quinoa|barley|popcorn|chips|potato|corn|granola/,
  ],
  ['banana', /banana|plantain/],
  [
    'fruit',
    /apple|orange|berr|grape|pear|peach|mango|melon|cherr|fruit|juice|plum|pineapple|kiwi|date|fig|lemon|lime|apricot|tomato/,
  ],
];
/** What it is stands before the first comma: "Carrots, cooked with butter" are carrots. */
const vegetable =
  /carrot|broccoli|spinach|greens|lettuce|cabbage|squash|zucchini|beet|onion|pepper|cauliflower|asparagus|mushroom|green beans|vegetable|salad|kale/;
const pictureOf = (name) => {
  const words = name.toLowerCase();
  const [main] = words.split(',');
  if (
    vegetable.test(main) &&
    !/soup|sandwich|pizza|burger|pasta|dressing|juice|chicken|tuna|egg/.test(main)
  )
    return 'veg';
  const by = (text) => pictures.find(([, test]) => test.test(text))?.[0];
  return by(main) ?? by(words) ?? 'veg';
};
/** "Pancakes, plain, NFS" is "Pancakes, plain". NFS means "not further specified". */
const nameOf = (name) =>
  name
    .replace(/, NFS\b/g, '')
    .replace(/\bMcDonalds\b/, 'McDonald’s')
    .replace(/\s+/g, ' ')
    .trim();

const NO_UNIT = /\b(fl )?oz\b|ounce|cubic|surface|yields|guideline|quantity not|^[^1]/i;
const SIZE =
  /^(miniature|mini|small|medium|regular|large|extra large|thin|thick|bite size|individual|(small|large) or thi(n|ck))$/i;
function unitOf({ portions: all }) {
  const usual = all.find((one) => /quantity not/i.test(one.words))?.grams;
  const named = all.flatMap(({ words, grams }) => {
    if (NO_UNIT.test(words)) return [];
    let unit = words
      .replace(/^1 /, '')
      .replace(/\(.*?\)/g, '')
      .replace(/,.*$/, '')
      .replace(/\/.*$/, '')
      .replace(/ +/g, ' ')
      .trim()
      .toLowerCase();
    if (SIZE.test(unit)) unit = `${unit} piece`;
    if (/burger$|sandwich$/.test(unit))
      unit = unit
        .split(' ')
        .at(-1)
        .replace(/^(ham|cheese)burger$/, 'burger');
    // A brand is part of the name already.
    if (unit.includes("'")) unit = 'piece';
    return unit && unit.length <= 22 && /^[a-z][a-z' -]+$/.test(unit) ? [{ unit, grams }] : [];
  });
  // A slice of pizza, never a whole one.
  const slice = named.find(
    (one) => one.unit === 'piece' && named.some((x) => /pizza$/.test(x.unit)),
  );
  const best =
    slice ??
    named.find((one) => one.grams === usual) ??
    named.find((one) => /medium|regular/.test(one.unit)) ??
    named[0];
  // Nobody has a whole cake or almost a liter of smoothie as one.
  if (best && best.grams > 400)
    return named.find((one) => /^(cup|slice|piece)$/.test(one.unit) && one.grams <= 400) ?? best;
  if (best) return best;
  return { unit: 'serving', grams: usual ?? 100 };
}
const seen = new Set(everyday.map(([, name]) => name.toLowerCase()));
const all = foods.flatMap((food) => {
  const name = nameOf(food.name);
  if (used.has(food.name) || leaveOut.test(food.name) || name.length > 80) return [];
  if (seen.has(name.toLowerCase())) return [];
  seen.add(name.toLowerCase());
  const { unit, grams } = unitOf(food);
  return [[food.code, name, pictureOf(name), unit, grams, ...food.per100.map(tidy)]];
});
all.sort((a, b) => a[1].localeCompare(b[1], 'en'));

const lines = (rows) => rows.map((row) => `    ${JSON.stringify(row)}`).join(',\n');
writeFileSync(
  here('../../src/features/food/foods/list.json'),
  `{\n  "release": "2024-10-31",\n  "everyday": [\n${lines(everyday)}\n  ],\n  "all": [\n${lines(all)}\n  ]\n}\n`,
);
console.log(
  `${everyday.length} everyday foods and ${all.length} more, of ${foods.length} complete USDA foods.`,
);
