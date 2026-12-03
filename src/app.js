import {StageRenderer, SoftwareRenderer} from './renderer.js';
import {components} from './components.js';
import {DESIGN, createState, start, stop, acknowledge, tick} from './simulation.js';
import {createPresentation, presentationSteps, simulationDelta, simulationSpeeds} from './presentation.js';

const $ = id => document.getElementById(id);
const views = {
  stage: ['A street in the rain', 'A 1920s Hollywood-inspired stage with an overhead rain rig.', 'Audience perspective'],
  engineering: ['Behind the curtain', 'Explore the collection and supply systems beneath the performance deck.', 'Engineering cutaway'],
  blueprint: ['Anatomy of a rain effect', 'Trace the system in plan, section and the water loop drawing.'],
  safety: ['Safety & backstage reset', 'Test a drainage failure and follow the crew’s recovery procedure.', 'Safety cutaway'],
  about: ['The art of the illusion', 'Course connections and conceptual design assumptions.']
};
const phases = {
  ready: 'READY', rain: 'RAIN ACTIVE', draining: 'DRAINING',
  inspection: 'INSPECTION REQUIRED', fault: 'INTERLOCK TRIPPED'
};
const drawings = {
  overview: 'Labeled stage plan, section and closed-loop water circulation schematic',
  plan: 'Stage plan with scenic façades, wet deck and edge drainage channels',
  section: 'Stage section showing overhead rain rig, performance deck, collection tray and service bay',
  loop: 'Closed-loop water circulation and safety schematic'
};
const presentation = createPresentation();
const sideTabs = [...document.querySelectorAll('.side-tabs [role="tab"]')];
const viewTabs = [...document.querySelectorAll('.view-tab')];
const drawingButtons = [...document.querySelectorAll('[data-drawing]')];
const telemetry = [
  [$('mflow').firstElementChild, 'flow'], [$('mreturn').firstElementChild, 'returned'],
  [$('mtank').firstElementChild, 'tank'], [$('mwater').firstElementChild, 'water']
];
const numberFormat = new Intl.NumberFormat('en-US');
const waterWarning = 5;
let s = createState();
let renderer, view = 'stage', selected = 0, speed = 1;
let lastPhase = s.phase, lastReason = '', wasWarning = false;

function writeText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

function clock(seconds) {
  const whole = Math.floor(seconds);
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}

function log(message) {
  const entry = document.createElement('li');
  const time = document.createElement('time');
  time.textContent = clock(s.time);
  entry.append(time, document.createTextNode(message));
  $('log').prepend(entry);
  if ($('log').children.length > 50) $('log').lastElementChild.remove();
}

function notice(message, tone = '') {
  $('notice').dataset.tone = tone;
  writeText($('notice'), message);
}

function showSideTab(id) {
  for (const tab of sideTabs) {
    const active = tab.id === id;
    tab.setAttribute('aria-selected', active);
    tab.tabIndex = active ? 0 : -1;
    $(tab.getAttribute('aria-controls')).hidden = !active;
  }
}

function selectComponent(index, activateInspector = true) {
  selected = index;
  const component = components[index];
  $('componentNo').textContent = String(index + 1).padStart(2, '0') + ' / ' + components.length;
  $('componentSelect').value = String(index);
  $('componentName').textContent = component.name;
  $('componentDesc').textContent = component.desc;
  $('componentSafety').textContent = component.safety;
  if (renderer) renderer.selected = index;
  if (activateInspector) {
    showSideTab('inspectorTab');
    $('inspectorDetails').scrollTop = 0;
  }
}

function hover(index, event) {
  const tip = $('tooltip');
  if (index < 0 || !components[index]) {
    tip.hidden = true;
    return;
  }
  const bounds = $('viewport').getBoundingClientRect();
  tip.textContent = components[index].name;
  tip.hidden = false;
  tip.style.left = Math.max(5, Math.min(event.clientX - bounds.left + 12, bounds.width - tip.offsetWidth - 8)) + 'px';
  tip.style.top = Math.max(5, Math.min(event.clientY - bounds.top + 12, bounds.height - tip.offsetHeight - 8)) + 'px';
}

try {
  renderer = new StageRenderer($('stage'), hover, selectComponent);
} catch (error) {
  console.warn('WebGL unavailable. Using software 3D projection.', error.message);
  try {
    const oldCanvas = $('stage');
    const canvas = oldCanvas.cloneNode();
    oldCanvas.replaceWith(canvas);
    renderer = new SoftwareRenderer(canvas, hover, selectComponent);
  } catch (fallbackError) {
    console.error(fallbackError);
    $('webgl-error').hidden = false;
  }
}
if (renderer) renderer.state = s;

function refreshViewHeading() {
  const step = presentationSteps[presentation.index];
  const [title, description] = step?.view === view ? [step.title, step.description] : views[view];
  writeText($('view-title'), title);
  writeText($('view-desc'), description);
}

function setView(nextView, refit = false) {
  const changed = view !== nextView;
  view = nextView;
  for (const button of viewTabs) {
    const active = button.dataset.view === view;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active);
  }
  refreshViewHeading();
  $('viewport').hidden = view === 'blueprint' || view === 'about';
  $('blueprint').hidden = view !== 'blueprint';
  $('about').hidden = view !== 'about';
  if (renderer && !$('viewport').hidden) {
    writeText($('view-label'), views[view][2]);
    if (changed || refit) {
      if (view === 'stage') {
        renderer.exploded = false;
        $('exploded').checked = false;
      }
      renderer.view = view;
      renderer.hover = -1;
      $('tooltip').hidden = true;
      renderer.preset(view === 'stage' ? 'front' : 'iso');
    }
  }
}

function setDrawing(name) {
  const drawing = $('drawing');
  const source = $('blueprintFile').getAttribute('href');
  drawing.src = name === 'overview' ? source : source + '#' + name;
  drawing.alt = drawings[name];
  for (const button of drawingButtons) button.setAttribute('aria-pressed', button.dataset.drawing === name);
}

function locateComponent(index) {
  selectComponent(index);
  if (view !== 'safety' && view !== 'engineering') setView('engineering');
  if (!renderer) return;
  if (index === 1) {
    renderer.exploded = true;
    $('exploded').checked = true;
  }
  renderer.focus(index, components[index].pos);
}

function startRain() {
  if (start(s)) {
    log('Rain GO · supply enabled');
    notice('Rain cue active. Water circulates through the recovery loop.');
  } else {
    notice('Clear the drain and stage water, then confirm inspection before Rain GO.', 'warn');
  }
  update();
}

function stopRain(emergency = false) {
  stop(s, emergency);
  if (emergency) {
    lastReason = s.reason;
    log('Emergency stop · supply latched off');
    notice('Emergency stop latched. Clear the drain and confirm inspection after drain-down.', 'alert');
  } else {
    log('Rain STOP · supply off');
    notice('Rain stopped. Confirm inspection after drain-down.');
  }
  update();
}

function inspect() {
  if (acknowledge(s)) {
    log('Crew inspection confirmed · ready for next cue');
    notice('Inspection confirmed. Ready for the next rain cue.');
  }
  update();
}

function resetModel() {
  s = createState();
  if (renderer) {
    renderer.state = s;
    const wasExploded = renderer.exploded;
    renderer.exploded = false;
    renderer.flowpaths = true;
    renderer.lighting = true;
    if (wasExploded) renderer.preset(view === 'stage' ? 'front' : 'iso');
  }
  lastPhase = s.phase;
  lastReason = '';
  wasWarning = false;
  speed = 1;
  $('speed').value = String(speed);
  $('intensity').value = s.intensity;
  $('drain').value = s.drain;
  $('blocked').checked = false;
  $('exploded').checked = false;
  $('flowpaths').checked = true;
  $('lighting').checked = true;
  $('log').replaceChildren();
  log('Model ready · reservoir charged');
  notice('Ready for a rain cue.');
  update();
}

function update() {
  if (s.latched && s.reason !== lastReason) {
    lastReason = s.reason;
    log(s.reason + ' · supply isolated');
    notice(s.reason + ' latched. Clear the drain, then confirm inspection.', 'alert');
  }
  if (!s.latched) lastReason = '';
  if (s.phase === 'inspection' && lastPhase !== 'inspection') {
    log('Drain-down complete · inspection required');
    notice('Stage water cleared. Confirm inspection before Rain GO.', 'warn');
  }
  const warning = s.running && s.water >= waterWarning;
  if (warning && !wasWarning) {
    log('Warning · stage water is accumulating');
    notice('Stage water is accumulating. Check return flow and drainage capacity.', 'warn');
  }

  for (const [element, key] of telemetry) {
    // Floor deck volume so the readout only reaches the trip threshold when the model does.
    const amount = key === 'water' ? Math.floor(s[key]) : Math.round(s[key]);
    writeText(element, numberFormat.format(amount));
  }
  const drainage = s.blocked ? 0 : s.drain;
  writeText($('returnCapacity'), numberFormat.format(DESIGN.maxDrain * drainage / 100) + ' L/min available');
  $('tankbar').style.width = (100 * s.tank / DESIGN.capacity) + '%';
  $('waterbar').style.width = Math.min(100, 100 * s.water / DESIGN.tripWater) + '%';
  $('waterMetric').classList.toggle('warn', warning);
  $('waterMetric').classList.toggle('alert', s.water >= DESIGN.tripWater);
  writeText($('intensityValue'), s.intensity + '%');
  writeText($('drainValue'), drainage + '%');
  $('drain').disabled = s.blocked;

  const status = $('status');
  writeText(status, warning ? 'WATER RISING' : phases[s.phase]);
  status.classList.toggle('alert', s.latched);
  status.classList.toggle('warn', warning || s.phase === 'draining' || s.phase === 'inspection');
  status.classList.toggle('active', s.running && !warning);
  $('start').disabled = s.phase !== 'ready' || s.latched || s.blocked || s.water > .5 || s.tank <= DESIGN.lowTank;
  $('stop').disabled = !s.running;
  $('ack').disabled = s.phase === 'ready' || s.running || s.blocked || s.water > .05
    || s.containment > .05 || s.tank <= DESIGN.lowTank;
  lastPhase = s.phase;
  wasWarning = warning;
}

function showTourStep() {
  const index = presentation.index;
  const step = presentationSteps[index];
  const last = index === presentationSteps.length - 1;
  $('tourstep').textContent = 'Step ' + (index + 1) + ' of ' + presentationSteps.length;
  $('tourProgress').value = index + 1;
  $('prevTour').disabled = index === 0;
  $('nextTour').textContent = last ? 'Finish' : 'Next';
  $('restartTour').hidden = !last;
  setView(step.view, index === 0 || index === presentationSteps.length - 1);
  if (step.component !== undefined) selectComponent(step.component);
  if (last && renderer) renderer.selected = -1;
  if (step.view === 'blueprint') setDrawing('loop');
}

function beginTour() {
  resetModel();
  selectComponent(0);
  if (renderer) renderer.selected = -1;
  presentation.start();
  $('tourpanel').hidden = false;
  $('tour').hidden = true;
  $('pauseTour').textContent = 'Pause model';
  showTourStep();
  $('nextTour').focus({preventScroll: true});
}

let fullscreenRequest;
async function enterFullscreen() {
  if (fullscreenRequest) return;
  const request = {cancelled: false};
  fullscreenRequest = request;
  try {
    await document.documentElement.requestFullscreen();
    if (request.cancelled) await leaveFullscreen();
  } catch {
    if (!request.cancelled) notice('The class demo is open. Use your browser’s fullscreen command if needed.', 'warn');
  } finally {
    fullscreenRequest = undefined;
  }
}

async function leaveFullscreen() {
  if (!document.fullscreenElement) return;
  try {
    await document.exitFullscreen();
  } catch {
    notice('Use the browser’s fullscreen control to return to the window.', 'warn');
  }
}

function exitTour() {
  presentation.exit();
  if (fullscreenRequest) fullscreenRequest.cancelled = true;
  $('tourpanel').hidden = true;
  $('tour').hidden = false;
  refreshViewHeading();
  void leaveFullscreen();
  $('tour').focus({preventScroll: true});
}

function togglePause() {
  presentation.togglePause();
  lastFrame = performance.now();
  $('pauseTour').textContent = presentation.paused ? 'Resume model' : 'Pause model';
  update();
}

for (const [index, component] of components.entries()) {
  $('componentSelect').add(new Option(component.name, index));
}
for (const button of viewTabs) button.onclick = () => setView(button.dataset.view);
for (const button of drawingButtons) button.onclick = () => setDrawing(button.dataset.drawing);
for (const tab of sideTabs) {
  tab.onclick = () => showSideTab(tab.id);
  tab.onkeydown = event => {
    const visible = sideTabs.filter(item => !item.hidden);
    const index = visible.indexOf(tab);
    const next = {
      ArrowLeft: (index + visible.length - 1) % visible.length,
      ArrowRight: (index + 1) % visible.length,
      Home: 0,
      End: visible.length - 1
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    showSideTab(visible[next].id);
    visible[next].focus();
  };
}
for (const name of ['front', 'iso', 'top']) $(name).onclick = () => renderer?.preset(name);
$('home').onclick = () => renderer?.preset(view === 'stage' ? 'front' : 'iso');
$('zoomIn').onclick = () => renderer?.zoom(.85);
$('zoomOut').onclick = () => renderer?.zoom(1.18);
$('intensity').oninput = event => { s.intensity = Number(event.target.value); update(); };
$('drain').oninput = event => { s.drain = Number(event.target.value); update(); };
$('blocked').onchange = event => {
  s.blocked = event.target.checked;
  log(s.blocked ? 'Drain obstruction simulated' : 'Drain obstruction cleared');
  if (s.blocked) notice('Drain capacity is zero. Stage water will rise if rain is active.', 'warn');
  else if (s.latched) notice('Drain cleared. Allow stage water to return, then confirm inspection.', 'alert');
  else notice('Drain cleared. Water can return to the reservoir.');
  update();
};
$('exploded').onchange = event => {
  if (!renderer) return;
  renderer.exploded = event.target.checked;
  if ($('viewport').hidden || (renderer.exploded && view === 'stage')) setView('engineering');
  else renderer.preset(view === 'stage' ? 'front' : 'iso');
};
$('flowpaths').onchange = event => { if (renderer) renderer.flowpaths = event.target.checked; };
$('lighting').onchange = event => { if (renderer) renderer.lighting = event.target.checked; };
$('speed').onchange = event => {
  const value = Number(event.target.value);
  if (simulationSpeeds.includes(value)) speed = value;
};
$('start').onclick = startRain;
$('stop').onclick = () => stopRain();
$('emergency').onclick = () => stopRain(true);
$('ack').onclick = inspect;
$('reset').onclick = resetModel;
$('componentSelect').onchange = event => selectComponent(Number(event.target.value));
$('focus').onclick = () => locateComponent(selected);
$('tour').onclick = beginTour;
$('startFullscreen').onclick = () => {
  if (document.fullscreenElement) {
    void leaveFullscreen();
    return;
  }
  if (!presentation.active) beginTour();
  void enterFullscreen();
};
document.addEventListener('fullscreenchange', () => {
  $('startFullscreen').textContent = document.fullscreenElement ? 'Leave fullscreen' : 'Fullscreen demo';
});
$('prevTour').onclick = () => { if (presentation.move(-1)) showTourStep(); };
$('nextTour').onclick = () => {
  if (presentation.move(1)) showTourStep();
  else exitTour();
};
$('pauseTour').onclick = togglePause;
$('restartTour').onclick = beginTour;
$('endTour').onclick = exitTour;
document.addEventListener('keydown', event => {
  if (!presentation.active || event.altKey || event.ctrlKey || event.metaKey || event.repeat
    || event.target.closest?.('input, select, canvas, [contenteditable]')) return;
  const action = {PageUp: 'prevTour', PageDown: 'nextTour', p: 'pauseTour', P: 'pauseTour'}[event.key];
  if (!action) return;
  event.preventDefault();
  $(action).click();
});

selectComponent(0, false);
if (renderer) renderer.selected = -1;
log('Model ready · reservoir charged');
update();
let lastFrame = performance.now();
let lastUI = lastFrame;
document.addEventListener('visibilitychange', () => { lastFrame = performance.now(); });
function frame(now) {
  if (!document.hidden) tick(s, simulationDelta((now - lastFrame) / 1000, speed, presentation.paused));
  lastFrame = now;
  if (renderer && !$('viewport').hidden) renderer.render(s.time, now);
  // Publish phase changes immediately. The telemetry readout can update at a lower rate.
  if (now - lastUI >= 100 || s.phase !== lastPhase) {
    update();
    lastUI = now;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
