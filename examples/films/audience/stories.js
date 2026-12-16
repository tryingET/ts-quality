'use strict';
function shopSign() {
  const free = cue('free');
  card(106, 170, 942, 486);
  for (let i=0; i<10; i++) {
    rect(106 + i*94.2, 170, 94.2, 98, i%2 ? paper : coral, [5,5,45,45], 4);
  }
  txt('Free shipping', 577, 369, 97, ink, 'center', 950, 858);
  local(577, 529, -0.035, pop((free+0.15)/0.42), () => {
    rect(-350, -75, 700, 150, accent, 20, 4);
    txt('$50 or more', 0, -6, 90, ink, 'center', 900);
  });
  parcel(1300, 459, 1.12, 'happy', 0.06); glint(1430, 201, 0.8);
}
function priceCards() {
  const asking = index === 3;
  heading(asking ? 'Who tested the middle?' : 'Two passing tests');
  [49, 50, 51].forEach((amount, i) => {
    const middle = i === 1;
    const show = asking || (!middle && cue(i ? 'fifty-one' : 'forty-nine') >= -0.1);
    const x = 363 + 433*i;
    if (!show) {
      rect(x-193, 265, 386, 380, sand, 30);
      txt('?', x, 451, 105, muted);
      return;
    }
    const p = asking ? (middle ? pop(age/0.55) : 1) : pop((cue(i ? 'fifty-one' : 'forty-nine')+0.1)/0.42);
    local(x, 455, asking && middle ? -0.04 : 0, p, () => {
      card(-193, -190, 386, 380, middle ? sun : white);
      txt(`$${amount}`, 0, -73, 101);
      txt(['Paid shipping', 'Free shipping?', 'Free shipping'][i], 0, 24, 39, ink, 'center', 700, 335);
      badge(middle ? 'No test' : 'Pass', 0, 108, middle ? white : mint, 30);
    });
  });
}
function experiment(changed, title, mode, label) {
  heading(title, 67);
  card(114, 262, 944, 374);
  txt(label, 586, 334, 32, muted);
  rect(166, 391, 840, 143, ink, 19);
  txt('total', 403, 457, 79, white, 'center', 750, 300, true);
  local(642, 463, 0, 1 + (changed ? 0.095*Math.sin(clamp(age)*Math.PI) : 0), () => {
    rect(-87, -55, 174, 110, changed ? coral : mint, 18);
    txt(changed ? '>' : '>=', 0, -5, 76, ink, 'center', 800, 148, true);
  });
  txt('50', 840, 457, 79, white, 'center', 750, 187, true);
  const result = mode === 'caught' ? 'Expected: free shipping at $50' :
    changed ? 'Test copy: $50 pays shipping' : '$50 ships free';
  txt(result, 586, 583, 39);
  parcel(1292, 401, 1.01, mode === 'caught' ? 'happy' : changed ? 'worried' : 'wow');
  const tag = {survived: ['Mistake survived', coral], caught: ['Mistake caught', mint],
    probe: ['Test copy', accent], original: ['Original', mint]}[mode];
  badge(tag[0], 1292, 627, tag[1], 35, 361);
}
function note(title, from, lines, detail) {
  heading(title);
  card(432, 260, 1040, 386, white, 40);
  path('M446 412 L366 469 L446 492', white, 5);
  rect(438, 411, 19, 84, white);
  txt(from, 507, 330, 32, muted, 'left', 740);
  lines.forEach((s, i) => txt(s, 507, 417 + i*76, 57, ink, 'left', 860, 895));
  txt(detail, 507, 583, 36, muted, 'left', 670, 895, detail.includes('('));
  parcel(246, 483, 0.87, 'happy', -0.12);
}
function developer() {
  switch (index) {
    case 0: return opener(['The agent’s', 'tests pass.', 'Enough?'], 'Code + tests', 'wow');
    case 1: return shopSign();
    case 2: case 3: return priceCards();
    case 4: return experiment(false, 'ts-quality checks the tests', 'original', 'src/shipping.ts:2');
    case 5: return experiment(cue('over') >= 0, 'Try one small mistake', 'probe', 'Temporary rule');
    case 6: return experiment(true, 'Two tests missed the mistake', 'survived', 'Tested: $49 and $51');
    case 7: return note('Add the missing case', 'You → coding agent', ['Test a $50 order.', 'Shipping should be free.'], 'assert.equal(freeShipping(50), true)');
    case 8: {
      const caught = cue('catches') >= -0.1;
      return experiment(true, caught ? 'The $50 test caught it' : 'Run the same change again', caught ? 'caught' : 'probe', 'Test copy: $49, $50 and $51');
    }
  }
}
function diff() {
  const focus = index === 3 && cue('picks') >= 0;
  const rows = [' export function freeShipping(total: number) {', '-  return total > 50;',
    '+  return total >= 50;', ' }', ' export function discount(total: number) {',
    '   return total >= 100;', ' }', ' export function returnsAllowed(days: number) {'];
  card(86, 146, 1060, 532, white);
  txt('src/shipping.ts', 145, 202, 36, ink, 'left', 800, 865, true);
  rows.forEach((s, i) => {
    const y = 273 + 48*i;
    const color = i === 2 ? mint : i === 1 && !focus ? '#ffd4c3' : white;
    rect(111, y-24, 1010, 48, color, 8);
    const tone = i === 2 ? ink : focus ? '#999ca5' : muted;
    txt(i === 1 ? '' : String(Math.max(i,1)), 135, y-2, 30, tone, 'left', 650);
    txt(s, 185, y-2, 33, tone, 'left', i === 2 ? 850 : 600, 920, true);
  });
  local(1331, 362, 0, 1, () => {
    if (focus) path('M-108 0 H-174 M-149 -25 L-174 0 L-149 25', null, 9);
    txt(focus ? '1' : '6', 0, -16, 122);
    txt(focus ? 'new line' : 'lines of', 0, 84, 46, ink, 'center', 850, 300);
    txt(focus ? 'in scope' : 'context', 0, 141, 46, ink, 'center', 850, 300);
    badge(focus ? 'Line 2' : 'Unchanged', 0, 249, focus ? mint : accent, 29);
  });
}
function maintainer() {
  switch (index) {
    case 0: return opener(['Which line', 'needs a', 'closer look?'], 'Pull request', 'wow');
    case 1: {
      heading('Include $50 orders');
      const added = cue('now') > 0;
      card(134, 253, 1320, 390);
      [['−', 'return total > 50;', 'Before'], ['+', 'return total >= 50;', 'After']].forEach(([sign, code, tag], i) => {
        const y = 358 + i*168;
        rect(171, y-65, 1246, 130, i ? (added ? mint : sand) : '#ffdbc9', 18);
        txt(sign, 245, y-6, 66);
        txt(code, 341, y-6, 60, ink, 'left', 780, 815, true);
        badge(tag, 1285, y, white, 25);
      });
      return;
    }
    case 2: case 3: return diff();
    case 4: return experiment(cue('mistake') >= 0, 'What if the old rule came back?', 'probe', 'src/shipping.ts:2');
    case 5: return experiment(true, 'The tests missed the regression', 'survived', 'Tested: $49 and $51');
    case 6: return note('Request one test', 'Comment on line 2', ['Please test free shipping', 'at exactly $50.'], 'That would catch the old rule.');
  }
}
function lead() {
  if (!index) return opener(['Three rules.', 'Time for', 'only two.'], 'Release day', 'worried');
  const titles = ['', 'Three rules at checkout', 'One file, three functions', 'Limit the run to two changes',
    'Two functions get a turn', 'What about returns?', 'Look for the missing function', 'Raise the limit and rerun'];
  heading(titles[index]);
  const all = index === 7 && cue('returns') >= -0.12;
  const showCap = index === 3 || index === 4 || index === 7;
  const cap = index === 7 && cue('three') >= -0.15 ? 3 : 2;
  const label = showCap ? `mutations.maxSites: ${cap}` : index === 1 ? 'Checkout' : index === 2 ? 'src/shipping.ts' : '2 of 3 sampled';
  badge(label, 800, 275, accent, 26);
  const names = ['Shipping', 'Discounts', 'Returns'];
  names.forEach((name, i) => {
    const sampled = index >= 5 ? (i < 2 || all) : index === 4 && i < 2 && cue(i ? 'discounts' : 'shipping') >= -0.24;
    const missed = !sampled && index >= 5;
    const a = index === 1 ? pop((age - 0.1*i)/0.5) : 1;
    const mention = index === 1 ? cue(name.toLowerCase()) : -1;
    const point = mention >= 0 ? Math.sin(Math.PI * clamp(mention / 0.86)) : 0;
    local(327 + i*472, 482 - 27*point, missed ? -0.034 : 0, a, () => {
      card(-212, -132, 424, 264, missed ? '#ffdac6' : white);
      txt(name, 0, -64, 54, ink, 'center', 900, 363);
      txt(['freeShipping', 'discount', 'returnsAllowed'][i], 0, 7, 32, muted, 'center', 650, 370, true);
      const status = sampled ? 'Sampled' : missed ? 'Not sampled' : `Line ${[2,5,8][i]}`;
      badge(status, 0, 74, sampled ? mint : missed ? coral : sand, 26);
    });
  });
  const sub = ['', '', '', 'One temporary change at a time', 'Two slots, three functions', 'No mutation tried on line 8',
    'run.json   /   mutationSelection.excluded   /   line 8: budget-sites', all ? '3 of 3 functions sampled' : 'Check line 8 again'];
  txt(sub[index], 800, 686, index === 6 ? 32 : 39, ink, 'center', 750, 1440, index === 6);
}
function receipt(title, charge, experiment = false) {
  heading(title);
  card(444, 256, 1012, 390, white, 17);
  const values = [['Order', '$50'], ['Shipping', charge === null ? '?' : `$${charge}`], ['Total', charge === null ? '—' : `$${50+charge}`]];
  values.forEach(([s, value], i) => {
    const y = 334 + i*115;
    if (i === 1) rect(476, y-53, 948, 102, charge === null ? sand : charge ? coral : mint, 14);
    txt(s, 525, y-6, 56, ink, 'left', i === 2 ? 920 : 680);
    txt(value, 1370, y-6, 67, ink, 'right', 900);
  });
  parcel(249, 437, 0.85, charge === null ? 'wow' : charge ? 'worried' : 'happy', -0.12);
  badge(experiment ? 'Test copy' : 'Checkout', 249, 637, experiment ? sun : accent, 29);
  if (charge === 0 && !experiment) glint(243, 220, 1.08);
}
function builder() {
  switch (index) {
    case 0: return opener(['Your shop.', 'Your first', 'customer.'], 'Built by chat', 'happy');
    case 1: return shopSign();
    case 2: {
      const paid = cue('five') >= -0.22;
      return receipt(paid ? 'Where did that $5 come from?' : 'A $50 order', paid ? 5 : null);
    }
    case 3: return receipt('Try this order before launch', 5);
    case 4: return note('Tell your app builder', 'Your message', ['At $50, shipping is free.', 'Fix it and add a test.'], 'Expected total: $50');
    case 5: return note('Would the test notice?', 'Your next message', ['Put the fee back', 'in a test copy only.'], 'Does the new test catch it?');
    case 6: return receipt('ts-quality tries the old rule', 5, true);
    case 7: return receipt('The test caught the extra $5', 5, true);
    case 8: return receipt('Back at checkout', 0);
  }
}
window.seek = seconds => {
  t = seconds;
  index = film.segments.findLastIndex(s => s.start_s <= t);
  beat = film.segments[index]; age = t - beat.start_s;
  header();
  ({developer, maintainer, lead, builder})[film.role]();
  caption();
};
document.fonts.ready.then(() => { window.seek(0); window.__ready = true; });
