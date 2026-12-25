// Run from frontend: node --test tests/acceleration-stats.test.cjs
// Isolated component logic tests; Angular rendering and real HTTP are not exercised.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname, '../src/app/components/acceleration/acceleration-stats/acceleration-stats.component.ts'), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, experimentalDecorators: true } }).outputText;
const exportsObject = {};
const stubRequire = (name) => {
  if (name === '@angular/core') return { Component: () => () => {}, Input: () => () => {}, ChangeDetectionStrategy: { OnPush: 0 } };
  throw new Error(`Unexpected runtime import: ${name}`);
};
new Function('require', 'exports', js)(stubRequire, exportsObject);
const { AccelerationStatsComponent } = exportsObject;
function setup() {
  const calls = [];
  const response = {};
  const component = new AccelerationStatsComponent({ getAccelerationStats$: (params) => { calls.push(params); return response; } });
  return { component, calls, response };
}
test('annual defaults before lifecycle', () => {
  const { component } = setup();
  assert.equal(component.timespan, '1y');
  assert.equal(component.blocksInPeriod, 52560);
});
test('annual initialisation forwards timeframe', () => {
  const { component, calls, response } = setup();
  component.ngOnInit();
  assert.equal(component.blocksInPeriod, 52560);
  assert.deepEqual(calls, [{ timeframe: '1y' }]);
  assert.equal(component.accelerationStats$, response);
});
for (const [period, expected] of [['24h', 144], ['1m', 4392], ['1y', 52560], ['all', Infinity]]) {
  test(`capacity and API argument: ${period}`, () => {
    const { component, calls } = setup();
    component.timespan = period;
    component.ngOnChanges();
    assert.equal(component.blocksInPeriod, expected);
    assert.deepEqual(calls, [{ timeframe: period }]);
  });
}
test('switching periods resets capacity including after all time', () => {
  const { component } = setup();
  for (const [period, expected] of [['all', Infinity], ['24h', 144], ['1m', 4392], ['1y', 52560]]) {
    component.timespan = period;
    component.ngOnChanges();
    assert.equal(component.blocksInPeriod, expected);
  }
});
test('annual percentage arithmetic matches template formula', () => {
  const { component } = setup();
  component.ngOnInit();
  const percent = (volume) => (volume / (1_000_000 * component.blocksInPeriod) * 100).toFixed(2);
  assert.equal(percent(525_600_000), '1.00');
  assert.equal(percent(0), '0.00');
});
