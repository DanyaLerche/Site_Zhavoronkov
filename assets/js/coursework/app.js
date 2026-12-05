// Локальный профиль — не серверная авторизация. Ключ отделён от других работ.
const SPORTS_STORAGE_KEY = 'zhavoronkov_coursework_sports_v1';
const sportsCanvas = document.querySelector('#sports-canvas');
const sportsContext = sportsCanvas.getContext('2d');
const sportsLogin = document.querySelector('#sports-login');
const sportsApp = document.querySelector('#sports-app');
const sportsProfile = document.querySelector('#sports-profile');
const sportsLevel = document.querySelector('#sports-level');
const sportsStart = document.querySelector('#sports-start');
const sportsPause = document.querySelector('#sports-pause');
let sportsPower = 0;
const sportsOverlay = document.querySelector('#sports-overlay');
const sportsOverlayTitle = document.querySelector('#sports-overlay-title');
const sportsDialog = document.querySelector('#sports-profile-dialog');
const sportsMessage = document.querySelector('#sports-message');
let sportsData = { version: 1, active: '', profiles: [] };
let sportsUser = null;
let sportsId = 'penalty';
let sportsRunning = false;
let sportsPaused = false;
let sportsScore = 0;
let sportsRoundLevel = 0;
let sportsTime = 60;
let sportsCharge = null;
let sportsLastFrame = 0;
let sportsPixelRatio = window.devicePixelRatio;
const sportsLevels = ['Лёгкая', 'Средняя', 'Сложная'];

// Из хранилища принимаем только ожидаемую структуру, чужие ключи не трогаем.
function loadSportsData() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SPORTS_STORAGE_KEY));
    if (!saved) return;
    if (saved.version !== 1 || !Array.isArray(saved.profiles)) throw new Error('format');
    sportsData.profiles = saved.profiles.filter(p => p && typeof p.name === 'string' && p.name.length <= 24 && p.records && typeof p.records === 'object').map(p => {
      const records = {};
      for (const id of Object.keys(SportsGames)) {
        for (let level = 0; level < 3; level++) {
          const key = `${id}_${level}`, value = p.records[key];
          if (Number.isSafeInteger(value) && value >= 0) records[key] = value;
        }
      }
      return { name: p.name, records };
    });
    sportsData.active = typeof saved.active === 'string' ? saved.active : '';
  } catch {
    document.querySelector('#sports-storage').textContent = 'Сохранённые данные недоступны или имеют другой формат. Можно играть с новым профилем.';
  }
}

function saveSportsData() {
  try { sessionStorage.setItem(SPORTS_STORAGE_KEY, JSON.stringify(sportsData)); }
  catch { document.querySelector('#sports-storage').textContent = 'Браузер запретил сохранение. Результаты доступны до закрытия страницы.'; }
}

function showSportsRecords() {
  const list = document.querySelector('#sports-records');
  list.replaceChildren();
  if (!sportsUser) return;
  for (const [id, game] of Object.entries(SportsGames)) {
    const li = document.createElement('li');
    li.textContent = `${game.name}: ` + sportsLevels.map((name, level) => `${name.toLowerCase()} — ${sportsUser.records[`${id}_${level}`] ?? 0}`).join(', ');
    list.append(li);
  }
}

function showSportsProfile() {
  sportsUser = sportsData.profiles.find(p => p.name === sportsData.active) || null;
  sportsLogin.hidden = Boolean(sportsUser);
  sportsApp.hidden = !sportsUser;
  sportsProfile.hidden = !sportsUser;
  if (sportsUser) {
    document.querySelector('#sports-greeting').textContent = `Игрок: ${sportsUser.name}`;
    document.querySelector('#sports-profile-name').textContent = sportsUser.name;
  }
  showSportsRecords();
}

sportsLogin.addEventListener('submit', event => {
  event.preventDefault();
  const name = document.querySelector('#sports-name').value.trim();
  if (!name) { document.querySelector('#sports-name').setCustomValidity('Введите имя, а не только пробелы.'); return; }
  let profile = sportsData.profiles.find(p => p.name === name);
  if (!profile) { profile = { name, records: {} }; sportsData.profiles.push(profile); }
  sportsData.active = name;
  saveSportsData(); showSportsProfile();
});
document.querySelector('#sports-name').addEventListener('input', event => event.target.setCustomValidity(''));
document.querySelector('#sports-logout').addEventListener('click', () => {
  if (sportsRunning) finishSportsRound();
  sportsData.active = ''; saveSportsData(); showSportsProfile(); sportsDialog.close();
});

const sportsApi = {
  power: () => sportsPower,
  resetPower() { sportsPower = 0; sportsCharge = null; },
  point(points) { sportsScore += points; document.querySelector('#sports-score').textContent = sportsScore; },
  message(text) { sportsMessage.textContent = text; },
  extra(text) { document.querySelector('#sports-extra').textContent = text; }
};

function selectSportsGame(id) {
  if (sportsRunning) finishSportsRound();
  sportsId = id;
  SportsGames[id].reset(Number(sportsLevel.value));
  document.querySelector('#sports-rules').textContent = SportsGames[id].rules;
  for (const button of document.querySelectorAll('#sports-games button')) button.setAttribute('aria-pressed', String(button.dataset.game === id));
  sportsPower = 0;
  sportsScore = 0; sportsApi.point(0); sportsApi.extra('');
  sportsTime = [60, 45, 30][Number(sportsLevel.value)];
  document.querySelector('#sports-time').textContent = sportsTime;
  sportsMessage.textContent = '';
  sportsOverlay.hidden = false;
  sportsOverlayTitle.textContent = SportsGames[id].name;
  sportsStart.textContent = 'Начать раунд';
}

for (const [id, game] of Object.entries(SportsGames)) {
  const button = document.createElement('button');
  button.type = 'button'; button.textContent = game.name; button.dataset.game = id;
  button.addEventListener('click', () => selectSportsGame(id));
  document.querySelector('#sports-games').append(button);
}
sportsLevel.addEventListener('change', () => selectSportsGame(sportsId));

function startSportsRound() {
  if (!sportsUser) return;
  if (sportsRunning) finishSportsRound();
  SportsGames[sportsId].reset(Number(sportsLevel.value));
  sportsScore = 0; sportsApi.point(0); sportsApi.extra('');
  sportsRoundLevel = Number(sportsLevel.value);
  sportsTime = [60, 45, 30][sportsRoundLevel];
  sportsRunning = true; sportsPaused = false; sportsCharge = null;
  sportsPause.disabled = false; sportsPause.textContent = 'Пауза'; sportsPower = 0;
  sportsOverlay.hidden = true; sportsMessage.textContent = '';
  sportsCanvas.focus({ preventScroll: true });
}

function finishSportsRound() {
  sportsRunning = false; sportsCharge = null; sportsPause.disabled = true;
  sportsStart.textContent = 'Начать раунд'; sportsPause.textContent = 'Пауза';
  if (sportsUser) {
    const key = `${sportsId}_${sportsRoundLevel}`;
    sportsUser.records[key] = Math.max(sportsUser.records[key] || 0, sportsScore);
    saveSportsData(); showSportsRecords();
  }
  sportsMessage.textContent = '';
  sportsOverlay.hidden = false;
  sportsOverlayTitle.textContent = 'Раунд окончен';
  sportsStart.textContent = 'Играть ещё';
}

function toggleSportsPause() {
  if (!sportsRunning) return;
  sportsPaused = !sportsPaused; sportsCharge = null;
  sportsPause.textContent = sportsPaused ? 'Продолжить' : 'Пауза';

}
sportsStart.addEventListener('click', startSportsRound);
sportsPause.addEventListener('click', toggleSportsPause);
window.addEventListener('blur', () => { if (sportsRunning && !sportsPaused) toggleSportsPause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && sportsRunning && !sportsPaused) toggleSportsPause(); });

// Зажатие на самом поле набирает силу; отпускание выполняет действие.
function beginSportsCharge() {
  const game = SportsGames[sportsId];
  if (!sportsRunning || sportsPaused || sportsCharge !== null) return;
  if (sportsId !== 'pong' && (game.ball || game.shot || game.wait > 0)) return;
  sportsCharge = 0;
  sportsPower = 0;
}
function releaseSportsCharge() {
  if (sportsCharge === null) return;
  sportsCharge = null;
  if (sportsRunning && !sportsPaused) SportsGames[sportsId].action(sportsPower);
}
function aimSportsPointer(event) {
  if (!sportsRunning || sportsPaused) return;
  const r = sportsCanvas.getBoundingClientRect();
  // Canvas вписан в экран без растяжения; учитываем пустые края.
  const scale = Math.min(r.width / 900, r.height / 460);
  const x = (event.clientX - r.left - (r.width - 900 * scale) / 2) / scale;
  const y = (event.clientY - r.top - (r.height - 460 * scale) / 2) / scale;
  if (x >= 0 && x <= 900 && y >= 0 && y <= 460) SportsGames[sportsId].aim(x, y);
}
sportsCanvas.addEventListener('pointermove', aimSportsPointer);
sportsCanvas.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  event.preventDefault();
  sportsCanvas.focus({ preventScroll: true });
  aimSportsPointer(event);
  sportsCanvas.setPointerCapture(event.pointerId);
  beginSportsCharge();
});
sportsCanvas.addEventListener('pointerup', releaseSportsCharge);
sportsCanvas.addEventListener('pointercancel', () => { sportsCharge = null; sportsPower = 0; });
sportsCanvas.addEventListener('blur', () => {
  sportsCharge = null;
});

// Один цикл анимации для трёх игр. dt — секунды между кадрами.
function sportsFrame(timestamp) {
  if (sportsPixelRatio !== window.devicePixelRatio) {
    sportsPixelRatio = window.devicePixelRatio;
    resizeSportsCanvas();
  }
  const elapsed = sportsLastFrame ? (timestamp - sportsLastFrame) / 1000 : 0;
  const dt = Math.min(elapsed, .04);
  sportsLastFrame = timestamp;
  if (sportsRunning && !sportsPaused) {
    sportsTime = Math.max(0, sportsTime - elapsed);
    document.querySelector('#sports-time').textContent = Math.ceil(sportsTime);
    if (sportsTime === 0) finishSportsRound();
    else {
      if (sportsCharge !== null) {
        sportsCharge += dt;
        // Шкала идёт 0 → 100 → 0. На сложных уровнях цикл быстрее.
        const speed = sportsId === 'pong' ? 145 : [65, 100, 145][sportsRoundLevel];
        const phase = (sportsCharge * speed) % 200;
        sportsPower = Math.round(100 - Math.abs(100 - phase));
      }
      SportsGames[sportsId].update(dt, sportsApi);
    }
  }
  SportsGames[sportsId].draw(sportsContext);
  SportsDraw.power(sportsContext, sportsPower, sportsCharge !== null);
  if (sportsRunning && sportsPaused) {
    sportsContext.fillStyle = '#142a2480'; sportsContext.fillRect(0, 0, 900, 460);
    SportsDraw.text(sportsContext, 'ПАУЗА', 450, 220, 32);
  }
  requestAnimationFrame(sportsFrame);
}
loadSportsData(); showSportsProfile(); selectSportsGame('penalty');
// Backing buffer совпадает с реальным размером экрана, включая Retina и zoom.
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
SportsDraw.load().then(() => {
  resizeSportsCanvas();
  sportsStart.disabled = false;
  requestAnimationFrame(sportsFrame);
}).catch(() => {
  sportsMessage.textContent = 'Не удалось загрузить графику. Обновите страницу.';
});

// Рекорды находятся в профиле. Открытие окна ставит игру на паузу.
document.querySelector('#sports-open-profile').addEventListener('click', () => {
  if (sportsRunning && !sportsPaused) toggleSportsPause();
  showSportsRecords();
  sportsDialog.showModal();
});
document.querySelector('#sports-close-profile').addEventListener('click', () => sportsDialog.close());
