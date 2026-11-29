// One sample household. Move every metric through the same transition.
for (const scene of document.querySelectorAll('.hero-board .hub-scene, .privacy-vault')) {
  const core = scene.querySelector('.hub-core');
  if (!core) continue;
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const formatter = new Intl.NumberFormat(root.lang, { maximumFractionDigits: 0 });
  const worth = core.querySelector('.t-val-a');
  const remaining = core.querySelector('.t-val-b');
  const usage = core.querySelector('.t-val-c');
  const line = core.querySelector('.t-line');
  const area = core.querySelector('.t-area');
  const endpoint = core.querySelector('.t-point');
  const mark = core.querySelector('.mark-float');
  const ring = core.querySelector('.ring');
  const bars = [...core.querySelectorAll('.t-bar')].map((bar) => ({
    height: Number(bar.dataset.height),
    faces: [...bar.querySelectorAll('polygon')].map((face) => ({
      face,
      roof: face.classList.contains('ft'),
      points: face.getAttribute('points').split(' ').map((point) => point.split(',').map(Number)),
    })),
  }));
  const budget = 20357;
  const samples = [
    { net: 80000, left: 5700, trend: [10, 14, 12, 20, 24, 22, 30, 36, 34, 42], bars: [1, 1, 1, 1, 1, 1] },
    { net: 81650, left: 7350, trend: [10, 14, 12, 20, 24, 22, 30, 40, 38, 44], bars: [1.2, .9, 1.45, 1.1, .88, 1.3] },
    { net: 79900, left: 5600, trend: [10, 14, 12, 20, 24, 22, 30, 40, 26, 33], bars: [.85, 1.15, .95, 1.25, 1.08, .82] },
    { net: 79050, left: 4750, trend: [10, 14, 12, 20, 24, 22, 30, 40, 26, 23], bars: [1.3, 1.05, 1.25, .85, 1.2, .95] },
  ];
  let index = 0;
  let elapsed = 0;
  let visible = !('IntersectionObserver' in window);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(scene);
  }

  const paused = () => !visible || document.hidden || reduced.matches || root.classList.contains('motion-off');
  const lerp = (a, b, t) => a + (b - a) * t;
  const money = (value) => '₪' + formatter.format(Math.round(value));

  function paint(from, to, t) {
    const used = (1 - lerp(from.left, to.left, t) / budget) * 100;
    worth.textContent = money(lerp(from.net, to.net, t));
    remaining.textContent = money(lerp(from.left, to.left, t));
    usage.textContent = Math.round(used) + '%';
    ring.setAttribute('stroke-dasharray', used.toFixed(2) + ' 100');
    const points = to.trend.map((value, i) => [-50 + i * 11, (40 - lerp(from.trend[i], value, t)).toFixed(2)]);
    endpoint.setAttribute('cy', points.at(-1)[1]);
    line.setAttribute('points', points.map((point) => point.join(',')).join(' '));
    area.setAttribute('d', 'M' + points.map((point) => point.join(' ')).join('L') + 'L49 44L-50 44Z');
    bars.forEach(({ height, faces }, i) => {
      const rise = height * (lerp(from.bars[i], to.bars[i], t) - 1);
      for (const { face, roof, points } of faces) {
        // In the isometric projection, changing elevation shifts only the upper vertices.
        face.setAttribute('points', points.map(([x, y], vertex) =>
          x + ',' + (roof || vertex >= 2 ? (y - rise).toFixed(2) : y)
        ).join(' '));
      }
    });
  }

  function tick() {
    if (paused()) return;
    const next = (index + 1) % samples.length;
    let previous = performance.now();
    function frame(now) {
      if (paused()) return;
      elapsed = Math.min(850, elapsed + now - previous);
      previous = now;
      const progress = elapsed / 850;
      paint(samples[index], samples[next], 1 - (1 - progress) ** 3);
      mark.setAttribute('transform', 'translate(0 ' + (-4 * Math.sin(Math.PI * progress)).toFixed(2) + ')');
      if (progress < 1) requestAnimationFrame(frame);
      else {
        index = next;
        elapsed = 0;
      }
    }
    requestAnimationFrame(frame);
  }

  setInterval(tick, 3400);
}
