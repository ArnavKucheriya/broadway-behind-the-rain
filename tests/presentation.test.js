import test from 'node:test';
import assert from 'node:assert/strict';
import {createPresentation, presentationSteps, simulationDelta, simulationSpeeds} from '../src/presentation.js';
import {acknowledge, createState, DESIGN, start, tick} from '../src/simulation.js';

test('the class demo follows seven scenes with manual navigation', () => {
  const tour = createPresentation();
  assert.deepEqual(presentationSteps.map(step => step.view), [
    'stage', 'stage', 'engineering', 'blueprint', 'safety', 'safety', 'stage'
  ]);
  assert.equal(tour.move(1), false);
  tour.start();
  assert.equal(tour.move(-1), false);
  assert.equal(tour.index, 0);
  for (let i = 1; i < presentationSteps.length; i++) assert.equal(tour.move(1), true);
  assert.equal(tour.move(1), false);
  assert.equal(tour.move(-1), true);
  assert.equal(tour.index, presentationSteps.length - 2);
});

test('the model stays paused through scene changes and resumes on exit or restart', () => {
  const tour = createPresentation();
  tour.start();
  tour.togglePause();
  assert.equal(tour.paused, true);
  tour.move(1);
  assert.equal(tour.paused, true);
  tour.togglePause();
  assert.equal(tour.paused, false);
  tour.togglePause();
  tour.exit();
  assert.equal(tour.paused, false);
  assert.equal(tour.active, false);
  tour.togglePause();
  assert.equal(tour.paused, false);
  tour.start();
  assert.equal(tour.index, 0);
  tour.togglePause();
  tour.start();
  assert.equal(tour.index, 0);
  assert.equal(tour.paused, false);
});

test('simulation speed defaults to 1× and stops advancing while the model is paused', () => {
  assert.equal(simulationDelta(.1), .1);
  for (const speed of simulationSpeeds) assert.equal(simulationDelta(.1, speed), .1 * speed);
  assert.equal(simulationDelta(.1, 10), .1);
  assert.equal(simulationDelta(.1, 5, true), 0);
  assert.equal(simulationDelta(1, 1), 1);
  assert.equal(simulationDelta(-1), 0);
  assert.equal(simulationDelta(NaN), 0);
});

test('walking back through the safety steps leaves a real blocked-drain trip latched', () => {
  const tour = createPresentation();
  const state = createState();
  tour.start();
  for (let i = 0; i < 4; i++) tour.move(1);
  assert.equal(state.running, false);
  assert.equal(state.blocked, false);
  start(state);
  state.blocked = true;
  for (let i = 0; i < 70; i++) tick(state, simulationDelta(.1));
  assert.ok(state.water > 0 && state.water < DESIGN.tripWater);
  assert.equal(state.returned, 0);
  assert.ok(state.tank < DESIGN.initial);
  tour.togglePause();
  for (let i = 0; i < 30; i++) tick(state, simulationDelta(.1, 1, tour.paused));
  assert.equal(state.phase, 'rain');
  tour.togglePause();
  for (let i = 0; i < 20; i++) tick(state, simulationDelta(.1, 1, tour.paused));
  assert.equal(state.phase, 'fault');
  assert.equal(state.reason, 'High stage-water interlock');
  assert.equal(state.flow, 0);
  tour.move(1);
  tour.move(-1);
  assert.equal(state.blocked, true);
  assert.equal(state.latched, true);
  assert.equal(acknowledge(state), false);
  state.blocked = false;
  assert.equal(acknowledge(state), false);
  tick(state, 5);
  assert.equal(state.phase, 'fault');
  assert.equal(acknowledge(state), true);
  assert.equal(state.phase, 'ready');
});
