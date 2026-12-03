export const presentationSteps = [
  {
    view: 'stage', title: 'The theatrical illusion',
    description: 'Inspired by Singin’ in the Rain, the street set, performer and lighting bring a 1920s Hollywood rain scene to life.'
  },
  {
    view: 'stage', title: 'Creating rainfall',
    description: 'The stage manager coordinates rain with choreography and lighting. At 65% intensity, the overhead nozzles deliver a conceptual 260 L/min.'
  },
  {
    view: 'engineering', title: 'Behind the curtain', component: 4,
    description: 'The deck and drains feed a waterproof tray and recovery reservoir. Pumping, filtration and conditioning prepare the water for reuse.'
  },
  {
    view: 'blueprint', title: 'The closed-loop water system',
    description: 'Recovery reduces makeup-water demand. At the default setting, 480 L/min of available drainage capacity handles the 260 L/min rain supply.'
  },
  {
    view: 'safety', title: 'What happens when something fails?', component: 8,
    description: 'A blocked drain stops return flow. At 35 L of stage water, the interlock cuts the rain supply and latches the alarm.'
  },
  {
    view: 'safety', title: 'Backstage recovery',
    description: 'Once the crew clears the drain, water returns to the reservoir. An inspection and reset authorize the next cue.'
  },
  {
    view: 'stage', title: 'Engineering serves the art',
    description: 'Scenery, lighting, choreography and engineering make the effect repeatable. The model’s dimensions, capacities and thresholds are educational assumptions.'
  }
];

export function createPresentation() {
  let index = -1;
  let paused = false;

  return {
    get index() { return index; },
    get active() { return index >= 0; },
    get paused() { return paused; },
    start() {
      index = 0;
      paused = false;
    },
    move(offset) {
      if (index < 0) return false;
      const next = index + offset;
      if (next < 0 || next >= presentationSteps.length) return false;
      index = next;
      return true;
    },
    togglePause() {
      if (index >= 0) paused = !paused;
    },
    exit() {
      index = -1;
      paused = false;
    }
  };
}

export const simulationSpeeds = Object.freeze([0.5, 1, 2, 5]);

export function simulationDelta(seconds, speed = 1, paused = false) {
  if (paused || !Number.isFinite(seconds) || seconds <= 0) return 0;
  return seconds * (simulationSpeeds.includes(speed) ? speed : 1);
}
