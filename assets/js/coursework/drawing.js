// Общие модели и оформление трёх игр. Координаты поля — 900 × 460.
const SportsDraw = {
  // SVG остаются гладкими, для пиксельных фонов отключаем сглаживание.
  images: {},
  async load() {
    const files = {
      germany: 'germany.svg', belgium: 'belgium.svg', penalty: 'football-field.svg',
      passes: 'stadium.png', paddleBlue: 'pong-paddle-blue.png', paddleOrange: 'pong-paddle-orange.png',
      powerFrame: 'power-frame.png', powerGreen: 'power-green.png', powerRed: 'power-red.png',
      football: 'football-ball.png', volleyball: 'volleyball-ball.png', pingpong: 'ping-pong-ball.png'
    };
    await Promise.all(Object.entries(files).map(([key, file]) => new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => { this.images[key] = image; resolve(); };
      image.onerror = () => reject(new Error(file));
      image.src = `assets/images/coursework/${file}?v=2`;
    })));
  },
  background(ctx, game) {
    const image = this.images[game];
    ctx.save();
    ctx.imageSmoothingEnabled = game === 'penalty';
    if (game === 'penalty') {
      // Кадр поля подобран так, чтобы реальные ворота совпали с зоной попадания.
      ctx.drawImage(image, 103, 324, 674, 344, 0, 0, 900, 460);
    } else if (game === 'passes') {
      ctx.fillStyle = '#42b83e'; ctx.fillRect(0, 0, 900, 460);
      ctx.drawImage(image, 0, 0, 900, 340);
    } else {
      // Пол спортивного зала и стол рисуются без растрового фона.
      ctx.fillStyle = '#d6bc92'; ctx.fillRect(0, 0, 900, 460);
      ctx.strokeStyle = '#c4a67c'; ctx.lineWidth = 1;
      for (let y = 0; y < 460; y += 46) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(900, y); ctx.stroke();
      }
      ctx.fillStyle = '#0002'; ctx.fillRect(60, 30, 800, 420);
      ctx.fillStyle = '#246b9c'; ctx.fillRect(54, 22, 800, 416);
      ctx.strokeStyle = '#edf5ee'; ctx.lineWidth = 3;
      ctx.strokeRect(54, 22, 800, 416);
      ctx.beginPath(); ctx.moveTo(54, 230); ctx.lineTo(854, 230); ctx.stroke();
      // Сетка проходит поперёк стола между игроками.
      ctx.fillStyle = '#183d50'; ctx.fillRect(447, 22, 6, 416);
      ctx.strokeStyle = '#d5e0dc'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(450, 22); ctx.lineTo(450, 438); ctx.stroke();
    }
    ctx.restore();
  },
  ball(ctx, x, y, radius = 11, type = 'football') {
    ctx.save();
    ctx.fillStyle = '#0003';
    ctx.beginPath(); ctx.ellipse(x + 3, y + 10, radius * 1.1, radius / 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.images[type], x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  },
  person(ctx, x, y, color, scale = 1) {
    const image = color === '#a7c8e5' ? this.images.germany : this.images.belgium;
    const height = 100 * scale, width = height * image.naturalWidth / image.naturalHeight;
    ctx.save(); ctx.imageSmoothingEnabled = true;
    ctx.drawImage(image, x - width / 2, y + 15 * scale - height, width, height);
    ctx.restore();
  },
  paddle(ctx, x, y, height, bot = false) {
    ctx.save(); ctx.imageSmoothingEnabled = true;
    ctx.translate(x + 11, y); ctx.rotate(Math.PI / 2);
    ctx.drawImage(bot ? this.images.paddleOrange : this.images.paddleBlue, -height / 2, -11, height, 22);
    ctx.restore();
  },
  power(ctx, value, charging) {
    ctx.save();
    ctx.fillStyle = '#172d32d9'; ctx.fillRect(275, 397, 350, 54);
    // Вертикальные пиксельные тайлы поворачиваем, края рисуем отдельно.
    ctx.translate(450, 431); ctx.rotate(-Math.PI / 2);
    ctx.imageSmoothingEnabled = false;
    const bar = image => {
      ctx.drawImage(image, 4, 0, 8, 4, -10, -150, 20, 10);
      ctx.drawImage(image, 4, 4, 8, 8, -10, -140, 20, 280);
      ctx.drawImage(image, 4, 12, 8, 4, -10, 140, 20, 10);
    };
    bar(this.images.powerFrame);
    ctx.save(); ctx.beginPath(); ctx.rect(-10, -150, 20, 300 * value / 100); ctx.clip();
    bar(value > 82 ? this.images.powerRed : this.images.powerGreen);
    ctx.restore(); ctx.restore();
    this.text(ctx, `${charging ? 'СИЛА УДАРА' : 'ЗАЖМИТЕ НА ПОЛЕ'}   ${value}%`, 450, 414, 12);
  },
  text(ctx, text, x, y, size = 20) {
    ctx.fillStyle = '#fff6df'; ctx.font = `600 ${size}px Arial`; ctx.textAlign = 'center';
    ctx.strokeStyle = '#173b33'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y); ctx.fillText(text, x, y);
  }
};
