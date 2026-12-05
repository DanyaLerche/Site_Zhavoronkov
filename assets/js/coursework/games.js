// Каждая игра предоставляет одинаковые методы: reset, update, draw, aim, action.
const SportsGames = {
  penalty: {
    name: 'Пенальти',
    rules: 'Наведите прицел на ворота мышью или касанием. Зажмите на поле для набора силы и отпустите для удара. Слишком слабый удар не долетит, слишком сильный пройдёт выше.',
    reset(level) {
      this.level = level;
      this.aimPoint = { x: 450, y: 170 };
      this.keeper = 450;
      this.keeperY = 166;
      this.dive = null;
      this.shot = null;
      this.wait = 0;
      this.clock = 0;
    },
    aim(x, y) {
      this.aimPoint = { x: Math.max(100, Math.min(800, x)), y: Math.max(55, Math.min(275, y)) };
    },
    action(power) {
      if (this.shot || this.wait) return;
      this.shot = { t: 0, power, x: this.aimPoint.x, y: this.aimPoint.y };
    },
    update(dt, api) {
      this.clock += dt;
      this.wait = Math.max(0, this.wait - dt);
      this.aim(this.aimPoint.x, this.aimPoint.y);
      if (!this.shot) {
        if (this.wait === 0) {
          this.dive = null;
          const goalX = 450 + Math.sin(this.clock * (1 + this.level * .4)) * 80;
          this.keeper += (goalX - this.keeper) * Math.min(1, dt * 3);
          this.keeperY += (166 - this.keeperY) * Math.min(1, dt * 6);
        }
        return;
      }
      this.shot.t += dt * (1 + this.shot.power / 100);
      // Реакция зависит от сложности. Один прыжок на каждый удар.
      if (!this.dive && this.shot.t > [.52, .34, .18][this.level]) {
        const distance = this.shot.x - this.keeper;
        const reach = [65, 100, 135][this.level];
        this.dive = {
          x: this.keeper, y: this.keeperY, t: 0,
          toX: this.keeper + Math.max(-reach, Math.min(reach, distance)),
          toY: Math.max(100, Math.min(210, this.shot.y)),
          direction: Math.abs(distance) < 15 ? 0 : Math.sign(distance)
        };
      }
      if (this.dive) {
        const d = this.dive;
        d.t = Math.min(1, d.t + dt / .4);
        const progress = 1 - (1 - d.t) ** 2;
        this.keeper = d.x + (d.toX - d.x) * progress;
        this.keeperY = d.y + (d.toY - d.y) * progress - Math.sin(d.t * Math.PI) * 18;
      }
      if (this.shot.t >= 1) {
        const s = this.shot;
        const inside = s.x >= 245 && s.x <= 655 && s.y >= 88 && s.y <= 235;
        const save = Math.hypot(s.x - this.keeper, s.y - this.keeperY) < [24, 30, 34][this.level];
        if (s.power < 30) api.message('Слабо: мяч не долетел до ворот.');
        else if (s.power > 82) api.message('Слишком сильно: выше ворот!');
        else if (!inside) api.message('Мимо ворот. Попробуйте изменить направление.');
        else if (save) api.message('Вратарь отбил мяч!');
        else { api.point(10); api.message('Гол! +10 очков'); }
        this.shot = null;
        this.wait = .8;
      }
    },
    draw(ctx) {
      SportsDraw.background(ctx, 'penalty');
      ctx.save();
      ctx.translate(this.keeper, this.keeperY);
      ctx.rotate(this.dive ? this.dive.direction * this.dive.t * Math.PI / 3 : 0);
      SportsDraw.person(ctx, 0, 32, '#edb777');
      ctx.restore();
      SportsDraw.person(ctx, 370, 399, '#a7c8e5', 1.15);
      if (this.shot) {
        const s = this.shot, t = Math.min(1, s.t);
        const endY = s.power < 30 ? 300 : s.power > 82 ? 20 : s.y;
        SportsDraw.ball(ctx, 450 + (s.x - 450) * t, 395 + (endY - 395) * t - Math.sin(t * Math.PI) * 55, 16 - t * 7);
      } else SportsDraw.ball(ctx, 450, 395, 16);
      ctx.strokeStyle = '#efc77e'; ctx.lineWidth = 2;
      const a = this.aimPoint;
      ctx.beginPath(); ctx.arc(a.x, a.y, 13, 0, Math.PI * 2); ctx.moveTo(a.x - 20, a.y); ctx.lineTo(a.x + 20, a.y); ctx.moveTo(a.x, a.y - 20); ctx.lineTo(a.x, a.y + 20); ctx.stroke();
      SportsDraw.text(ctx, 'ВЫБЕРИТЕ НАПРАВЛЕНИЕ И СИЛУ', 450, 32, 16);
    }
  },
  passes: {
    name: 'Передачи',
    rules: 'Наведите указатель выше принимающего: линия показывает угол броска. Зажмите на поле, наберите силу и отпустите. Перебросьте мяч через сетку: низкий бросок отскочит от неё. Чем выше сложность, тем выше сетка. После броска двигайте принимающего мышью или пальцем. Ловите мяч на уровне рук. После успешной передачи игроки меняются ролями.',
    reset(level) {
      this.level = level;
      this.players = [130, 740];
      this.from = 0;
      this.angle = 45;
      this.net = { x: 450, top: [220, 190, 160][level], bottom: 385 };
      this.ball = null;
      this.wait = 0;
    },
    aim(x, y = 100) {
      if (!this.ball) {
        this.angle = Math.max(25, Math.min(65, Math.atan2(315 - y, Math.max(1, Math.abs(x - this.players[this.from]))) * 180 / Math.PI));
        return;
      }
      const receiver = 1 - this.from;
      this.players[receiver] = receiver === 1 ? Math.max(520, Math.min(840, x)) : Math.max(60, Math.min(380, x));
    },
    action(power) {
      if (this.ball || this.wait) return;
      const dir = this.from === 0 ? 1 : -1;
      const radians = this.angle * Math.PI / 180;
      const speed = 280 + power * 4.5;
      this.ball = { x: this.players[this.from] + dir * 22, y: 315, vx: Math.cos(radians) * speed * dir, vy: -Math.sin(radians) * speed };
    },
    update(dt, api) {
      this.wait = Math.max(0, this.wait - dt);
      const receiver = 1 - this.from;
      if (!this.ball) return;

      const b = this.ball;
      const prevX = b.x, prevY = b.y;
      b.vy += 420 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // Проверяем пересечение пути с сеткой: быстрый мяч не проскочит насквозь.
      const edge = this.net.x - Math.sign(b.vx) * 15;
      if (!b.hitNet && (prevX - edge) * (b.x - edge) <= 0 && b.x !== prevX) {
        const contactY = prevY + (b.y - prevY) * (edge - prevX) / (b.x - prevX);
        if (contactY + 11 >= this.net.top && contactY - 11 <= this.net.bottom) {
          b.x = edge; b.y = contactY; b.vx *= -.45; b.vy *= .65;
          b.hitNet = true;
          api.message('Попадание в сетку! Выберите более высокий угол броска.');
        }
      }
      const radius = [44, 30, 19][this.level];
      if (b.vy > 0 && Math.abs(b.x - this.players[receiver]) < radius && Math.abs(b.y - 315) < 23) {
        api.point(10); api.message('Точная передача! +10 очков. Теперь бросает другой игрок.');
        this.ball = null; this.from = receiver; this.wait = .6;
      } else if (b.y > 385 || b.x < -20 || b.x > 920) {
        api.message(b.hitNet ? 'Мяч не перелетел сетку. Попробуйте выше и сильнее.' : 'Мяч потерян. Измените силу или угол, подведите принимающего.');
        this.ball = null; this.wait = .6;
      }
    },
    draw(ctx) {
      SportsDraw.background(ctx, 'passes');
      ctx.fillStyle = '#172d29'; ctx.fillRect(0, 385, 900, 75);
      ctx.strokeStyle = '#fff6df80'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(45, 385); ctx.lineTo(855, 385); ctx.stroke();
      const net = this.net;
      ctx.fillStyle = '#d4e5d21a'; ctx.fillRect(net.x - 4, net.top, 8, net.bottom - net.top);
      ctx.strokeStyle = '#b7c9bd'; ctx.lineWidth = 2;
      for (let y = net.top; y < net.bottom; y += 12) {
        ctx.beginPath(); ctx.moveTo(net.x - 9, y); ctx.lineTo(net.x + 9, y); ctx.stroke();
      }
      for (let x = net.x - 9; x <= net.x + 9; x += 9) {
        ctx.beginPath(); ctx.moveTo(x, net.top); ctx.lineTo(x, net.bottom); ctx.stroke();
      }
      ctx.strokeStyle = '#fff6df'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(net.x - 9, net.top); ctx.lineTo(net.x + 9, net.top);
      ctx.moveTo(net.x + 5, net.top); ctx.lineTo(net.x + 5, net.bottom); ctx.stroke();
      this.players.forEach((x, i) => {
        SportsDraw.person(ctx, x, 367, i === 0 ? '#a7c8e5' : '#edb777', 1.2);
        SportsDraw.text(ctx, i === this.from ? 'БРОСАЕТ' : 'ПРИНИМАЕТ', x, 265, 16);
      });
      if (!this.ball) {
        const dir = this.from === 0 ? 1 : -1;
        const rad = this.angle * Math.PI / 180;
        ctx.strokeStyle = '#fff3b780'; ctx.lineWidth = 2; ctx.setLineDash([5, 7]);
        ctx.beginPath(); ctx.moveTo(this.players[this.from] + dir * 22, 315);
        ctx.lineTo(this.players[this.from] + dir * (22 + Math.cos(rad) * 150), 315 - Math.sin(rad) * 150);
        ctx.stroke(); ctx.setLineDash([]);
      }
      if (this.ball) SportsDraw.ball(ctx, this.ball.x, this.ball.y, 11, 'volleyball');
      else SportsDraw.ball(ctx, this.players[this.from] + (this.from === 0 ? 22 : -22), 315, 11, 'volleyball');
      SportsDraw.text(ctx, 'ПЕРЕДАЙТЕ МЯЧ И ПОЙМАЙТЕ ЕГО', 450, 38, 18);
    }
  },
  pong: {
    name: 'Пинг-понг',
    rules: 'Двигайте левую ракетку мышью или касанием. Пробейте бота справа. Зажимайте на поле, чтобы зарядить ракетку. Сила в момент встречи с мячом определяет скорость удара; после удара заряд сбрасывается. У края ракетки мяч отскакивает под большим углом.',
    reset(level) {
      this.level = level;
      this.player = 230; this.bot = 230;
      this.botClock = 0; this.botGoal = 230;
      this.leftScore = 0; this.rightScore = 0;
      this.wait = .8;
      this.serve(1);
    },
    serve(direction) {
      this.ball = { x: 450, y: 230, vx: direction * [260, 330, 400][this.level], vy: (Math.random() - .5) * 180 };
    },
    aim(x, y) { this.player = Math.max(this.height() / 2 + 20, Math.min(440 - this.height() / 2, y)); },
    action() {},
    height() { return [120, 85, 65][this.level]; },
    botHeight() { return [70, 85, 100][this.level]; },
    update(dt, api) {
      this.botClock -= dt;
      if (this.botClock <= 0) {
        this.botGoal = this.ball.vx > 0 ? this.ball.y + (Math.random() - .5) * [140, 80, 55][this.level] : 230;
        this.botClock = [.45, .35, .28][this.level];
      }
      const speed = [100, 155, 200][this.level];
      this.bot += Math.max(-speed * dt, Math.min(speed * dt, this.botGoal - this.bot));
      this.bot = Math.max(20 + this.botHeight() / 2, Math.min(440 - this.botHeight() / 2, this.bot));
      if (this.wait > 0) { this.wait -= dt; return; }
      const b = this.ball, prevX = b.x;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < 30 || b.y > 430) { b.y = Math.max(30, Math.min(430, b.y)); b.vy *= -1; }
      if (b.vx < 0 && prevX >= 77 && b.x <= 77 && Math.abs(b.y - this.player) <= this.height() / 2 + 8) {
        // Заряд заметно меняет скорость: от 170 до 820 px/с на лёгком уровне.
        b.x = 77; b.vx = 170 + api.power() * 6.5 + this.level * 30;
        b.vy = (b.y - this.player) / (this.height() / 2) * 270;
        api.resetPower();
      }
      if (b.vx > 0 && prevX <= 823 && b.x >= 823 && Math.abs(b.y - this.bot) <= this.botHeight() / 2 + 8) {
        b.x = 823; b.vx = -Math.min(900, Math.abs(b.vx) * 1.03);
        b.vy = (b.y - this.bot) / (this.botHeight() / 2) * 260;
      }
      if (b.x > 925 || b.x < -25) {
        if (b.x > 925) { this.leftScore++; api.point(10); api.message('Очко вам! +10'); }
        else { this.rightScore++; api.message('Очко боту. Следующая подача.'); }
        this.serve(b.x > 925 ? -1 : 1); this.wait = .8;
      }
    },
    draw(ctx) {
      SportsDraw.background(ctx, 'pong');
      SportsDraw.text(ctx, `${this.leftScore} : ${this.rightScore}`, 450, 62, 30);
      SportsDraw.person(ctx, 40, this.player + 35, '#a7c8e5', .7);
      SportsDraw.person(ctx, 860, this.bot + 35, '#edb777', .7);
      SportsDraw.paddle(ctx, 55, this.player, this.height());
      SportsDraw.paddle(ctx, 831, this.bot, this.botHeight(), true);
      SportsDraw.ball(ctx, this.ball.x, this.ball.y, 9, 'pingpong');

      SportsDraw.text(ctx, 'ВЫ', 110, 50, 16); SportsDraw.text(ctx, 'БОТ', 790, 50, 16);
    }
  }
};
