const SportsDraw = {
  images: {},

  async load() {
    const files = {
      germany: 'germany.svg',
      belgium: 'belgium.svg',
      defender: 'france.svg',
      penalty: 'football-field.svg',
      passes: 'training-field.svg',
      powerFrame: 'power-frame.png',
      powerGreen: 'power-green.png',
      powerRed: 'power-red.png',
      football: 'football-ball.png'
    };
    await Promise.all(
      Object.entries(files).map(
        ([key, file]) =>
          new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => {
              this.images[key] = image;
              resolve();
            };
            image.onerror = () => reject(new Error(file));
            image.src = `assets/images/coursework/${file}?v=2`;
          })
      )
    );
  },

  background(ctx, game, goalScale = 1) {
    const image = this.images[game];
    ctx.save();
    ctx.imageSmoothingEnabled = game === 'penalty';
    if (game === 'penalty') {
      ctx.translate(450, 0);
      ctx.scale(goalScale, 1);
      ctx.drawImage(image, 103, 324, 674, 344, -450, 0, 900, 460);
    } else {
      ctx.drawImage(image, 0, 0, 900, 460);
    }
    ctx.restore();
  },

  fieldPoint(x, y) {
    const scale = 0.82 + (y / 460) * 0.18;
    return { x: 450 + (x - 450) * scale, y: 55 + y * 0.72, scale };
  },

  defender(ctx, x, y, scale) {
    const image = this.images.defender;
    const height = 60 * scale;
    const width = (height * image.naturalWidth) / image.naturalHeight;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = '#0004';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(image, x - width / 2, y - height, width, height);
    ctx.restore();
  },

  ball(ctx, x, y, radius = 11, type = 'football', shadow = true) {
    ctx.save();
    if (shadow) {
      ctx.fillStyle = '#0003';
      ctx.beginPath();
      ctx.ellipse(x + 3, y + 10, radius * 1.1, radius / 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.images[type], x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  },

  person(ctx, x, y, color, scale = 1) {
    const image = color === '#a7c8e5' ? this.images.germany : this.images.belgium;
    const height = 100 * scale;
    const width = (height * image.naturalWidth) / image.naturalHeight;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(image, x - width / 2, y + 15 * scale - height, width, height);
    ctx.restore();
  },

  power(ctx, value, charging, prompt = 'ЗАЖМИТЕ НА ПОЛЕ', range = null) {
    ctx.save();
    ctx.fillStyle = '#172d32d9';
    ctx.fillRect(275, 397, 350, 54);
    ctx.translate(450, 431);
    ctx.rotate(-Math.PI / 2);
    ctx.imageSmoothingEnabled = false;
    const bar = (image) => {
      ctx.drawImage(image, 4, 0, 8, 4, -10, -150, 20, 10);
      ctx.drawImage(image, 4, 4, 8, 8, -10, -140, 20, 280);
      ctx.drawImage(image, 4, 12, 8, 4, -10, 140, 20, 10);
    };
    bar(this.images.powerFrame);
    if (range) {
      bar(this.images.powerRed);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-10, -150 + range.min * 3, 20, (range.max - range.min) * 3);
      ctx.clip();
      bar(this.images.powerGreen);
      ctx.restore();
      ctx.fillStyle = '#172d32';
      ctx.fillRect(-14, -153 + value * 3, 28, 6);
      ctx.fillStyle = 'white';
      ctx.fillRect(-13, -151 + value * 3, 26, 2);
    } else {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-10, -150, 20, (300 * value) / 100);
      ctx.clip();
      bar(value > 82 ? this.images.powerRed : this.images.powerGreen);
      ctx.restore();
    }
    ctx.restore();
    this.text(
      ctx,
      `${charging ? (range ? 'ОТПУСТИТЕ В ЗЕЛЁНОЙ ЗОНЕ' : 'СИЛА УДАРА') : prompt}   ${value}%`,
      450,
      414,
      12
    );
  },

  text(ctx, text, x, y, size = 20) {
    ctx.fillStyle = '#fff6df';
    ctx.font = `600 ${size}px Arial`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#173b33';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }
};
