// A simulation of the thrust vector control rig, for the project page.
//
// Same as the rig:   the modes and turn lengths, 30 degree guards, PID gains, 200 Hz control
//                    loop, servo command every 20 ms, 90 degree fan limit, 500 deg/s servo
//                    speed, joystick dead band, and how the results are worked out.
// From CAD:          mass, pivot to center of gravity, inertia, pivot to fan.
// Fitted:            thrust, cable stiffness, friction and fan lag were never measured on the
//                    rig. They were adjusted until the simulated run matched one logged run.
// Changed for the web: the fan spins up and down in about a second. The real one ramps slowly.
{
  const root = document.querySelector('.fly');
  const $ = (name) => root.querySelector(`[data-fly="${name}"]`);
  const RAD = Math.PI / 180;
  const clamp = (x, low, high) => Math.max(low, Math.min(high, x));

  // ---------- the rig ----------
  const MASS = 0.58195, CG = 0.02376, INERTIA = 0.008376, FAN_ARM = 0.10938;           // kg, m, kg m^2, m
  const THRUST = 0.465, FRICTION = 0.0324, LAG = 0.146;                                // N, N m s/rad, s
  const CABLE = 0.0777, CABLE_REST = -6.87 * RAD;                                      // N m/rad, rad
  const KP = 7, KI = 1, KD = 0.6;
  const GUARD = 30 * RAD, FAN_MAX = 90 * RAD, SERVO_SPEED = 500 * RAD, DEAD_BAND = 0.08;
  const DT = 0.005, STEPS = 5;                               // control period, physics steps in each
  const SMOOTHING = DT / (DT + 1 / (2 * Math.PI * 20));      // 20 Hz low-pass on the tilt rate
  const UPRIGHT = 10;                                        // degrees
  const SECONDS = { you: 60, computer: 10, both: 15 };       // longest turn; "both" is 15 s each
  const SPIN = 1.2;                                          // s for the fan to start or stop

  // Tilt in degrees every 0.05 s, read off the results screen of the real rig.
  const MEASURED = [
    -30, -29.9, -29.8, -29.5, -29.5, -29.1, -28.6, -28, -27.3, -26.5, -25.5, -24.4, -23.3, -22, -20.7,
    -19.4, -18, -16.5, -14.9, -13.2, -11.4, -9.7, -6.9, -5.1, -2.6, -0.4, 1.6, 3.9, 5.8, 7.2, 8.1, 9.7, 9.8,
    9.2, 8.1, 7.4, 6.2, 4.6, 3.1, 1.5, 0.2, -1.1, -2.1, -2.7, -3.2, -3.1, -2.8, -2.3, -1.4, -0.4, 1, 1.8, 3,
    3.8, 4.6, 5.1, 5.4, 5.4, 5.1, 4.6, 3.9, 3.4, 2.8, 1.8, 1.1, 0.5, 0, -0.1, 0, 0, 0.2, 0.5, 0.9, 1.4, 1.7,
    2.1, 2.5, 2.8, 3, 3.2, 3.2, 3.1, 2.9, 2.6, 2.3, 2, 1.5, 1.1, 1.1, 1, 1, 1, 1, 1.1, 1.3, 1.3, 1.5, 1.6,
    1.6, 1.6, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.7, 1.7, 1.6, 1.6, 1.5, 1.5, 1.5,
    1.5, 1.3, 1.3, 1.3, 1.2, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.2, 1.2, 1.3, 1.3, 1.3, 1.2, 1.1, 1.1, 1.1, 1.1,
    1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.8,
    0.9, 0.9, 0.9, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.9, 0.8, 0.8, 0.8, 0.7, 0.7,
    0.7, 0.6,
  ];

  const rig = { tilt: -GUARD, rate: 0, smoothRate: 0, sum: 0, goal: 0, want: 0, command: 0, fan: 0, power: 0, tick: 0 };

  function pid() {
    const error = rig.goal - rig.tilt;
    rig.sum = clamp(rig.sum + error * DT, -FAN_MAX / KI, FAN_MAX / KI);
    rig.want = clamp(KP * error + KI * rig.sum - KD * rig.smoothRate, -FAN_MAX, FAN_MAX);
  }

  function move() {
    rig.smoothRate += SMOOTHING * (rig.rate - rig.smoothRate);
    if (rig.tick++ % 4 === 0) rig.command = rig.want;
    const h = DT / STEPS;
    for (let i = 0; i < STEPS; i++) {
      rig.fan += clamp((rig.command - rig.fan) / LAG, -SERVO_SPEED, SERVO_SPEED) * h;
      const torque = MASS * 9.81 * CG * Math.sin(rig.tilt)           // gravity tips it over
        + rig.power * THRUST * FAN_ARM * Math.sin(rig.fan)           // the fan pushes it back
        - CABLE * (rig.tilt - CABLE_REST) - FRICTION * rig.rate;     // cables and friction
      rig.rate += torque / INERTIA * h;
      rig.tilt += rig.rate * h;
      if (Math.abs(rig.tilt) >= GUARD && rig.tilt * rig.rate > 0) {  // it hit a guard
        rig.tilt = Math.sign(rig.tilt) * GUARD;
        rig.rate *= -0.2;
      }
    }
  }

  // ---------- one session: the fan starts, someone flies, the computer lands it ----------
  const buttons = [...root.querySelectorAll('[data-mode]')];
  const pad = $('stick'), knob = $('knob'), note = $('note');
  let mode = 'computer', phase = 'rest', finished = true, clock = 0, frame = 0, before = 0, owed = 0;
  let turns = {};                                            // who flew: list of { t, tilt }
  let stick = 0, keys = 0, finger = null;                    // joystick from -1 to 1

  function enter(next) {
    phase = next; clock = 0;
    pad.setAttribute('aria-disabled', String(phase !== 'you'));
    if (phase === 'start') { rig.goal = 0; rig.want = 0; note.textContent = 'Fan starting'; }
    if (phase === 'you') { turns.you = []; note.textContent = "You're flying!"; pad.focus({ preventScroll: true }); }
    if (phase === 'computer') { turns.computer = []; rig.sum = 0; rig.tick = 0; note.textContent = mode === 'both' ? "Computer's turn" : 'The computer is flying'; }
    if (phase === 'land') { rig.sum = 0; rig.goal = rig.tilt; buttons.forEach(unpress); if (finished) showResults(); else note.textContent = 'Stopped'; }
    if (phase === 'rest') { rig.power = 0; rig.tilt = -GUARD; rig.rate = rig.want = rig.command = rig.fan = 0; }
  }

  function step() {
    clock += DT;
    if (phase === 'start') {
      rig.power = Math.min(1, clock / SPIN);
      if (clock >= SPIN) enter(mode === 'computer' ? 'computer' : 'you');
    } else if (phase === 'you') {
      rig.want = Math.sign(stick) * Math.max(0, Math.abs(stick) - DEAD_BAND) / (1 - DEAD_BAND) * FAN_MAX;
    } else if (phase === 'computer') {
      pid();
    } else if (phase === 'land') {
      // Lean onto the left guard on purpose, then let the fan slow down.
      rig.goal = Math.max(-35 * RAD, rig.goal - 30 * RAD * DT);
      if (rig.tilt < -UPRIGHT * RAD) rig.power = Math.max(0, rig.power - DT / SPIN);
      pid();
      if (rig.power === 0) enter('rest');
    }
    move();
    if (turns[phase]) {
      turns[phase].push({ t: clock, tilt: rig.tilt / RAD });
      if (clock >= SECONDS[mode] - DT / 2) enter(phase === 'you' && mode === 'both' ? 'computer' : 'land');
    }
  }

  function loop(now) {
    const passed = Math.min(0.05, (now - before) / 1000);
    before = now;
    if (finger === null) stick += ((phase === 'you' ? keys : 0) - stick) * Math.min(1, passed * 9); // arrow keys, or springing back
    for (owed += passed * ($('slow').checked ? 0.5 : 1); owed >= DT && phase !== 'rest'; owed -= DT) step();
    draw();
    if (phase !== 'rest') frame = requestAnimationFrame(loop);
  }

  function unpress(button) { button.textContent = button.dataset.name; button.removeAttribute('aria-pressed'); }
  function stop(why) {
    cancelAnimationFrame(frame);
    buttons.forEach(unpress);
    stick = 0; note.textContent = why;
    enter('rest'); draw();
  }

  buttons.forEach((button) => {
    button.dataset.name = button.textContent;
    button.addEventListener('click', () => {
      if (button.hasAttribute('aria-pressed')) {
        // Stopping your own flight ends the turn, like the button on the rig. Stopping early otherwise gives no score.
        if (!turns[phase]) stop('Stopped');
        else { finished = mode === 'you'; enter('land'); }
        return;
      }
      stop('');
      button.style.minWidth = `${Math.ceil(button.getBoundingClientRect().width)}px`;
      button.textContent = 'Stop';
      button.setAttribute('aria-pressed', 'true');
      mode = button.dataset.mode; turns = {}; owed = 0; finished = true;
      $('results').hidden = true;
      enter('start');
      before = performance.now();
      frame = requestAnimationFrame(loop);
    });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && phase !== 'rest') stop('Stopped because you left the page');
  });

  // ---------- joystick: drag it, or hold an arrow key ----------
  const reach = () => (pad.clientWidth - knob.offsetWidth) / 2;
  const aim = (event) => {
    const box = pad.getBoundingClientRect();
    stick = clamp((event.clientX - box.left - box.width / 2) / reach(), -1, 1);
  };
  pad.addEventListener('pointerdown', (event) => {
    if (phase !== 'you') return;
    finger = event.pointerId; pad.setPointerCapture(finger); aim(event);
  });
  pad.addEventListener('pointermove', (event) => { if (event.pointerId === finger) aim(event); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => pad.addEventListener(name, () => { finger = null; }));
  const arrows = { ArrowLeft: -1, ArrowRight: 1 };
  pad.addEventListener('keydown', (event) => { if (arrows[event.key]) { event.preventDefault(); keys = arrows[event.key]; } });
  pad.addEventListener('keyup', (event) => { if (arrows[event.key] === keys) keys = 0; });
  pad.addEventListener('blur', () => { keys = 0; });

  // ---------- drawing ----------
  const degrees = (x) => `${String(Math.round(x) || 0).replace('-', '\u2212')}\u00b0`;
  const share = (turn) => turn.filter((p) => Math.abs(p.tilt) < UPRIGHT).length / (turn.length || 1);
  const percent = (turn) => `${Math.round(100 * share(turn))}%`;

  function draw() {
    const turn = turns[phase];
    $('rocket').setAttribute('transform', `rotate(${(rig.tilt / RAD).toFixed(2)})`);
    // To turn the rocket right, its tail has to go left, so the jet points right.
    $('fan').setAttribute('transform', `translate(0 109) rotate(${(-rig.fan / RAD).toFixed(2)})`);
    $('jet').setAttribute('transform', `scale(1 ${(rig.power * (0.95 + 0.05 * Math.sin(rig.tick / 3))).toFixed(3)})`);
    root.toggleAttribute('data-upright', !!turn && Math.abs(rig.tilt) < UPRIGHT * RAD);
    knob.style.transform = `translateX(${(stick * reach()).toFixed(1)}px)`;
    pad.setAttribute('aria-valuenow', Math.round(stick * 90));
    $('tilt').textContent = degrees(rig.tilt / RAD);
    $('angle').textContent = degrees(rig.fan / RAD);
    if (turn) $('share').textContent = percent(turn);
    $('clock').textContent = !turn ? '' : mode === 'you' ? `${Math.floor(clock)} s` : `${Math.ceil(SECONDS[mode] - clock)} s left`;
    graph();
  }

  // The graph is laid out at the size it is shown, so its lettering stays readable on a phone.
  let waiting = false;                                       // the real run is not drawn until you reach it
  function graph() {
    const plot = $('graph'), W = plot.clientWidth, H = plot.clientHeight;
    const you = turns.you || [], pc = turns.computer || [];
    const span = mode === 'computer' ? 10 : mode === 'both' ? 30 : Math.max(15, Math.ceil(you.length * DT / 15) * 15);
    const x = (t) => 44 + t / span * (W - 56), y = (d) => 12 + (33 - d) / 66 * (H - 42);
    const path = (points) => points.map(([t, d], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(d).toFixed(1)}`).join('');
    const trace = (turn, from) => path(turn.filter((p, i) => i % 8 === 0).map((p) => [p.t + from, p.tilt]));
    let art = `<rect x="44" y="${y(UPRIGHT)}" width="${W - 56}" height="${y(-UPRIGHT) - y(UPRIGHT)}"/>`;
    for (const d of [30, 10, 0, -10, -30]) art += `<path class="${d ? 'grid' : 'zero'}" d="M44 ${y(d)}H${W - 12}"/><text x="36" y="${y(d) + 5}" text-anchor="end">${degrees(d)}</text>`;
    const gap = span === 10 ? 2 : span / 3;
    for (let t = 0; t <= span; t += gap) art += `<text x="${x(t)}" y="${H - 6}" text-anchor="${!t ? 'start' : t === span ? 'end' : 'middle'}">${t} s</text>`;
    if (mode === 'both') art += `<path class="zero" d="M${x(15)} 12V${H - 30}"/>`;
    if (mode === 'computer' && !(waiting && phase === 'rest')) art += `<path class="real" d="${path(MEASURED.map((d, i) => [i / 20, d]))}"/>`;
    if (you.length) art += `<path class="you" d="${trace(you, 0)}"/>`;
    if (pc.length) art += `<path class="pc" d="${trace(pc, mode === 'both' ? 15 : 0)}"/>`;
    plot.setAttribute('viewBox', `0 0 ${W} ${H}`);
    plot.innerHTML = art;
    $('key-real').hidden = mode !== 'computer';
    $('key-you').hidden = mode === 'computer';
    $('key-pc').hidden = mode === 'you';
  }

  // ---------- results ----------
  function results(turn) {
    const from = turn[0].tilt, up = (p) => 1 - p.tilt / from;               // 0 at the start, 1 at upright
    const out = { share: percent(turn), rise: 'Started upright', over: 'Started upright', stay: "Didn't stay" };
    if (Math.abs(from) >= 5) {
      const a = turn.find((p) => up(p) >= 0.1), b = turn.find((p) => up(p) >= 0.9), c = turn.findIndex((p) => up(p) >= 1);
      out.rise = b ? `${(b.t - a.t).toFixed(2)}\u00a0s` : "Didn't get there";
      out.over = c < 0 ? 'None' : `${Math.max(...turn.slice(c).map((p) => -Math.sign(from) * p.tilt)).toFixed(1)}\u00b0`;
    }
    const stay = turn[turn.map((p) => Math.abs(p.tilt) >= UPRIGHT).lastIndexOf(true) + 1];
    if (stay && turn[turn.length - 1].t - stay.t >= 1) out.stay = `${stay.t.toFixed(1)}\u00a0s`;
    return out;
  }

  function showResults() {
    const { you, computer } = turns, columns = [];
    if (you) columns.push(['You', results(you)]);
    if (computer) columns.push([you ? 'Computer' : 'Simulation', results(computer)]);
    if (!you) columns.push(['Real\u00a0rig', { share: '90%', rise: '0.80\u00a0s', over: '9.8\u00b0', stay: '1.1\u00a0s' }]);
    const lead = you && computer ? share(you) - share(computer) : 0;
    note.textContent = !computer ? `You kept it upright ${percent(you)} of the time`
      : !you ? `The computer kept it upright ${percent(computer)} of the time`
        : Math.abs(lead) <= 0.02 ? "It's a tie!" : lead > 0 ? 'You beat the computer!' : 'The computer wins!';
    const rows = [['share', 'Time within 10 degrees of upright'], ['rise', 'Rise time, from 10% to 90% of the way up'], ['over', 'Overshoot'], ['stay', 'Stayed within 10 degrees after']];
    $('results').innerHTML = `<table><thead><tr><th></th>${columns.map(([name]) => `<th>${name}</th>`).join('')}</tr></thead><tbody>${
      rows.map(([key, name]) => `<tr><td>${name}</td>${columns.map(([, r]) => `<td>${r[key]}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    $('results').hidden = false;
  }

  root.hidden = false;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    // The first time the graph is on screen, trace the run logged by the real rig.
    waiting = true;
    new IntersectionObserver((entries, watch) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watch.disconnect(); waiting = false;
      if (phase !== 'rest') return;
      draw();
      const run = $('graph').querySelector('.real');
      if (!run) return;
      const length = run.getTotalLength();
      run.animate([{ strokeDasharray: `0 ${length}` }, { strokeDasharray: `${length} ${length}` }], { duration: 1800, easing: 'ease-in-out' });
    }, { threshold: 0.6 }).observe($('graph'));
  }
  draw();
  addEventListener('resize', draw);
}
