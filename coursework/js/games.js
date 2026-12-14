const SportsGames = {
  penalty: {
    name: 'Пенальти',
    rules:
      'Отправь мяч в сетку! Наведи прицел, зажми левую кнопку мыши и отпусти для удара. Не переборщи с силой — пробьёшь выше ворот! Для способности введи комбинацию снизу и нажми колёсико над полем. На всё — 2,5 секунды.',
    comboLimit: 2.5,
    abilities: [
      { id: 'wide', name: 'Большие ворота', keys: ['ASD', 'AGL', 'QMP'] },
      { id: 'freeze', name: 'Заморозка', keys: ['ZXC', 'ZBM', 'ZPC'] },
      { id: 'fire', name: 'Огненный мяч', keys: ['QWE', 'QTO', 'AOX'] }
    ],

    reset(level) {
      this.level = level;
      this.aimPoint = { x: 450, y: 170 };
      this.keeperPhase = Math.random() * 2 * Math.PI;
      this.keeper = 450 + Math.sin(this.keeperPhase) * 80;
      this.keeperY = 166;
      this.dive = null;
      this.shot = null;
      this.wait = 0;
      this.clock = 0;
      this.uses = { wide: 2, freeze: 2, fire: 2 };
      this.effect = '';
      this.prepared = '';
      this.combo = '';
      this.comboStart = 0;
    },

    key(code) {
      if (this.shot || this.wait > 0 || this.effect || !/^Key[A-Z]$/.test(code)) return;
      if (this.clock - this.comboStart > this.comboLimit) {
        this.combo = '';
        this.prepared = '';
      }
      if (this.prepared) return;
      const letter = code.slice(3);
      if (!this.combo) {
        this.comboStart = this.clock;
      }
      this.combo += letter;
      const available = this.abilities.filter((a) => this.uses[a.id] > 0);
      if (!available.some((a) => a.keys[this.level].startsWith(this.combo))) {
        this.combo = letter;
        this.comboStart = this.clock;
        if (!available.some((a) => a.keys[this.level].startsWith(letter))) {
          this.combo = '';
        }
      }
      const ability = available.find((a) => a.keys[this.level] === this.combo);
      if (ability) {
        this.prepared = ability.id;
        this.combo = '';
      }
    },

    activate() {
      if (this.clock - this.comboStart > this.comboLimit) {
        this.combo = '';
        this.prepared = '';
        return;
      }
      if (!this.prepared || this.shot || this.wait > 0 || this.effect || this.uses[this.prepared] <= 0) {
        return;
      }
      this.effect = this.prepared;
      this.prepared = '';
    },

    aim(x, y) {
      this.aimPoint = { x: Math.max(100, Math.min(800, x)), y: Math.max(55, Math.min(275, y)) };
    },

    action(power) {
      if (this.shot || this.wait) return;
      this.shot = { t: 0, power, x: this.aimPoint.x, y: this.aimPoint.y, effect: this.effect };
      if (this.effect) {
        this.uses[this.effect]--;
      }
      this.effect = '';
      this.combo = '';
    },

    update(dt, api) {
      this.clock += dt;
      if (this.clock - this.comboStart > this.comboLimit) {
        this.combo = '';
        this.prepared = '';
      }
      this.wait = Math.max(0, this.wait - dt);
      this.aim(this.aimPoint.x, this.aimPoint.y);
      if (!this.shot) {
        if (this.wait === 0) {
          this.dive = null;
          const phase = this.keeperPhase + this.clock * (1 + this.level * 0.4);
          const goalX = 450 + Math.sin(phase) * 80;
          this.keeper += (goalX - this.keeper) * Math.min(1, dt * 3);
          this.keeperY += (166 - this.keeperY) * Math.min(1, dt * 6);
        }
        return;
      }
      this.shot.t += dt * (1 + this.shot.power / 100) * (this.shot.effect === 'fire' ? 1.8 : 1);
      if (this.shot.effect !== 'freeze' && !this.dive && this.shot.t > [0.52, 0.34, 0.18][this.level]) {
        const distance = this.shot.x - this.keeper;
        const reach = [65, 100, 135][this.level];
        this.dive = {
          x: this.keeper,
          y: this.keeperY,
          t: 0,
          toX: this.keeper + Math.max(-reach, Math.min(reach, distance)),
          toY: Math.max(100, Math.min(210, this.shot.y)),
          direction: Math.abs(distance) < 15 ? 0 : Math.sign(distance)
        };
      }
      if (this.dive) {
        const d = this.dive;
        d.t = Math.min(1, d.t + dt / 0.4);
        const progress = 1 - (1 - d.t) ** 2;
        this.keeper = d.x + (d.toX - d.x) * progress;
        this.keeperY = d.y + (d.toY - d.y) * progress - Math.sin(d.t * Math.PI) * 18;
      }
      if (this.shot.t >= 1) {
        const s = this.shot;
        const halfWidth = 205 * (s.effect === 'wide' ? 1.35 : 1);
        const inside = Math.abs(s.x - 450) <= halfWidth && s.y >= 88 && s.y <= 235;
        const save = Math.hypot(s.x - this.keeper, s.y - this.keeperY) < [24, 30, 34][this.level];
        if (s.power < 30) {
          api.message('Слабо: мяч не долетел до ворот.');
        } else if (s.power > 82) {
          api.message('Слишком сильно: выше ворот!');
        } else if (!inside) {
          api.message('Мимо ворот. Попробуйте изменить направление.');
        } else if (save) {
          api.message('Вратарь отбил мяч!');
        } else {
          api.point(10);
          api.message('Гол! +10 очков');
        }
        this.shot = null;
        this.wait = 0.8;
      }
    },

    draw(ctx) {
      const effect = this.shot ? this.shot.effect : this.effect;
      SportsDraw.background(ctx, 'penalty', effect === 'wide' ? 1.35 : 1);
      ctx.save();
      if (effect === 'freeze' && this.shot) {
        ctx.filter = 'grayscale(1) sepia(1) saturate(4) hue-rotate(145deg)';
      }
      ctx.translate(this.keeper, this.keeperY);
      ctx.rotate(this.dive ? (this.dive.direction * this.dive.t * Math.PI) / 3 : 0);
      SportsDraw.person(ctx, 0, 32, '#edb777');
      ctx.restore();
      SportsDraw.person(ctx, 370, 399, '#a7c8e5', 1.15);
      if (this.shot) {
        const s = this.shot;
        const t = Math.min(1, s.t);
        const endY = s.power < 30 ? 300 : s.power > 82 ? 20 : s.y;
        const x = 450 + (s.x - 450) * t;
        const y = 395 + (endY - 395) * t - Math.sin(t * Math.PI) * 55;
        if (effect === 'fire') {
          for (let i = 5; i > 0; i--) {
            const trail = Math.max(0, t - i * 0.025);
            ctx.fillStyle = i % 2 ? '#ff741ba0' : '#ffd34da0';
            ctx.beginPath();
            ctx.arc(
              450 + (s.x - 450) * trail,
              395 + (endY - 395) * trail - Math.sin(trail * Math.PI) * 55,
              17 - i * 2,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
        }
        SportsDraw.ball(ctx, x, y, 16 - t * 7);
      } else {
        SportsDraw.ball(ctx, 450, 395, 16);
      }
      ctx.strokeStyle = '#efc77e';
      ctx.lineWidth = 2;
      const a = this.aimPoint;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 13, 0, Math.PI * 2);
      ctx.moveTo(a.x - 20, a.y);
      ctx.lineTo(a.x + 20, a.y);
      ctx.moveTo(a.x, a.y - 20);
      ctx.lineTo(a.x, a.y + 20);
      ctx.stroke();
      SportsDraw.text(ctx, 'ВЫБЕРИТЕ НАПРАВЛЕНИЕ И СИЛУ', 450, 32, 16);
    }
  },
  passes: {
    name: 'Передачи вдвоём',
    rules:
      'Покажите, как надо пасовать! Первый игрок бегает на WASD и пасует Пробелом, второй — стрелками и Enter. Пасуй из зелёной зоны, принимай в красной. Выбери тип паса, зажми кнопку и отпусти на зелёном участке шкалы! Колёсико вверх — навес, вниз — низом. На пути защитник? Перебрось его!',

    reset(level) {
      this.level = level;
      this.from = 0;
      this.streak = 0;
      this.taskNumber = 0;
      this.nextTask();
    },

    nextTask() {
      this.taskKind = Math.floor(this.taskNumber / 2) % 2 ? 'loft' : 'ground';
      this.passKind = 'ground';
      this.selectedKind = 'ground';
      this.ball = null;
      this.wait = 0;
      this.result = '';
      this.range = null;
      this.rangeOffset = 0;
      const distance = [180, 280, 390][this.level] + Math.random() * [80, 90, 90][this.level];
      const angle = (Math.random() - 0.5) * 0.7;
      const direction = this.from === 0 ? 1 : -1;
      const dx = Math.cos(angle) * distance * direction;
      const dy = Math.sin(angle) * distance;
      const y = 230 + (Math.random() - 0.5) * 70;
      this.green = { x: 450 - dx / 2, y: y - dy / 2 };
      this.red = { x: 450 + dx / 2, y: y + dy / 2 };
      this.players = [];
      this.players[this.from] = {
        x: this.green.x - direction * 45,
        y: Math.min(405, this.green.y + 75),
        step: 0
      };
      this.players[1 - this.from] = {
        x: this.red.x + direction * 55,
        y: Math.max(60, this.red.y - 75),
        step: 0
      };
      this.defender = this.taskKind === 'loft' ? this.blocker() : null;
    },

    blocker() {
      const [first, second] = this.players;
      return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2, height: 84 };
    },

    inZone(player, zone) {
      return Math.hypot(player.x - zone.x, player.y - zone.y) <= [60, 46, 34][this.level];
    },

    aim() {},

    preparePower(kind) {
      this.range = null;
      this.rangeOffset = (Math.random() - 0.5) * 12;
      this.powerRange(kind);
    },

    powerRange(kind) {
      if (!this.range || this.range.kind !== kind) {
        const p = this.players[this.from];
        const width = [24, 18, 12][this.level];
        const center = Math.min(
          85,
          30 +
            Math.hypot(this.red.x - p.x, this.red.y - p.y) * 0.07 +
            (kind === 'loft' ? 8 : 0) +
            this.rangeOffset
        );
        this.range = { min: center - width / 2, max: center + width / 2, kind };
      }
      return this.range;
    },

    action(power, kind = this.passKind) {
      if (this.ball || this.wait > 0) return;
      const p = this.players[this.from];
      if (!this.inZone(p, this.green)) return 'Пасующий должен сначала войти в зелёную зону.';
      const receiver = this.players[1 - this.from];
      const target = this.inZone(receiver, this.red) ? receiver : this.red;
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const distance = Math.hypot(dx, dy);
      const range = this.powerRange(kind);
      const accurate = power >= range.min && power <= range.max;
      const miss = accurate
        ? 0
        : (power < range.min ? -1 : 1) * (0.65 + Math.abs(power - (range.min + range.max) / 2) * 0.003);
      const angle = Math.atan2(dy, dx) + miss;
      const flightTime = Math.min(1.7, 1.5 + distance / 2000);
      const start = kind === 'loft' ? 8 : 23;
      const speed =
        kind === 'loft' ? (distance - start) / flightTime : Math.sqrt(480 * (distance - start)) + 35;
      this.ball = {
        x: p.x + Math.cos(angle) * start,
        y: p.y + Math.sin(angle) * start,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        z: 0,
        vz: kind === 'loft' ? 310 * flightTime : 0,
        kind,
        accurate
      };
      if (this.defender) {
        this.defender = this.blocker();
      }
    },

    complete(success, api, reason) {
      this.streak = success ? this.streak + 1 : 0;
      const multiplier = Math.min(3, 1 + Math.floor(this.streak / 3));
      if (success) {
        api.point(10 * multiplier);
      }
      this.result = success ? `Упражнение выполнено! +${10 * multiplier} очков.` : reason;
      api.message(this.result);
      this.ball = null;
      this.wait = 1.1;
    },

    update(dt, api) {
      if (this.wait > 0) {
        this.wait = Math.max(0, this.wait - dt);
        if (this.wait === 0) {
          this.from = 1 - this.from;
          this.taskNumber++;
          this.nextTask();
          api.resetPower();
          api.message('');
        }
        return;
      }
      const controls = [
        ['KeyA', 'KeyD', 'KeyW', 'KeyS'],
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
      ];
      this.players.forEach((p, i) => {
        const keys = controls[i];
        const dx = Number(Boolean(api.keys[keys[1]])) - Number(Boolean(api.keys[keys[0]]));
        const dy = Number(Boolean(api.keys[keys[3]])) - Number(Boolean(api.keys[keys[2]]));
        const length = Math.hypot(dx, dy);
        if (length) {
          p.x = Math.max(55, Math.min(845, p.x + (dx / length) * 185 * dt));
          p.y = Math.max(60, Math.min(405, p.y + (dy / length) * 185 * dt));
          p.step += dt * 13;
        } else {
          p.step = 0;
        }
      });
      if (!this.ball) {
        if (this.defender) {
          this.defender = this.blocker();
        }
        return;
      }
      const b = this.ball;
      const prevX = b.x;
      const prevY = b.y;
      const prevZ = b.z;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.z > 0 || b.vz > 0) {
        b.z += b.vz * dt;
        b.vz -= 620 * dt;
        if (b.z <= 0) {
          b.z = 0;
          b.vz = 0;
          b.vx *= 0.5;
          b.vy *= 0.5;
        }
      } else {
        const speed = Math.hypot(b.vx, b.vy);
        const friction = Math.max(0, speed - 240 * dt) / (speed || 1);
        b.vx *= friction;
        b.vy *= friction;
      }
      const dx = b.x - prevX;
      const dy = b.y - prevY;
      const contact = (p) => {
        const t = Math.max(
          0,
          Math.min(1, ((p.x - prevX) * dx + (p.y - prevY) * dy) / (dx * dx + dy * dy || 1))
        );
        return {
          distance: Math.hypot(p.x - prevX - dx * t, p.y - prevY - dy * t),
          z: prevZ + (b.z - prevZ) * t
        };
      };
      if (this.defender) {
        const hit = contact(this.defender);
        if (hit.distance <= 12 && hit.z <= this.defender.height + 7) {
          this.complete(false, api, 'Мяч попал в защитника. Следующее упражнение.');
          return;
        }
      }
      const receiver = this.players[1 - this.from];
      const catchPoint = contact(receiver);
      if (catchPoint.distance <= [34, 26, 19][this.level] && catchPoint.z <= 24) {
        this.complete(
          b.accurate && b.kind === this.taskKind && this.inZone(receiver, this.red),
          api,
          b.accurate
            ? 'Нужен правильный тип паса и приём в красной зоне.'
            : 'Отпустили вне зелёного участка шкалы — промах.'
        );
      } else if (
        (Math.hypot(b.vx, b.vy) < 8 && b.z === 0) ||
        b.x < 35 ||
        b.x > 865 ||
        b.y < 35 ||
        b.y > 425
      ) {
        this.complete(false, api, 'Мяч потерян. Следующее упражнение.');
      }
    },

    draw(ctx) {
      SportsDraw.background(ctx, 'passes');
      const radius = [60, 46, 34][this.level];
      for (const [zone, color, label] of [
        [this.green, '#9bff5960', 'ПАС'],
        [this.red, '#ff6f6970', 'ПРИЁМ']
      ]) {
        const point = SportsDraw.fieldPoint(zone.x, zone.y);
        ctx.fillStyle = color;
        ctx.strokeStyle = color.slice(0, 7);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(point.x, point.y, radius * point.scale, radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        SportsDraw.text(ctx, label, point.x, point.y + 4, 12);
      }
      const p = this.players[this.from];
      const objects = this.players.map((player, i) => ({ ...player, i }));
      if (this.defender) {
        objects.push({ ...this.defender, i: -1 });
      }
      objects
        .sort((a, b) => a.y - b.y)
        .forEach((player) => {
          const point = SportsDraw.fieldPoint(player.x, player.y);
          if (player.i < 0) {
            SportsDraw.defender(ctx, point.x, point.y, point.scale);
            return;
          }
          ctx.fillStyle = '#0003';
          ctx.beginPath();
          ctx.ellipse(point.x, point.y + 2, 15, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.save();
          ctx.translate(point.x, point.y - Math.abs(Math.sin(player.step)) * 2);
          ctx.rotate(Math.sin(player.step) * 0.06);
          SportsDraw.person(
            ctx,
            0,
            0,
            player.i === 0 ? '#a7c8e5' : '#edb777',
            0.45 + (player.y / 460) * 0.15
          );
          ctx.restore();
          SportsDraw.text(
            ctx,
            `${player.i + 1}${!this.ball && player.i === this.from ? ' • МЯЧ' : ''}`,
            point.x,
            point.y - 58,
            12
          );
        });
      let ball = this.ball;
      if (!ball) {
        const distance = Math.hypot(this.red.x - p.x, this.red.y - p.y) || 1;
        ball = {
          x: p.x + ((this.red.x - p.x) / distance) * 23,
          y: p.y + ((this.red.y - p.y) / distance) * 23,
          z: 0
        };
      }
      const point = SportsDraw.fieldPoint(ball.x, ball.y);
      if (ball.z > 0) {
        ctx.fillStyle = '#0004';
        ctx.beginPath();
        ctx.ellipse(point.x, point.y, 8, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      SportsDraw.ball(ctx, point.x, point.y - ball.z * 0.65, 7 * point.scale, 'football', ball.z === 0);
      const kind = this.selectedKind || this.passKind;
      SportsDraw.text(
        ctx,
        `СЕРИЯ ${this.streak} · ×${Math.min(3, 1 + Math.floor(this.streak / 3))}`,
        450,
        28,
        16
      );
      ctx.save();
      ctx.translate(840, 30);
      if (kind === 'ground') {
        ctx.rotate(Math.PI);
      }
      ctx.fillStyle = '#ffdf45';
      ctx.strokeStyle = '#172d32';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.lineTo(15, -3);
      ctx.lineTo(6, -3);
      ctx.lineTo(6, 16);
      ctx.lineTo(-6, 16);
      ctx.lineTo(-6, -3);
      ctx.lineTo(-15, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      SportsDraw.text(ctx, kind === 'loft' ? 'НАВЕС' : 'НИЗОМ', 840, 62, 12);
    }
  },
  keeper: {
    name: 'Защита ворот',
    rules:
      'Спасай ворота силой слова! За 3 секунды набери слово целиком. Пока соперник разбегается, хватай мышь и наводись на жёлтую цель. После удара дважды щёлкни по ней — вратарь прыгнет! Не дописал слово — он останется стоять по центру.',
    words: [
      ['гол', 'пас', 'аут', 'мяч', 'матч', 'тайм', 'фол'],
      ['вратарь', 'угловой', 'штрафной', 'защита', 'команда', 'стадион', 'форвард'],
      [
        'полузащитник',
        'контрпрессинг',
        'одноклубники',
        'предупреждение',
        'результативность',
        'дисквалификация',
        'послематчевый'
      ]
    ],

    reset(level) {
      this.level = level;
      this.saved = 0;
      this.goals = 0;
      this.word = '';
      this.nextWord();
    },

    nextWord() {
      const words = this.words[this.level].filter((word) => word !== this.word);
      this.word = words[Math.floor(Math.random() * words.length)];
      this.typed = '';
      this.error = 0;
      this.limit = 3;
      this.remaining = this.limit;
      this.phase = 'typing';
      this.flight = 0;
      this.approachLeft = 1;
      this.keeper = { x: 450, y: 166 };
      this.dive = null;
      this.pendingDive = null;
      this.willSave = false;
      this.target = {
        x: 450 + (Math.random() < 0.5 ? -1 : 1) * (100 + Math.random() * 80),
        y: 95 + Math.random() * 120
      };
    },

    type(value) {
      if (this.phase !== 'typing') return;
      const text = value.toLocaleLowerCase('ru').normalize('NFC');
      if (this.word.startsWith(text)) {
        this.typed = text;
      } else {
        this.error = 0.3;
      }
    },

    shoot() {
      this.phase = 'shot';
      this.flight = 0;
      if (this.pendingDive) {
        const point = this.pendingDive;
        this.pendingDive = null;
        this.jump(point.x, point.y);
      }
    },

    aim() {},

    jump(x, y) {
      if (this.typed !== this.word) return false;
      if (this.dive || this.pendingDive) return false;
      if (this.phase === 'approach' && this.approachLeft <= 0.35) {
        this.pendingDive = { x, y };
        return true;
      }
      if (this.phase !== 'shot') return false;
      const dx = Math.max(265, Math.min(635, x)) - 450;
      const dy = Math.max(95, Math.min(215, y)) - 166;
      const fraction = Math.min(1, 210 / (Math.hypot(dx, dy) || 1));
      this.dive = { x: 450 + dx * fraction, y: 166 + dy * fraction, t: 0, direction: Math.sign(dx) };
      return true;
    },

    action() {},

    update(dt, api) {
      this.error = Math.max(0, this.error - dt);
      if (this.phase === 'typing') {
        this.remaining = Math.max(0, this.remaining - dt);
        if (this.remaining === 0) {
          this.phase = 'approach';
          this.approachLeft = 1;
        }
      } else if (this.phase === 'approach') {
        this.approachLeft = Math.max(0, this.approachLeft - dt);
        if (this.approachLeft === 0) {
          this.shoot();
        }
      } else if (this.phase === 'shot') {
        this.flight = Math.min(1, this.flight + dt / 1.4);
        if (this.dive) {
          const d = this.dive;
          d.t = Math.min(1, d.t + dt / 0.35);
          const t = 1 - (1 - d.t) ** 2;
          this.keeper.x = 450 + (d.x - 450) * t;
          this.keeper.y = 166 + (d.y - 166) * t - Math.sin(d.t * Math.PI) * 12;
        }
        if (this.flight === 1) {
          this.willSave =
            Boolean(this.dive) &&
            Math.hypot(this.target.x - this.keeper.x, this.target.y - this.keeper.y) <= 24;
          this.phase = 'result';
          this.resultTime = 0.9;
          if (this.willSave) {
            this.saved++;
            api.point(10);
            api.message('Сейв! +10 очков.');
          } else {
            this.goals++;
            api.message(
              this.typed === this.word
                ? 'Гол. Сделайте двойной клик по цели вовремя.'
                : 'Слово не набрано полностью — вратарь остаётся по центру.'
            );
          }
        }
      } else {
        this.resultTime -= dt;
        if (this.resultTime <= 0) {
          this.nextWord();
          api.message('');
        }
      }
    },

    draw(ctx) {
      SportsDraw.background(ctx, 'penalty');
      if (this.phase === 'approach' || this.phase === 'shot') {
        ctx.strokeStyle = '#ffdb66';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.target.x, this.target.y, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(this.keeper.x, this.keeper.y);
      if (this.dive) {
        ctx.rotate((this.dive.direction * this.dive.t * Math.PI) / 3);
      }
      SportsDraw.person(ctx, 0, 32, '#a7c8e5');
      ctx.restore();
      const run = this.phase === 'typing' ? 0 : this.phase === 'approach' ? 1 - this.approachLeft : 1;
      ctx.save();
      ctx.translate(
        340 + run * 80,
        399 - (this.phase === 'approach' ? Math.abs(Math.sin(run * Math.PI * 8)) * 3 : 0)
      );
      if (this.phase === 'approach') {
        ctx.rotate(Math.sin(run * Math.PI * 8) * 0.04);
      }
      SportsDraw.person(ctx, 0, 0, '#edb777', 1.15);
      ctx.restore();
      const t = this.flight;
      SportsDraw.ball(
        ctx,
        450 + (this.target.x - 450) * t,
        395 + (this.target.y - 395) * t - Math.sin(t * Math.PI) * 55,
        16 - t * 7
      );
      SportsDraw.text(ctx, `СЕЙВЫ ${this.saved} : ${this.goals} ГОЛЫ`, 450, 32, 19);
      ctx.fillStyle = '#172d32ed';
      ctx.fillRect(235, 226, 430, 70);
      ctx.font = 'bold 28px Arial';
      ctx.textAlign = 'left';
      let x = 450 - ctx.measureText(this.word).width / 2;
      [...this.word].forEach((letter, i) => {
        ctx.fillStyle =
          i < this.typed.length
            ? '#b5ef98'
            : this.error > 0 && i === this.typed.length
              ? '#ff7777'
              : '#fff6df';
        ctx.fillText(letter, x, 254);
        x += ctx.measureText(letter).width;
      });
      const ready = this.typed === this.word;
      let label;
      if (this.phase === 'typing') {
        label = `Ввод: ${this.remaining.toFixed(1)} с · ${ready ? 'СЛОВО ГОТОВО' : 'ДОПИШИТЕ СЛОВО'}`;
      } else if (!ready && this.phase !== 'result') {
        label = 'СЛОВО НЕ НАБРАНО — ПРЫЖОК ЗАБЛОКИРОВАН';
      } else if (this.phase === 'approach') {
        label = `РАЗБЕГ: ${this.approachLeft.toFixed(1)} с · НАВЕДИТЕ МЫШЬ НА ЦЕЛЬ`;
      } else if (this.phase === 'shot') {
        label = 'ДВОЙНОЙ КЛИК ПО ЦЕЛИ В ВОРОТАХ';
      } else {
        label = this.willSave ? 'МЯЧ ОТБИТ!' : 'ГОЛ';
      }
      SportsDraw.text(ctx, label, 450, 276, 14);
      ctx.fillStyle = '#ffffff30';
      ctx.fillRect(260, 284, 380, 6);
      ctx.fillStyle = this.error > 0 || (this.phase !== 'typing' && !ready) ? '#ff7777' : '#b5ef98';
      const time = this.phase === 'approach' ? this.approachLeft : this.remaining / this.limit;
      ctx.fillRect(260, 284, 380 * time, 6);
    }
  }
};
