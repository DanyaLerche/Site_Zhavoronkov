const SPORTS_STORAGE_KEY = 'zhavoronkov_coursework_sports_v1';
const sportsCanvas = document.querySelector('#sports-canvas');
const sportsContext = sportsCanvas.getContext('2d');
const sportsLogin = document.querySelector('#sports-login');
const sportsApp = document.querySelector('#sports-app');
const sportsProfile = document.querySelector('#sports-profile');
const sportsLevel = document.querySelector('#sports-level');
const teacherMode = document.querySelector('#teacher-mode');
const sportsStart = document.querySelector('#sports-start');
const sportsPause = document.querySelector('#sports-pause');
let sportsPower = 0;
const sportsOverlay = document.querySelector('#sports-overlay');
const sportsOverlayTitle = document.querySelector('#sports-overlay-title');
const sportsDialog = document.querySelector('#sports-profile-dialog');
const sportsMessage = document.querySelector('#sports-message');
const goalSticker = document.querySelector('#goal-sticker');

function hideGoalSticker() {
  goalSticker.hidden = true;
  goalSticker.classList.remove('is-celebrating');
}

function showGoalSticker(text = 'ГОООЛ!') {
  hideGoalSticker();
  goalSticker.textContent = text;
  goalSticker.hidden = false;
  void goalSticker.offsetWidth;
  goalSticker.classList.add('is-celebrating');
}

goalSticker.addEventListener('animationend', hideGoalSticker);
const keeperInput = document.querySelector('#keeper-input');
let keeperComposing = false;
let keeperClick = null;
let sportsData = { version: 1, active: '', profiles: [] };
let sportsUser = null;
let sportsId = 'penalty';
let sportsRunning = false;
let sportsPaused = false;
let sportsScore = 0;
let sportsRoundLevel = 0;
let sportsTime = 60;
let teacherRound = false;
let sportsCharge = null;
let sportsChargeKey = '';
let sportsLastFrame = 0;
const sportsLevels = ['Лёгкая', 'Средняя', 'Сложная'];
const sportsKeys = {};
const passControls = [
  'Space',
  'Enter',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowLeft',
  'ArrowDown',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight'
];

function clearSportsKeys() {
  for (const key of Object.keys(sportsKeys)) {
    delete sportsKeys[key];
  }
  sportsChargeKey = '';
  keeperClick = null;
}

function updatePassSelection() {
  if (sportsId !== 'passes') return;
  const game = SportsGames.passes;
  game.selectedKind =
    game.ball?.kind ||
    (sportsCharge !== null
      ? game.range.kind
      : sportsKeys[game.from === 0 ? 'ShiftLeft' : 'ShiftRight']
        ? 'loft'
        : game.passKind);
}

function showKeeperInput() {
  document.querySelector('#keeper-entry').hidden = sportsId !== 'keeper';
  if (sportsId !== 'keeper') return;
  const game = SportsGames.keeper;
  keeperInput.readOnly = !sportsRunning || sportsPaused || game.phase !== 'typing';
  if (!keeperComposing && keeperInput.value !== game.typed) {
    keeperInput.value = game.typed;
  }
  keeperInput.setAttribute('aria-invalid', String(game.error > 0));
}

function readKeeperInput(event) {
  if (event.isComposing) return;
  keeperComposing = false;
  if (sportsId === 'keeper' && sportsRunning && !sportsPaused) {
    SportsGames.keeper.type(keeperInput.value);
  }
  showKeeperInput();
}

keeperInput.addEventListener('input', readKeeperInput);
keeperInput.addEventListener('compositionstart', () => {
  keeperComposing = true;
});
keeperInput.addEventListener('compositionend', readKeeperInput);
keeperInput.addEventListener('paste', (event) => event.preventDefault());

function createPenaltyAbilities() {
  const list = document.querySelector('#penalty-combos');
  list.replaceChildren();
  for (const ability of SportsGames.penalty.abilities) {
    const row = document.createElement('div');
    row.dataset.ability = ability.id;
    const label = document.createElement('span');
    label.textContent = ability.name + ': ';
    row.append(label);
    for (const letter of [...ability.keys[SportsGames.penalty.level], 'колёсико']) {
      const key = document.createElement('kbd');
      key.textContent = letter;
      row.append(key);
    }
    row.append(document.createElement('span'));
    list.append(row);
  }
}

function showPenaltyAbilities() {
  document.querySelector('#penalty-abilities').hidden = sportsId !== 'penalty';
  if (sportsId !== 'penalty') return;
  const game = SportsGames.penalty;
  const effect = game.shot?.effect || game.effect;
  for (const row of document.querySelectorAll('#penalty-combos > div')) {
    const id = row.dataset.ability;
    const ability = game.abilities.find((ability) => ability.id === id);
    const keys = ability.keys[game.level];
    row.querySelectorAll('kbd').forEach((key, index) => {
      const entered =
        effect === id ||
        (index < 3 && (game.prepared === id || (keys.startsWith(game.combo) && index < game.combo.length)));
      key.classList.toggle('is-entered', entered);
    });
    row.lastElementChild.textContent = ' × ' + game.uses[id];
  }
  const active = game.abilities.find((ability) => ability.id === (effect || game.prepared));
  const status = game.shot ? 'действует' : game.effect ? 'готово к удару' : 'нажмите колёсико над полем';
  document.querySelector('#penalty-effect').textContent = active ? active.name + ': ' + status : '';
}

document.addEventListener('keydown', (event) => {
  if (!sportsRunning || sportsPaused || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.closest('input, textarea, select, button, [contenteditable]') || sportsDialog.open) {
    return;
  }
  if (sportsId === 'passes' && passControls.includes(event.code)) {
    event.preventDefault();
    if (event.repeat) return;
    sportsKeys[event.code] = true;
    if (event.code === (SportsGames.passes.from === 0 ? 'Space' : 'Enter')) {
      beginSportsCharge();
      if (sportsCharge !== null) {
        sportsChargeKey = event.code;
      }
    }
  } else if (sportsId === 'penalty' && !event.repeat && /^Key[A-Z]$/.test(event.code)) {
    event.preventDefault();
    SportsGames.penalty.key(event.code);
    showPenaltyAbilities();
  }
});
document.addEventListener('keyup', (event) => {
  const held = sportsKeys[event.code];
  delete sportsKeys[event.code];
  if (held && sportsId === 'passes' && event.code === sportsChargeKey) {
    event.preventDefault();
    releaseSportsCharge();
    sportsChargeKey = '';
  }
});

function loadSportsData() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SPORTS_STORAGE_KEY));
    if (!saved) return;
    if (saved.version !== 1 || !Array.isArray(saved.profiles)) throw new Error('format');
    for (const profile of saved.profiles) {
      if (
        !profile ||
        typeof profile.name !== 'string' ||
        profile.name.length > 24 ||
        !profile.records ||
        typeof profile.records !== 'object'
      )
        continue;
      const records = {};
      for (const id of Object.keys(SportsGames)) {
        for (let level = 0; level < 3; level++) {
          const key = id + '_' + level;
          const value = profile.records[key];
          if (Number.isSafeInteger(value) && value >= 0) records[key] = value;
        }
      }
      sportsData.profiles.push({ name: profile.name, records });
    }
    sportsData.active = typeof saved.active === 'string' ? saved.active : '';
  } catch {
    document.querySelector('#sports-storage').textContent =
      'Сохранённые данные недоступны. Можно играть с новым профилем.';
  }
}

function saveSportsData() {
  try {
    sessionStorage.setItem(SPORTS_STORAGE_KEY, JSON.stringify(sportsData));
  } catch {
    document.querySelector('#sports-storage').textContent =
      'Браузер запретил сохранение. Результаты доступны до закрытия страницы.';
  }
}

function showSportsRecords() {
  const list = document.querySelector('#sports-records');
  list.replaceChildren();
  if (!sportsUser) return;
  for (const [id, game] of Object.entries(SportsGames)) {
    const li = document.createElement('li');
    li.textContent =
      `${game.name}: ` +
      sportsLevels
        .map((name, level) => `${name.toLowerCase()} — ${sportsUser.records[`${id}_${level}`] ?? 0}`)
        .join(', ');
    list.append(li);
  }
}

function showRanking() {
  const level = Number(sportsLevel.value);
  const key = `${sportsId}_${level}`;
  document.querySelector('#ranking-game').textContent =
    `${SportsGames[sportsId].name} · ${sportsLevels[level]} сложность`;

  const players = sportsData.profiles
    .filter(player => player.records[key] !== undefined)
    .sort((a, b) => b.records[key] - a.records[key]);
  const list = document.querySelector('#sports-ranking');
  list.replaceChildren();
  if (!players.length) {
    document.querySelector('#ranking-game').textContent += ' — пока нет результатов';
  }
  players.forEach((player, index) => {
    const row = document.createElement('li');
    const score = player.records[key];
    if (index && players[index - 1].records[key] === score) {
      row.value = list.lastElementChild.value;
    } else {
      row.value = index + 1;
    }
    row.textContent = `${player.name} — ${score}`;
    if (player === sportsUser) row.style.fontWeight = 'bold';
    list.append(row);
  });
}

function showSportsProfile() {
  sportsUser = sportsData.profiles.find((p) => p.name === sportsData.active) || null;
  sportsLogin.hidden = Boolean(sportsUser);
  sportsApp.hidden = !sportsUser;
  sportsProfile.hidden = !sportsUser;
  if (sportsUser) {
    document.querySelector('#sports-greeting').textContent = `Игрок: ${sportsUser.name}`;
    document.querySelector('#sports-profile-name').textContent = sportsUser.name;
  }
  showSportsRecords();
}

sportsLogin.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = document.querySelector('#sports-name').value.trim();
  if (!name) {
    document.querySelector('#sports-name').setCustomValidity('Введите имя, а не только пробелы.');
    return;
  }
  let profile = sportsData.profiles.find((p) => p.name === name);
  if (!profile) {
    profile = { name, records: {} };
    sportsData.profiles.push(profile);
  }
  sportsData.active = name;
  saveSportsData();
  showSportsProfile();
});
document
  .querySelector('#sports-name')
  .addEventListener('input', (event) => event.target.setCustomValidity(''));
document.querySelector('#sports-logout').addEventListener('click', () => {
  if (sportsRunning) {
    finishSportsRound();
  }
  sportsData.active = '';
  saveSportsData();
  showSportsProfile();
  sportsDialog.close();
});
const sportsApi = {
  keys: sportsKeys,

  resetPower() {
    sportsPower = 0;
    sportsCharge = null;
  },

  point(points) {
    sportsScore += points;
    document.querySelector('#sports-score').textContent = sportsScore;
    if (sportsId === 'penalty' && points > 0) {
      showGoalSticker();
    }
    if (sportsId === 'passes' && points > 0) {
      showGoalSticker('УСПЕХ');
    }
  },

  message(text) {
    sportsMessage.textContent = text;
  }
};

function resetSportsRound() {
  hideGoalSticker();
  clearSportsKeys();
  sportsRoundLevel = Number(sportsLevel.value);
  SportsGames[sportsId].reset(sportsRoundLevel);
  sportsApi.resetPower();
  sportsScore = 0;
  sportsApi.point(0);
  teacherRound = teacherMode.checked;
  sportsTime = teacherRound ? 200 : [60, 45, 30][sportsRoundLevel];
  document.querySelector('#sports-time').textContent = sportsTime;
  sportsMessage.textContent = '';
}

function selectSportsGame(id) {
  if (sportsRunning) finishSportsRound();
  sportsId = id;
  resetSportsRound();
  document.querySelector('#sports-rules').textContent = SportsGames[id].rules;
  document.querySelector('#sports-overlay-rules').textContent = SportsGames[id].rules;
  for (const button of document.querySelectorAll('#sports-games button')) {
    button.setAttribute('aria-pressed', String(button.dataset.game === id));
  }
  if (id === 'penalty') createPenaltyAbilities();
  sportsOverlay.hidden = false;
  sportsOverlayTitle.textContent = SportsGames[id].name;
  sportsStart.textContent = 'Начать раунд';
  showPenaltyAbilities();
  showKeeperInput();
  updatePassSelection();
}

for (const [id, game] of Object.entries(SportsGames)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = game.name;
  button.dataset.game = id;
  button.addEventListener('click', () => selectSportsGame(id));
  document.querySelector('#sports-games').append(button);
}
sportsLevel.addEventListener('change', () => selectSportsGame(sportsId));
teacherMode.addEventListener('change', () => selectSportsGame(sportsId));

function startSportsRound() {
  if (!sportsUser) return;
  if (sportsRunning) finishSportsRound();
  resetSportsRound();
  sportsRunning = true;
  sportsPaused = false;
  sportsPause.disabled = false;
  sportsPause.textContent = 'Пауза';
  sportsOverlay.hidden = true;
  showKeeperInput();
  (sportsId === 'keeper' ? keeperInput : sportsCanvas).focus({ preventScroll: true });
  showPenaltyAbilities();
}

function finishSportsRound() {
  hideGoalSticker();
  clearSportsKeys();
  sportsRunning = false;
  sportsCharge = null;
  sportsPause.disabled = true;
  sportsPause.textContent = 'Пауза';
  if (sportsUser && !teacherRound) {
    const key = `${sportsId}_${sportsRoundLevel}`;
    sportsUser.records[key] = Math.max(sportsUser.records[key] || 0, sportsScore);
    saveSportsData();
    showSportsRecords();
  }
  sportsMessage.textContent = '';
  sportsOverlay.hidden = false;
  sportsOverlayTitle.textContent = 'Раунд окончен';
  sportsStart.textContent = 'Играть ещё';
  showKeeperInput();
}

function toggleSportsPause() {
  clearSportsKeys();
  if (!sportsRunning) return;
  sportsPaused = !sportsPaused;
  sportsCharge = null;
  SportsGames.penalty.combo = '';
  sportsPause.textContent = sportsPaused ? 'Продолжить' : 'Пауза';
  showKeeperInput();
  if (!sportsPaused) {
    (sportsId === 'keeper' ? keeperInput : sportsCanvas).focus({ preventScroll: true });
  }
}

sportsStart.addEventListener('click', startSportsRound);
sportsPause.addEventListener('click', toggleSportsPause);

function pauseSportsWhenHidden() {
  if (sportsRunning && !sportsPaused) toggleSportsPause();
}

window.addEventListener('blur', pauseSportsWhenHidden);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseSportsWhenHidden();
});

function beginSportsCharge() {
  const game = SportsGames[sportsId];
  if (!sportsRunning || sportsPaused || sportsCharge !== null || sportsId === 'keeper') return;
  if (game.ball || game.shot || game.wait > 0) return;
  sportsCharge = 0;
  sportsPower = 0;
  if (sportsId === 'passes') {
    game.preparePower(sportsKeys[game.from === 0 ? 'ShiftLeft' : 'ShiftRight'] ? 'loft' : game.passKind);
  }
}

function releaseSportsCharge() {
  if (sportsCharge === null) return;
  const kind = sportsId === 'passes' ? SportsGames.passes.range.kind : 'ground';
  sportsCharge = null;
  if (sportsRunning && !sportsPaused) {
    const message = SportsGames[sportsId].action(sportsPower, kind);
    if (typeof message === 'string') {
      sportsApi.message(message);
    }
    if (sportsId === 'passes') {
      sportsPower = 0;
    }
  }
}

function sportsPointer(event) {
  const r = sportsCanvas.getBoundingClientRect();
  const scale = Math.min(r.width / 900, r.height / 460);
  const x = (event.clientX - r.left - (r.width - 900 * scale) / 2) / scale;
  const y = (event.clientY - r.top - (r.height - 460 * scale) / 2) / scale;
  if (x >= 0 && x <= 900 && y >= 0 && y <= 460) return { x, y };
}

function aimSportsPointer(event) {
  if (!sportsRunning || sportsPaused) return;
  const point = sportsPointer(event);
  if (point) {
    SportsGames[sportsId].aim(point.x, point.y);
  }
}

function jumpKeeper(point) {
  if (!point || sportsId !== 'keeper' || !sportsRunning || sportsPaused) return;
  const game = SportsGames.keeper;
  if (game.typed !== game.word) {
    sportsApi.message('Без полностью набранного слова прыжок недоступен.');
    return;
  }
  if (game.dive || game.pendingDive) return;
  if (game.jump(point.x, point.y)) {
    sportsApi.message(game.pendingDive ? 'Прыжок подготовлен к удару.' : 'Прыжок!');
  } else if (game.phase === 'typing') {
    sportsApi.message('Дождитесь появления цели в воротах, затем сделайте двойной клик.');
  } else if (game.phase === 'approach') {
    sportsApi.message('Соперник разбегается. Наведитесь на цель и дождитесь удара.');
  }
}

sportsCanvas.addEventListener('pointermove', aimSportsPointer);
sportsCanvas.addEventListener('dblclick', (event) => {
  if (sportsId !== 'keeper' || !sportsRunning || sportsPaused || event.button !== 0) return;
  event.preventDefault();
  jumpKeeper(sportsPointer(event));
});
sportsCanvas.addEventListener('auxclick', (event) => {
  if (event.button === 1 && sportsId === 'penalty') {
    event.preventDefault();
  }
});
sportsCanvas.addEventListener(
  'wheel',
  (event) => {
    if (sportsId !== 'passes' || !sportsRunning || sportsPaused || event.ctrlKey || event.metaKey) {
      return;
    }
    event.preventDefault();
    const game = SportsGames.passes;
    if (sportsCharge === null && !game.ball && game.wait === 0 && event.deltaY !== 0) {
      game.passKind = event.deltaY < 0 ? 'loft' : 'ground';
      updatePassSelection();
    }
  },
  { passive: false }
);
sportsCanvas.addEventListener('pointerdown', (event) => {
  if (event.button === 1 && sportsId === 'penalty') {
    event.preventDefault();
    if (sportsRunning && !sportsPaused) {
      SportsGames.penalty.activate();
      showPenaltyAbilities();
    }
    return;
  }
  if (event.button !== 0) return;
  if (sportsId === 'keeper') {
    event.preventDefault();
    if (SportsGames.keeper.phase === 'typing') {
      keeperInput.focus({ preventScroll: true });
    }
    return;
  }
  event.preventDefault();
  sportsCanvas.focus({ preventScroll: true });
  if (sportsId === 'passes') return;
  aimSportsPointer(event);
  sportsCanvas.setPointerCapture(event.pointerId);
  beginSportsCharge();
});
sportsCanvas.addEventListener('pointerup', (event) => {
  if (event.button === 0 && sportsId === 'keeper' && sportsRunning && !sportsPaused) {
    const point = sportsPointer(event);
    const now = performance.now();
    const word = SportsGames.keeper.word;
    if (
      point &&
      keeperClick &&
      keeperClick.word === word &&
      now - keeperClick.time <= 650 &&
      Math.hypot(event.clientX - keeperClick.x, event.clientY - keeperClick.y) <= 40
    ) {
      keeperClick = null;
      jumpKeeper(point);
    } else {
      keeperClick = point ? { x: event.clientX, y: event.clientY, time: now, word } : null;
    }
    return;
  }
  if (event.button === 0 && sportsId !== 'passes') {
    releaseSportsCharge();
  }
});
sportsCanvas.addEventListener('pointercancel', () => {
  sportsCharge = null;
  sportsPower = 0;
});
sportsCanvas.addEventListener('blur', () => {
  clearSportsKeys();
  sportsCharge = null;
});

function sportsFrame(timestamp) {
  const elapsed = sportsLastFrame ? (timestamp - sportsLastFrame) / 1000 : 0;
  const dt = Math.min(elapsed, 0.04);
  sportsLastFrame = timestamp;
  if (sportsRunning && !sportsPaused) {
    sportsTime = Math.max(0, sportsTime - elapsed);
    document.querySelector('#sports-time').textContent = Math.ceil(sportsTime);
    if (sportsTime === 0) {
      finishSportsRound();
    } else {
      if (sportsCharge !== null) {
        sportsCharge += dt;
        const speed = [65, 100, 145][sportsRoundLevel];
        const phase = (sportsCharge * speed) % 200;
        sportsPower = Math.round(100 - Math.abs(100 - phase));
      }
      SportsGames[sportsId].update(dt, sportsApi);
    }
  }
  updatePassSelection();
  SportsGames[sportsId].draw(sportsContext);
  showPenaltyAbilities();
  showKeeperInput();
  if (sportsId === 'penalty') {
    SportsDraw.power(sportsContext, sportsPower, sportsCharge !== null);
  }
  if (sportsId === 'passes') {
    const game = SportsGames.passes;
    if (sportsCharge !== null) {
      SportsDraw.power(sportsContext, sportsPower, true, '', game.powerRange(game.selectedKind));
    } else {
      SportsDraw.text(
        sportsContext,
        `ИГРОК ${game.from + 1}: ЗАЖМИТЕ ${game.from === 0 ? 'ПРОБЕЛ' : 'ENTER'}`,
        450,
        420,
        14
      );
    }
  }
  if (sportsRunning && sportsPaused) {
    sportsContext.fillStyle = '#142a2480';
    sportsContext.fillRect(0, 0, 900, 460);
    SportsDraw.text(sportsContext, 'ПАУЗА', 450, 220, 32);
  }
  requestAnimationFrame(sportsFrame);
}

loadSportsData();
showSportsProfile();
selectSportsGame('penalty');

function resizeSportsCanvas() {
  const r = sportsCanvas.getBoundingClientRect();
  const scale = Math.max(1, Math.min(r.width / 900, r.height / 460) * (window.devicePixelRatio || 1));
  sportsCanvas.width = Math.round(900 * scale);
  sportsCanvas.height = Math.round(460 * scale);
  sportsContext.setTransform(sportsCanvas.width / 900, 0, 0, sportsCanvas.height / 460, 0, 0);
}

new ResizeObserver(resizeSportsCanvas).observe(sportsCanvas);
window.addEventListener('resize', resizeSportsCanvas);
sportsStart.disabled = true;
SportsDraw.load()
  .then(() => {
    resizeSportsCanvas();
    sportsStart.disabled = false;
    requestAnimationFrame(sportsFrame);
  })
  .catch(() => {
    sportsMessage.textContent = 'Не удалось загрузить графику. Обновите страницу.';
  });
document.querySelector('#sports-open-profile').addEventListener('click', () => {
  if (sportsRunning && !sportsPaused) {
    toggleSportsPause();
  }
  showSportsRecords();
  showRanking();
  sportsDialog.showModal();
});
document.querySelector('#sports-clear-ranking').addEventListener('click', () => {
  const message = 'Удалить рекорды всех игроков этой вкладки во всех играх на всех сложностях? Имена сохранятся.';
  if (!window.confirm(message)) return;
  for (const player of sportsData.profiles) {
    player.records = {};
  }
  saveSportsData();
  showSportsRecords();
  showRanking();
});
document.querySelector('#sports-close-profile').addEventListener('click', () => sportsDialog.close());
