const wordsForm = document.querySelector('#words-form');
const wordsInput = document.querySelector('#words-input');
const wordsSource = document.querySelector('#words-source');
const wordsTarget = document.querySelector('#words-target');
const wordsOutput = document.querySelector('#words-output');
const wordsMessage = document.querySelector('#words-message');
let words = {}; // Ассоциативный массив: ключ -> данные элемента.
let initialColor = '';
let drag = null;

function randomColor() {
  return `hsl(${Math.floor(Math.random() * 360)} 65% 78%)`;
}

// Сначала строчные, затем заглавные, затем числа.
function parseWords(text) {
  const parts = text.split(/[-–—]/).map(word => word.trim()).filter(Boolean);
  const lower = [], upper = [], numbers = [];
  for (const word of parts) {
    if (/^\d+(?:[.,]\d+)?$/.test(word)) numbers.push(word);
    else if (/^\p{L}/u.test(word)) {
      (word[0] === word[0].toLocaleLowerCase() ? lower : upper).push(word);
    } else throw new Error('Начинайте слова с буквы; числа вводите без знака. Разделитель — дефис.');
  }
  lower.sort((a, b) => a.localeCompare(b, 'ru'));
  upper.sort((a, b) => a.localeCompare(b, 'ru'));
  numbers.sort((a, b) => Number(a.replace(',', '.')) - Number(b.replace(',', '.')));
  const result = {};
  for (const [prefix, group] of [['a', lower], ['b', upper], ['n', numbers]]) {
    group.forEach((value, index) => { result[prefix + (index + 1)] = value; });
  }
  return result;
}

function place(item, x, y) {
  const field = item.parentElement;
  if (item.offsetHeight + 16 > field.clientHeight) {
    field.style.minHeight = `${item.offsetHeight + 16}px`;
  }
  item.style.left = `${Math.max(0, Math.min(x, field.clientWidth - item.offsetWidth))}px`;
  item.style.top = `${Math.max(0, Math.min(y, field.clientHeight - item.offsetHeight))}px`;
}

// Возвращённые элементы занимают места в исходном порядке.
function sortSource() {
  const items = Object.values(words).filter(word => word.element.parentElement === wordsSource);
  let y = 8;
  const positions = items.map(word => {
    const top = y;
    y += word.element.offsetHeight + 8;
    return top;
  });
  wordsSource.style.height = `${Math.max(320, y + 8)}px`;
  items.forEach((word, index) => place(word.element, 12, positions[index]));
}

function transfer(item, field, x = 12, y = 12) {
  const word = words[item.dataset.key];
  const previous = item.parentElement;
  field.append(item);
  if (previous !== field) {
    if (field === wordsTarget) {
      word.color = randomColor();
      item.style.background = word.color;
      item.style.borderColor = 'transparent';
    } else {
      item.style.background = initialColor;
      item.style.borderColor = word.color;
    }
    sortSource();
  }
  if (field === wordsTarget || previous === field) place(item, x, y);
}

function showWord(item) {
  if (item.parentElement !== wordsTarget) return;
  const word = words[item.dataset.key];
  const span = document.createElement('span');
  span.textContent = word.value;
  span.style.color = word.textColor;
  wordsOutput.append(span);
}

wordsForm.addEventListener('submit', event => {
  event.preventDefault();
  let parsed;
  try { parsed = parseWords(wordsInput.value); }
  catch (error) { wordsMessage.textContent = error.message; return; }
  if (!Object.keys(parsed).length) { wordsMessage.textContent = 'Введите хотя бы одно слово или число.'; return; }
  wordsSource.replaceChildren();
  wordsTarget.replaceChildren();
  wordsOutput.replaceChildren();
  words = {};
  const previousColor = initialColor;
  do { initialColor = randomColor(); } while (initialColor === previousColor);
  for (const [key, value] of Object.entries(parsed)) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'word-item';
    item.dataset.key = key;
    item.textContent = `${key} ${value}`;
    item.title = `${key} ${value}`;
    item.style.background = initialColor;
    // Цвет результата хранится отдельно от изменяемого фона элемента.
    const textColor = `hsl(${Math.floor(Math.random() * 360)} 75% 35%)`;
    words[key] = { value, element: item, color: initialColor, textColor };
    wordsSource.append(item);
    item.addEventListener('pointerdown', startDrag);

  }
  sortSource();
  wordsMessage.textContent = `Элементов: ${Object.keys(words).length}.`;
});

// Pointer Events работают с мышью и касанием; перемещаем сам элемент.
function startDrag(event) {
  if (event.button !== 0 || drag) return;
  event.preventDefault();
  const item = event.currentTarget;
  const rect = item.getBoundingClientRect();
  drag = { item, field: item.parentElement, x: item.offsetLeft, y: item.offsetTop,
    startX: event.clientX, startY: event.clientY, dx: event.clientX - rect.left, dy: event.clientY - rect.top, moved: false };
  item.style.width = `${rect.width}px`;
  item.setPointerCapture(event.pointerId);
}

document.addEventListener('pointermove', event => {
  if (!drag) return;
  if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) return;
  drag.moved = true;
  drag.item.classList.add('is-dragging');
  drag.item.style.left = `${event.clientX - drag.dx}px`;
  drag.item.style.top = `${event.clientY - drag.dy}px`;
});

function endDrag(event) {
  if (!drag) return;
  const { item, field, x, y, moved } = drag;
  item.classList.remove('is-dragging');
  item.style.width = '';
  place(item, x, y);
  if (event.type !== 'pointercancel') {
    if (!moved) showWord(item);
    else {
      const target = [wordsSource, wordsTarget].find(zone => {
        const rect = zone.getBoundingClientRect();
        return event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      });
      if (target) {
        const rect = target.getBoundingClientRect();
        transfer(item, target, event.clientX - rect.left - target.clientLeft - drag.dx,
          event.clientY - rect.top - target.clientTop - drag.dy);
      }
    }
  }
  drag = null;
}
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);
window.addEventListener('resize', () => {
  sortSource();
  for (const word of Object.values(words)) place(word.element, word.element.offsetLeft, word.element.offsetTop);
});
