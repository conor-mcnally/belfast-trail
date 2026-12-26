// The sample puzzle: pick letters off the plaque to spell a word.
// It runs entirely on this page. In the real game, answers are checked on the server.
(() => {
  const root = document.querySelector('[data-puzzle]');
  if (!root) return;

  const ANSWER = 'HARBOUR';
  const HINTS = [
    'Count letters only. Skip spaces, commas and apostrophes.',
    "It's a place ships come home to.",
    `The answer is ${ANSWER}.`,
  ];
  const CHANCES = 3;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const $ = (sel) => root.querySelector(sel);
  const form = $('[data-form]');
  const boxesEl = $('[data-boxes]');
  const feedback = $('[data-feedback]');
  const checkBtn = $('[data-check]');
  const hintBtn = $('[data-hint]');
  const hintsEl = $('[data-hints]');
  const againBtn = $('[data-again]');
  const chancesText = $('[data-chances-text]');
  const bars = [...root.querySelectorAll('[data-chances] .bars i')];

  // Wrap every character of the plaque in a span, and index the letters per line.
  const byLetter = new Map();
  [...root.querySelectorAll('[data-plaque] li')].forEach((li, lineIdx) => {
    const text = li.textContent;
    li.textContent = '';
    li.setAttribute('aria-label', `Line ${lineIdx + 1}: ${text}`);
    const inner = document.createElement('span');
    inner.setAttribute('aria-hidden', 'true');
    let n = 0;
    for (const c of text) {
      const span = document.createElement('span');
      span.textContent = c;
      if (/[a-z]/i.test(c)) {
        n += 1;
        span.className = 'ch';
        const key = c.toUpperCase();
        if (!byLetter.has(key)) byLetter.set(key, []);
        byLetter.get(key).push({ line: lineIdx + 1, n, el: span });
      }
      inner.append(span);
    }
    li.append(inner);
  });

  // One place on the plaque for each letter of the answer, never the same place twice.
  const used = new Set();
  const picks = [...ANSWER].map((letter, i) => {
    const spots = byLetter.get(letter) || [];
    for (let k = 0; k < spots.length; k++) {
      const spot = spots[(i * 2 + 1 + k) % spots.length];
      if (!used.has(spot)) { used.add(spot); return spot; }
    }
    return null;
  });

  const cluesEl = $('[data-clues]');
  picks.forEach((p) => {
    const li = document.createElement('li');
    li.textContent = p ? `Line ${p.line}, letter ${p.n}` : 'Any letter';
    cluesEl.append(li);
  });

  // Letter boxes.
  const boxes = [...ANSWER].map((_, i) => {
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'text';
    input.maxLength = 2;
    input.autocapitalize = 'characters';
    input.spellcheck = false;
    input.id = `letter-${i + 1}`;
    input.setAttribute('aria-label', `Letter ${i + 1} of ${ANSWER.length}`);
    boxesEl.append(input);
    return input;
  });

  const letterOf = (s) => (s.toUpperCase().match(/[A-Z]/g) || []).pop() || '';

  boxes.forEach((input, i) => {
    input.addEventListener('input', () => {
      input.value = letterOf(input.value);
      form.classList.remove('wrong');
      if (input.value && i < boxes.length - 1) boxes[i + 1].focus();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !input.value && i > 0) { boxes[i - 1].focus(); boxes[i - 1].value = ''; e.preventDefault(); }
      if (e.key === 'ArrowLeft' && i > 0) { boxes[i - 1].focus(); e.preventDefault(); }
      if (e.key === 'ArrowRight' && i < boxes.length - 1) { boxes[i + 1].focus(); e.preventDefault(); }
    });
    input.addEventListener('paste', (e) => {
      const letters = (e.clipboardData.getData('text').toUpperCase().match(/[A-Z]/g) || []);
      if (!letters.length) return;
      e.preventDefault();
      letters.slice(0, boxes.length - i).forEach((c, k) => { boxes[i + k].value = c; });
      boxes[Math.min(i + letters.length, boxes.length - 1)].focus();
    });
  });

  let chancesLeft = CHANCES;
  let hintsShown = 0;
  let done = false;

  function showChances() {
    bars.forEach((b, i) => b.classList.toggle('used', i >= chancesLeft));
    chancesText.textContent = chancesLeft === 1 ? '1 chance' : `${chancesLeft} chances`;
  }

  function say(text, bad = false) {
    feedback.textContent = text;
    feedback.classList.toggle('bad', bad);
  }

  function lightUp() {
    picks.forEach((p, i) => {
      if (!p) return;
      if (reduceMotion) p.el.classList.add('lit');
      else setTimeout(() => p.el.classList.add('lit'), 160 * i);
    });
  }

  function finish(solved) {
    done = true;
    boxes.forEach((b, i) => { b.value = ANSWER[i]; b.readOnly = true; });
    form.classList.remove('wrong');
    form.classList.toggle('solved', solved);
    checkBtn.disabled = true;
    hintBtn.disabled = true;
    againBtn.hidden = false;
    lightUp();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (done) return;
    const given = boxes.map((b) => b.value).join('');
    if (given.length < ANSWER.length) {
      say(`Fill in all ${ANSWER.length} letters first.`);
      boxes.find((b) => !b.value)?.focus();
      return;
    }
    if (given === ANSWER) {
      finish(true);
      say(`That's it: ${ANSWER}. On a trail, the story would move on and your team would head for the next stop.`);
      return;
    }
    chancesLeft -= 1;
    showChances();
    form.classList.add('wrong');
    if (chancesLeft === 0) {
      finish(false);
      say(`The answer was ${ANSWER}. On a trail, you'd carry on to the next stop.`, true);
    } else {
      say(`Not quite. ${chancesLeft === 1 ? '1 chance' : `${chancesLeft} chances`} left.`, true);
    }
  });

  hintBtn.addEventListener('click', () => {
    if (done || hintsShown >= HINTS.length) return;
    const li = document.createElement('li');
    const label = document.createElement('b');
    label.textContent = `Hint ${hintsShown + 1}`;
    li.append(label, document.createTextNode(HINTS[hintsShown]));
    hintsEl.append(li);
    hintsShown += 1;
    const left = HINTS.length - hintsShown;
    hintBtn.textContent = left ? `Hint (${left} left)` : 'No hints left';
    hintBtn.disabled = left === 0;
  });

  againBtn.addEventListener('click', () => {
    done = false;
    chancesLeft = CHANCES;
    hintsShown = 0;
    showChances();
    boxes.forEach((b) => { b.value = ''; b.readOnly = false; });
    form.classList.remove('wrong', 'solved');
    root.querySelectorAll('.ch.lit').forEach((el) => el.classList.remove('lit'));
    hintsEl.textContent = '';
    hintBtn.textContent = `Hint (${HINTS.length} left)`;
    checkBtn.disabled = false;
    hintBtn.disabled = false;
    againBtn.hidden = true;
    say('');
    boxes[0].focus();
  });

  showChances();
})();
