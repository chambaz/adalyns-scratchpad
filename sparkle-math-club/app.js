const adventures = {
  columns: {title:'Addition & Subtraction', icon:'+−', tagline:'Build big numbers, one column at a time.', intro:'Start with the ones, then move left. Let’s see when we need to trade!', colors:['#fce1f2','#f7cce8','#d9439d','#f494c9']},
  multiply: {title:'Multiplication', icon:'×', tagline:'Make equal groups and count the stars.', intro:'Make equal groups of stars. The first number is stars in each group. The second number is how many groups.', colors:['#efe1ff','#e7d1fa','#9545e2','#c793f7']},
  divide: {title:'Division', icon:'÷', tagline:'Share sparkly stars into equal groups.', intro:'Deal the stars one at a time so every plate gets the same amount.', colors:['#e0f7f1','#c5edeb','#24a896','#75d9c2']},
  tables: {title:'Times Tables', icon:'123', tagline:'Find a pattern in your favorite table.', intro:'Pick a table. Tap a fact to see its equal groups.', colors:['#fff0d7','#f8dfb7','#da802f','#f9bb72']},
  line: {title:'Number Line', icon:'↔', tagline:'Jump left and right, even past zero!', intro:'Start on a number. Add to hop right or subtract to hop left.', colors:['#e7e9ff','#d8dbfa','#6464d5','#a4a4f8']},
  powers: {title:'Powers', icon:'2²', tagline:'Build squares, cubes, and powers of ten.', intro:'See what happens when you multiply the same number again and again.', colors:['#fbe3f4','#f1cae8','#c34aaf','#ee8bd1']},
  geometry: {title:'Geometry', icon:'◇', tagline:'Meet shapes and trace their sides.', intro:'Pick a shape, then count its straight sides and corners.', colors:['#e0f5fe','#cbe8fb','#3e92d4','#83c6f1']}
};

const home = document.querySelector('#home');
const activity = document.querySelector('#activity');
const sound = document.querySelector('#sound');
let readAloud = false;
let openActivity = null;
let lastActivity = null;
let hopTimer;

function speak(message) {
  if (!readAloud) return;
  speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(message);
  line.rate = 0.84;
  speechSynthesis.speak(line);
}

if ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window) {
  sound.hidden = false;
  sound.addEventListener('click', () => {
    readAloud = !readAloud;
    sound.setAttribute('aria-pressed', readAloud);
    if (readAloud) speak(openActivity ? adventures[openActivity].intro : 'Welcome to Sparkle Math Club! Pick an adventure.');
    else speechSynthesis.cancel();
  });
}

function theme(item) {
  return ['tint','edge','accent','glow'].map((name, i) => '--' + name + ':' + item.colors[i]).join(';');
}

document.querySelector('#cards').innerHTML = Object.entries(adventures).map(([id, item]) =>
  '<a class="card" id="card-' + id + '" href="#' + id + '" style="' + theme(item) + '"><span class="tile-icon" aria-hidden="true">' +
  item.icon + '</span><span class="card-glint" aria-hidden="true">✧</span><h3>' + item.title + '</h3><p>' + item.tagline + '</p></a>'
).join('');

const byId = id => document.getElementById(id);
const range = count => Array.from({length:count}, (_, i) => i);
const number = (id, label, value, min, max) => '<label for="' + id + '">' + label +
  ' <input type="number" inputmode="' + (min < 0 ? 'text' : 'numeric') + '" step="1" id="' + id + '" value="' + value + '" min="' + min + '" max="' + max + '"></label>';
const pick = (id, label, selected = false) => '<button type="button" class="pick" id="' + id +
  '" aria-pressed="' + selected + '">' + label + '</button>';
const button = (id, label, primary = false) => '<button type="button" id="' + id + '" class="' +
  (primary ? 'primary' : 'secondary') + '">' + label + '</button>';

function value(id) {
  const field = byId(id);
  const n = Math.min(Number(field.max), Math.max(Number(field.min), Math.trunc(field.valueAsNumber || 0)));
  if (field.valueAsNumber !== n) field.value = n;
  return n;
}

function mount(markup) {
  byId('playground').innerHTML = markup;
}

function note(message, read = true) {
  byId('note').textContent = message;
  if (read) speak(message);
}

const noteArea = '<p class="note" id="note" role="status"></p>';

function route() {
  const hash = location.hash.slice(1);
  clearInterval(hopTimer);
  if (!Object.hasOwn(adventures, hash)) {
    home.hidden = false;
    activity.hidden = true;
    if (hash === 'adventures') {
      const title = byId('pick-title');
      const card = lastActivity && byId('card-' + lastActivity);
      (openActivity && card ? card : title).focus({preventScroll:true});
      byId('adventures').scrollIntoView();
    } else if (openActivity) {
      document.querySelector('.brand').focus({preventScroll:true});
      window.scrollTo(0, 0);
    }
    openActivity = null;
    return;
  }
  openActivity = lastActivity = hash;
  const item = adventures[hash];
  home.hidden = true;
  activity.hidden = false;
  activity.innerHTML = '<div class="activity-layout" style="' + theme(item) + '"><a href="#adventures" class="home-link">⌂ All adventures</a>' +
    '<div class="activity-head"><span aria-hidden="true" class="tile-icon">' + item.icon + '</span><h1 id="activity-title" tabindex="-1">' +
    item.title + '</h1></div><p class="activity-intro">' + item.intro +
    '</p><div class="playground" id="playground" aria-labelledby="activity-title"></div></div>';
  activity.setAttribute('aria-labelledby','activity-title');
  games[hash]();
  window.scrollTo(0, 0);
  byId('activity-title').focus({preventScroll:true});
  speak(item.intro);
}

function columns() {
  mount('<div class="tabs">' + pick('add','Add ＋',true) + pick('subtract','Subtract −') +
    '</div><form id="problem" class="controls">' + number('first','First',48,0,999) +
    number('second','Second',37,0,999) + '<button class="secondary">Set numbers</button></form>' +
    '<div id="column-work"></div>' + noteArea + '<div class="actions">' +
    button('column-step','Do the ones',true) + button('column-reset','Start over') + '</div>');

  let add = true;
  let top, bottom, working, carry, solved, places, pos;
  const names = ['ones','tens','hundreds','thousands'];

  function start(read = true) {
    const a = value('first'), b = value('second');
    if (!add && b > a) {
      byId('column-work').innerHTML = '';
      byId('column-step').disabled = true;
      note('For these column steps, put the bigger number first. Try ' + b + ' minus ' + a + '.', read);
      return;
    }
    places = Math.max(2, String(Math.max(a,b,add ? a + b : 0)).length);
    top = String(a).split('').reverse().map(Number);
    bottom = String(b).split('').reverse().map(Number);
    working = range(places).map(i => top[i] ?? 0);
    carry = range(places).fill(0);
    solved = [];
    pos = 0;
    render();
    note('Line up the ones. The ones column is on the right.', read);
  }

  function render() {
    const indexes = range(places).reverse();
    const row = (operator, get, extra = '') => '<tr class="' + extra + '"><td class="operator">' + operator + '</td>' +
      indexes.map(i => '<td class="' + (i === pos ? 'active' : '') + '">' + get(i) + '</td>').join('') + '</tr>';
    byId('column-work').innerHTML = '<table class="columns" aria-label="Math in place-value columns"><thead><tr><th></th>' +
      indexes.map(i => '<th scope="col">' + names[i] + '</th>').join('') + '</tr></thead><tbody>' +
      row('', i => add ? carry[i] || '' : working[i] !== (top[i] ?? 0) ? working[i] : '', 'helper') +
      row('', i => !add && working[i] !== (top[i] ?? 0) ? '<s>' + (top[i] ?? 0) + '</s>' : top[i] ?? '') +
      row(add ? '＋' : '−', i => bottom[i] ?? '') +
      row('=', i => solved[i] ?? '', 'result') + '</tbody></table>';
    byId('column-step').disabled = pos === places;
    byId('column-step').textContent = pos < places ? 'Do the ' + names[pos] : 'All done! ✦';
  }

  function step() {
    const i = pos;
    const a = add ? (top[i] ?? 0) + carry[i] : working[i];
    const b = bottom[i] ?? 0;
    let message;
    if (add) {
      const sum = a + b;
      solved[i] = sum % 10;
      if (sum >= 10) carry[i + 1] = 1;
      const terms = (top[i] ?? 0) + ' plus ' + b + (carry[i] ? ' plus 1 from the last column' : '');
      message = terms + ' is ' + sum + '. Write ' + solved[i] +
        (sum >= 10 ? ' and trade ten ' + names[i] + ' for one in the ' + names[i + 1] + ' column.' : '.');
    } else {
      if (a < b) {
        let source = i + 1;
        while (!working[source]) source++;
        working[source]--;
        for (let slot = source - 1; slot > i; slot--) working[slot] = 9;
        working[i] += 10;
        message = 'Trade one from the ' + names[source] + (source > i + 1 ? ' and trade again across the zero.' : ' for ten ' + names[i] + '.');
        message += ' Now ' + working[i] + ' minus ' + b + ' is ' + (working[i] - b) + '.';
      } else {
        message = a + ' minus ' + b + ' is ' + (a - b) + '.';
      }
      solved[i] = working[i] - b;
    }
    pos++;
    if (pos === places) message += ' The answer is ' + Number(solved.slice().reverse().join('')) + '! ✦';
    render();
    note(message);
    if (pos === places) byId('column-reset').focus({preventScroll:true});
  }

  for (const id of ['add','subtract']) {
    byId(id).onclick = () => {
      add = id === 'add';
      byId('add').setAttribute('aria-pressed',add);
      byId('subtract').setAttribute('aria-pressed',!add);
      if (!add && value('first') === 48 && value('second') === 37) {
        byId('first').value = 302;
        byId('second').value = 178;
      }
      start();
    };
  }
  byId('problem').onsubmit = event => { event.preventDefault(); start(); };
  byId('column-step').onclick = step;
  byId('column-reset').onclick = () => { start(); if (!byId('column-step').disabled) byId('column-step').focus(); };
  start(false);
}

function stars(count, label) {
  return '<div class="group"><span aria-hidden="true">' + (count ? '★'.repeat(count) : '·') +
    '</span><small>' + label + ' · ' + count + '</small></div>';
}

function multiply() {
  mount('<form class="controls" id="problem">' + number('size','Stars per group',3,1,12) +
    number('count','Groups',10,1,12) + '<button class="primary">Make groups</button></form>' +
    '<div class="equation" id="equation"></div><div class="groups" id="groups"></div>' + noteArea);
  function draw(read = true) {
    const size = value('size'), count = value('count');
    byId('equation').textContent = size + ' × ' + count + ' = ' + size * count;
    byId('groups').innerHTML = range(count).map(i => stars(size, 'Group ' + (i + 1))).join('');
    note(count + ' ' + (count === 1 ? 'group' : 'groups') + ' of ' + size + ' makes ' + size * count + ' stars in all.', read);
  }
  byId('problem').onsubmit = event => { event.preventDefault(); draw(); };
  draw(false);
}

function divide() {
  mount('<form class="controls" id="problem">' + number('total','Stars',12,1,36) +
    number('count','Plates',4,1,12) + '<button class="secondary">Set up plates</button></form>' +
    '<div class="equation" id="equation"></div><div class="groups" id="groups"></div>' +
    noteArea + '<div class="actions">' + button('deal','Deal one star',true) + button('deal-all','Share them all') + '</div>');
  let total, count, dealt;
  function reset(read = true) {
    total = value('total');
    count = value('count');
    dealt = 0;
    draw(read);
  }
  function draw(read = true) {
    const each = Math.floor(dealt / count);
    const extra = dealt % count;
    const remaining = total - dealt;
    const finalEach = Math.floor(total / count);
    const leftovers = total % count;
    byId('groups').innerHTML = range(count).map(i => stars(each + Number(i < extra), 'Plate ' + (i + 1))).join('');
    byId('equation').textContent = total + ' ÷ ' + count + ' = ' +
      (remaining ? '?' : finalEach + (leftovers ? ' remainder ' + leftovers : ''));
    byId('deal').disabled = byId('deal-all').disabled = remaining === 0;
    note(remaining ? remaining + ' ' + (remaining === 1 ? 'star' : 'stars') + ' left to deal.' :
      finalEach + ' on every plate' + (leftovers ? ', with ' + leftovers + ' left over after each plate gets its equal share.' : '! ✦'), read);
    if (!remaining && leftovers) byId('groups').innerHTML = range(count).map(i => stars(finalEach, 'Plate ' + (i + 1))).join('') +
      stars(leftovers, 'Left over');
  }
  byId('problem').onsubmit = event => { event.preventDefault(); reset(); };
  byId('deal').onclick = () => { dealt++; draw(); };
  byId('deal-all').onclick = () => { dealt = total; draw(); };
  reset(false);
}

function tables() {
  mount('<div class="tabs" aria-label="Choose a times table">' +
    range(12).map(i => pick('table-' + (i + 1), (i + 1) + '×', i === 1)).join('') +
    '</div><div class="facts" id="facts"></div>' + noteArea + '<div class="groups" id="groups" style="margin-top:12px"></div>');
  function selectTable(size, read = true) {
    document.querySelectorAll('[id^="table-"]').forEach(tab => tab.setAttribute('aria-pressed', tab.id === 'table-' + size));
    byId('facts').innerHTML = range(12).map(i => '<button class="pick fact" id="fact-' + i +
      '" aria-pressed="false">' + size + ' × ' + (i + 1) + ' = ' + size * (i + 1) + '</button>').join('');
    byId('groups').innerHTML = '';
    note('Count by ' + size + ': ' + size + ', ' + size * 2 + ', ' + size * 3 + ', ' + size * 4 + '…', read);
    byId('facts').querySelectorAll('button').forEach((fact, i) => {
      fact.onclick = () => {
        byId('facts').querySelectorAll('button').forEach(option => option.setAttribute('aria-pressed', option === fact));
        byId('groups').innerHTML = range(i + 1).map(j => stars(size, 'Group ' + (j + 1))).join('');
        note((i + 1) + ' ' + (i ? 'groups' : 'group') + ' of ' + size + ' makes ' + size * (i + 1) + '.');
      };
    });
  }
  range(12).forEach(i => { byId('table-' + (i + 1)).onclick = () => selectTable(i + 1); });
  selectTable(2, false);
}

function line() {
  mount('<form class="controls" id="problem">' + number('start','Start',-6,-10,10) +
    pick('right','＋ Add',true) + pick('left','− Subtract') + number('distance','Hops',8,0,20) +
    '<button class="secondary">Set up hops</button></form><div class="equation" id="equation"></div>' +
    '<div class="line-wrap" id="line-wrap" tabindex="0" aria-label="Number line from negative ten to ten"><div class="number-line" id="line"></div></div>' +
    noteArea + '<div class="actions">' + button('hop','Hop once',true) + button('play','Play all hops') +
    button('line-reset','Start over') + '</div>');
  let start, distance, direction = 1, count, valid;
  const display = n => String(n).replace('-', '−');
  const left = byId('left');
  const right = byId('right');
  function reset(read = true) {
    clearInterval(hopTimer);
    start = value('start');
    distance = value('distance');
    count = 0;
    valid = Math.abs(start + distance * direction) <= 10;
    draw();
    note(!valid ? 'That goes off our number line. Try ' + (direction === 1 ? 10 - start : start + 10) + ' hops or fewer.' :
      distance ? 'Start at ' + start + '. Hop ' + (direction === 1 ? 'right' : 'left') + ' ' + distance + ' times.' :
      'Zero hops! Stay at ' + start + '.', read);
  }
  function draw() {
    const current = start + count * direction;
    byId('line').innerHTML = range(21).map(i => {
      const tick = i - 10;
      return '<div class="tick ' + (tick === 0 ? 'zero ' : '') +
        (tick >= Math.min(start,current) && tick <= Math.max(start,current) ? 'visited' : '') +
        '"' + (tick === current ? ' aria-current="step"' : '') +
        '><span class="marker" aria-hidden="true">' + (tick === current ? '★' : '') +
        '</span><b>' + display(tick) + '</b></div>';
    }).join('');
    const wrap = byId('line-wrap');
    const marker = wrap.querySelector('[aria-current]');
    const markerBounds = marker.getBoundingClientRect();
    const wrapBounds = wrap.getBoundingClientRect();
    wrap.scrollLeft += markerBounds.left + markerBounds.width / 2 - (wrapBounds.left + wrapBounds.width / 2);
    const finished = count === distance;
    byId('equation').textContent = display(start) + (direction === 1 ? ' + ' : ' − ') + distance + ' = ' +
      (finished ? display(current) : '?');
    byId('hop').disabled = byId('play').disabled = !valid || finished;
  }
  function hop() {
    count++;
    draw();
    if (count === distance) {
      clearInterval(hopTimer);
      note('You landed on ' + (start + count * direction) + '! ✦');
      byId('line-reset').focus({preventScroll:true});
    } else {
      note('Hop ' + count + ' of ' + distance + '. You’re on ' + (start + count * direction) + '.');
    }
  }
  for (const option of [left,right]) {
    option.onclick = () => {
      direction = option === right ? 1 : -1;
      left.setAttribute('aria-pressed', direction === -1);
      right.setAttribute('aria-pressed', direction === 1);
      reset();
    };
  }
  byId('problem').onsubmit = event => { event.preventDefault(); reset(); };
  byId('hop').onclick = () => { clearInterval(hopTimer); hop(); };
  byId('play').onclick = () => { clearInterval(hopTimer); hop(); if (count < distance) hopTimer = setInterval(hop, 650); };
  byId('line-reset').onclick = () => { reset(); if (!byId('hop').disabled) byId('hop').focus(); };
  reset(false);
}

function powers() {
  mount('<div class="tabs">' + pick('square','Squares',true) + pick('cube','Cubes') +
    pick('ten','Powers of 10') + '</div><div class="controls" id="power-options"></div>' +
    '<div class="equation" id="equation"></div><div class="groups" id="blocks"></div>' + noteArea);
  let mode = 'square';
  let size = 3;
  let exponent = 2;
  function draw(read = true) {
    const ten = mode === 'ten';
    const cube = mode === 'cube';
    const power = ten ? exponent : cube ? 3 : 2;
    const base = ten ? 10 : size;
    const result = base ** power;
    byId('equation').innerHTML = base + '<sup>' + power + '</sup> = ' +
      range(power).map(() => base).join(' × ') + ' = ' + result.toLocaleString('en-US');
    byId('blocks').innerHTML = ten ? '<div class="ten-stack" aria-label="Successive powers of ten">' +
      range(power + 1).map(i => (i ? '<span>×10</span>' : '') + '<span>' + (10 ** i).toLocaleString('en-US') + '</span>').join('') +
      '</div>' : range(cube ? size : 1).map((_,i) => '<div><div class="block-layer" style="grid-template-columns:repeat(' +
      size + ',1fr)" role="img" aria-label="' + size + ' rows of ' + size + ' blocks">' +
      range(size * size).map(() => '<span class="block"></span>').join('') + '</div>' +
      (cube ? '<span class="layer-label">Layer ' + (i + 1) + '</span>' : '') + '</div>').join('');
    note(ten ? 'Start at 1. Multiply by 10 ' + power + (power === 1 ? ' time' : ' times') + '. Count the zeros!' :
      cube ? size + ' layers of ' + size * size + ' blocks make a cube with ' + result + ' blocks.' :
      size + ' rows of ' + size + ' blocks make a square with ' + result + ' blocks.', read);
  }
  function options(read = true) {
    const ten = mode === 'ten';
    byId('power-options').innerHTML = '<span>' + (ten ? 'Choose a power' : 'Blocks along each edge') + '</span>' +
      range(ten ? 6 : 5).map(i => pick('power-' + (i + 1), i + 1, i + 1 === (ten ? exponent : size))).join('');
    byId('power-options').querySelectorAll('button').forEach((option,i) => {
      option.onclick = () => {
        if (ten) exponent = i + 1;
        else size = i + 1;
        byId('power-options').querySelectorAll('button').forEach(el => el.setAttribute('aria-pressed', el === option));
        draw();
      };
    });
    draw(read);
  }
  for (const id of ['square','cube','ten']) {
    byId(id).onclick = () => {
      mode = id;
      for (const tab of ['square','cube','ten']) byId(tab).setAttribute('aria-pressed', tab === id);
      options();
    };
  }
  options(false);
}

function geometry() {
  const shapes = {
    Triangle: {points:[[50,3],[96,94],[4,94]], detail:'A triangle has three straight sides.'},
    Square: {points:[[5,5],[95,5],[95,95],[5,95]], detail:'A square has four sides of the same length.'},
    Rectangle: {points:[[1,20],[99,20],[99,80],[1,80]], detail:'This rectangle has two long sides and two short sides.'},
    Pentagon: {points:[[50,1],[98,37],[80,95],[20,95],[2,37]], detail:'A pentagon has five straight sides.'},
    Circle: {points:[], detail:'A circle is round all the way around. It has zero straight sides and zero corners.'}
  };
  mount('<div class="tabs">' + Object.keys(shapes).map(name => pick(name, name, name === 'Triangle')).join('') +
    '</div><div id="shape" class="shape" role="img"></div><div class="equation" id="equation"></div>' + noteArea +
    '<div class="actions">' + button('side','Trace a side',true) + button('corner','Count a corner') + button('shape-reset','Start over') + '</div>');
  let selected = 'Triangle';
  let sides, corners;
  function reset(read = true) {
    sides = corners = 0;
    draw();
    note(shapes[selected].detail, read);
  }
  function draw() {
    const points = shapes[selected].points;
    const path = points.map(([x,y]) => x + '% ' + y + '%').join(', ');
    byId('shape').setAttribute('aria-label', selected);
    byId('shape').innerHTML = '<div class="shape-fill" style="' + (points.length ? 'clip-path:polygon(' + path + ')' : 'border-radius:50%') + '"></div>' +
      points.slice(0,sides).map(([x,y],i) => {
        const [endX,endY] = points[(i + 1) % points.length];
        const dx = (endX - x) * 1.5, dy = (endY - y) * 1.5;
        return '<span class="shape-side" style="left:' + x + '%;top:' + y + '%;width:' + Math.hypot(dx,dy) +
          'px;transform:translateY(-50%) rotate(' + Math.atan2(dy,dx) + 'rad)"></span>';
      }).join('') + points.slice(0,corners).map(([x,y]) =>
      '<span class="shape-point" style="left:' + x + '%;top:' + y + '%"></span>').join('');
    byId('equation').textContent = sides + ' straight ' + (sides === 1 ? 'side' : 'sides') + ' · ' + corners + (corners === 1 ? ' corner' : ' corners');
    byId('side').disabled = sides === points.length;
    byId('corner').disabled = corners === points.length;
  }
  for (const name of Object.keys(shapes)) {
    byId(name).onclick = () => {
      selected = name;
      Object.keys(shapes).forEach(option => byId(option).setAttribute('aria-pressed', option === name));
      reset();
    };
  }
  function count(isSide) {
    const total = shapes[selected].points.length;
    const current = isSide ? ++sides : ++corners;
    const word = isSide ? 'straight side' : 'corner';
    draw();
    const complete = sides === total && corners === total;
    note(current === total ? 'You found all ' + total + ' ' + word + 's! ✦' : 'You found ' + current + ' ' + word + (current === 1 ? '.' : 's.'));
    if (current === total) byId(complete ? 'shape-reset' : isSide ? 'corner' : 'side').focus({preventScroll:true});
  }
  byId('side').onclick = () => count(true);
  byId('corner').onclick = () => count(false);
  byId('shape-reset').onclick = () => { reset(); if (!byId('side').disabled) byId('side').focus(); };
  reset(false);
}

const games = {columns, multiply, divide, tables, line, powers, geometry};
window.addEventListener('hashchange', route);
route();
