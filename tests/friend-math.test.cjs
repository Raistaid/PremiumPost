'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  kop,
  rub,
  clamp,
  knapsack,
  milp01,
  paretoFront,
  seededRandom,
  monteCarlo,
  sroi,
  maxMinFair,
  tfidf
} = require('../src/friend/math-core.js');

function approx(actual, expected, epsilon) {
  const tolerance = epsilon === undefined ? 1e-9 : epsilon;
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected
  );
}

test('kop converts rubles to rounded integer kopecks', function () {
  assert.equal(kop(0), 0);
  assert.equal(kop(19.99), 1999);
  assert.equal(kop(1.005), 100); // 100.499999... in binary floating point
  assert.equal(kop(-1.5), -150);
  assert.equal(kop(123.456), 12346);
  assert.throws(function () { kop(NaN); }, TypeError);
  assert.throws(function () { kop(Infinity); }, TypeError);
  assert.throws(function () { kop('10'); }, TypeError);
});

test('rub converts integer kopecks to rubles', function () {
  assert.equal(rub(0), 0);
  assert.equal(rub(1999), 19.99);
  assert.equal(rub(12345), 123.45);
  assert.equal(rub(-150), -1.5);
  assert.throws(function () { rub(1.5); }, TypeError);
  assert.throws(function () { rub(NaN); }, TypeError);
});

test('clamp handles bounds and validates arguments', function () {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-1, 0, 10), 0);
  assert.equal(clamp(11, 0, 10), 10);
  assert.equal(clamp(-0.5, -1, 1), -0.5);
  assert.throws(function () { clamp(1, 2, 1); }, RangeError);
  assert.throws(function () { clamp(NaN, 0, 1); }, TypeError);
});

test('knapsack chooses the best combination under capacity', function () {
  const items = [
    { id: 'a', costKop: 300, valueKop: 500 },
    { id: 'b', costKop: 200, valueKop: 300 },
    { id: 'c', costKop: 100, valueKop: 150 }
  ];
  assert.deepEqual(knapsack(items, 500), {
    valueKop: 800,
    costKop: 500,
    ids: ['a', 'b']
  });
  assert.deepEqual(knapsack(items, 400), {
    valueKop: 650,
    costKop: 400,
    ids: ['a', 'c']
  });
});

test('knapsack does not reuse items and handles empty/zero-cost cases', function () {
  assert.deepEqual(
    knapsack([{ id: 'only', costKop: 100, valueKop: 100 }], 100),
    { valueKop: 100, costKop: 100, ids: ['only'] }
  );
  assert.deepEqual(
    knapsack([{ id: 'only', costKop: 100, valueKop: 100 }], 199),
    { valueKop: 100, costKop: 100, ids: ['only'] }
  );
  assert.deepEqual(knapsack([], 100), {
    valueKop: 0,
    costKop: 0,
    ids: []
  });
  assert.deepEqual(
    knapsack([{ id: 'free', costKop: 0, valueKop: 10 }], 0),
    { valueKop: 10, costKop: 0, ids: ['free'] }
  );
  assert.deepEqual(
    knapsack([{ id: 'too-big', costKop: 101, valueKop: 999 }], 100),
    { valueKop: 0, costKop: 0, ids: [] }
  );
});

test('knapsack breaks ties by fewer items and lexicographic ids', function () {
  assert.deepEqual(
    knapsack(
      [
        { id: 'b', costKop: 100, valueKop: 100 },
        { id: 'a', costKop: 100, valueKop: 100 }
      ],
      100
    ),
    { valueKop: 100, costKop: 100, ids: ['a'] }
  );
  assert.deepEqual(
    knapsack(
      [
        { id: 'x', costKop: 100, valueKop: 100 },
        { id: 'y', costKop: 100, valueKop: 50 },
        { id: 'z', costKop: 100, valueKop: 50 }
      ],
      100
    ),
    { valueKop: 100, costKop: 100, ids: ['x'] }
  );
});

test('knapsack validates money and capacity', function () {
  assert.throws(function () { knapsack([], -1); }, RangeError);
  assert.throws(function () { knapsack([], 1.5); }, TypeError);
  assert.throws(
    function () { knapsack([{ id: 'a', costKop: -1, valueKop: 1 }], 10); },
    RangeError
  );
  assert.throws(
    function () { knapsack([{ id: 'a', costKop: 1, valueKop: 1.5 }], 10); },
    TypeError
  );
  assert.throws(
    function () { knapsack([{ costKop: 1, valueKop: 1 }], 10); },
    TypeError
  );
});

test('milp01 solves a simple selection problem', function () {
  const result = milp01(
    [5, 3, 4],
    [[2, 3, 1]],
    [4]
  );
  assert.equal(result.feasible, true);
  assert.equal(result.value, 9);
  assert.deepEqual(result.x, [1, 0, 1]);
  assert.ok(result.nodes > 0);
});

test('milp01 enforces mutually exclusive constraints', function () {
  const result = milp01([1, 1], [[1, 1]], [1]);
  assert.equal(result.feasible, true);
  assert.equal(result.value, 1);
  assert.equal(result.x[0] + result.x[1], 1);
});

test('milp01 detects an infeasible row', function () {
  const result = milp01([1], [[1]], [-1]);
  assert.equal(result.feasible, false);
  assert.equal(result.value, null);
  assert.equal(result.x, null);
  assert.ok(result.nodes >= 1);
});

test('milp01 handles n=0', function () {
  assert.deepEqual(milp01([], [], []), {
    feasible: true,
    value: 0,
    x: [],
    nodes: 1
  });
  assert.deepEqual(milp01([], [[]], [-1]), {
    feasible: false,
    value: null,
    x: null,
    nodes: 1
  });
});

test('milp01 handles negative coefficients (lower-bound constraints)', function () {
  const result = milp01([2, 3], [[-1, -1]], [-1]);
  assert.equal(result.feasible, true);
  assert.equal(result.value, 5);
  assert.deepEqual(result.x, [1, 1]);
});

test('milp01 validates dimensions and size limit', function () {
  assert.throws(function () { milp01(new Array(17).fill(1), [], []); }, RangeError);
  assert.throws(function () { milp01([1, 2], [[1]], [1]); }, RangeError);
  assert.throws(function () { milp01([1], [[1]], []); }, RangeError);
  assert.throws(function () { milp01([1], [[1, 2]], [1]); }, RangeError);
  assert.throws(function () { milp01([NaN], [[1]], [1]); }, TypeError);
});

test('paretoFront removes dominated points and duplicate costs', function () {
  const points = [
    { costKop: 10, valueKop: 100 },
    { costKop: 20, valueKop: 80 },
    { costKop: 5, valueKop: 50 },
    { costKop: 10, valueKop: 90 },
    { costKop: 15, valueKop: 100 },
    { costKop: 20, valueKop: 120 },
    { costKop: 5, valueKop: 50 }
  ];
  assert.deepEqual(paretoFront(points), [
    { costKop: 10, valueKop: 100 },
    { costKop: 5, valueKop: 50 },
    { costKop: 20, valueKop: 120 }
  ]);
  assert.deepEqual(paretoFront([]), []);
});

test('paretoFront supports custom keys and preserves input order', function () {
  const points = [
    { c: 2, v: 3 },
    { c: 1, v: 1 },
    { c: 1, v: 4 }
  ];
  assert.deepEqual(paretoFront(points, 'c', 'v'), [{ c: 1, v: 4 }]);
  assert.throws(function () { paretoFront([{ costKop: 1 }], 'costKop', 'valueKop'); }, TypeError);
});

test('seededRandom is deterministic and stays in [0, 1)', function () {
  const first = seededRandom(42);
  const second = seededRandom(42);
  for (let i = 0; i < 100; i += 1) {
    const value = first();
    assert.equal(value, second());
    assert.ok(value >= 0 && value < 1);
  }
  const other = seededRandom(43);
  assert.notEqual(seededRandom(42)(), other());
  assert.throws(function () { seededRandom(NaN); }, TypeError);
});

test('monteCarlo computes deterministic quantiles and summary values', function () {
  const result = monteCarlo(function (_rng, index) { return index; }, 5, 123);
  assert.deepEqual(result.values, [0, 1, 2, 3, 4]);
  assert.equal(result.mean, 2);
  approx(result.p05, 0.2);
  assert.equal(result.p50, 2);
  approx(result.p95, 3.8);

  const again = monteCarlo(function (_rng, index) { return index; }, 5, 123);
  assert.deepEqual(again, result);
});

test('monteCarlo draws from the seeded generator', function () {
  const result = monteCarlo(function (rng) { return rng(); }, 2000, 7);
  assert.equal(result.values.length, 2000);
  assert.ok(result.mean > 0.4 && result.mean < 0.6);
  assert.ok(result.p05 < result.p50);
  assert.ok(result.p50 < result.p95);
  assert.ok(result.p05 >= 0 && result.p95 < 1);
});

test('monteCarlo validates trials, seed and callback output', function () {
  assert.throws(function () { monteCarlo(function () { return 1; }, 0, 1); }, RangeError);
  assert.throws(function () { monteCarlo(function () { return 1; }, 200001, 1); }, RangeError);
  assert.throws(function () { monteCarlo(function () { return 1; }, 1.5, 1); }, TypeError);
  assert.throws(function () { monteCarlo('nope', 1, 1); }, TypeError);
  assert.throws(function () { monteCarlo(function () { return 1; }, 1, NaN); }, TypeError);
  assert.throws(function () { monteCarlo(function () { return NaN; }, 1, 1); }, TypeError);
});

test('sroi computes the value-to-cost ratio', function () {
  assert.deepEqual(sroi(300, 100), { ratio: 3, valueKop: 300, costKop: 100 });
  assert.deepEqual(sroi(50, 200), { ratio: 0.25, valueKop: 50, costKop: 200 });
  assert.deepEqual(sroi(0, 0), { ratio: null, valueKop: 0, costKop: 0 });
  assert.equal(sroi(999, 0).ratio, null);
  assert.throws(function () { sroi(-1, 1); }, RangeError);
  assert.throws(function () { sroi(1, 1.5); }, TypeError);
  assert.throws(function () { sroi(NaN, 1); }, TypeError);
});

test('maxMinFair allocates proportionally and caps at demand', function () {
  assert.deepEqual(
    maxMinFair(1000, [
      { id: 'a', demandKop: 300 },
      { id: 'b', demandKop: 700 }
    ]),
    {
      allocations: [
        { id: 'a', allocKop: 300, satisfaction: 1 },
        { id: 'b', allocKop: 700, satisfaction: 1 }
      ],
      minSatisfaction: 1,
      leftoverKop: 0
    }
  );

  const capped = maxMinFair(1001, [
    { id: 'a', demandKop: 300 },
    { id: 'b', demandKop: 700 }
  ]);
  assert.deepEqual(capped.allocations, [
    { id: 'a', allocKop: 300, satisfaction: 1 },
    { id: 'b', allocKop: 700, satisfaction: 1 }
  ]);
  assert.equal(capped.minSatisfaction, 1);
  assert.equal(capped.leftoverKop, 1);
});

test('maxMinFair handles proportional integer remainders deterministically', function () {
  const result = maxMinFair(101, [
    { id: 'a', demandKop: 300 },
    { id: 'b', demandKop: 700 }
  ]);
  assert.deepEqual(result.allocations, [
    { id: 'a', allocKop: 31, satisfaction: 31 / 300 },
    { id: 'b', allocKop: 70, satisfaction: 0.1 }
  ]);
  assert.equal(result.minSatisfaction, 0.1);
  assert.equal(result.leftoverKop, 0);
});

test('maxMinFair handles zero demand, empty groups and zero total', function () {
  assert.deepEqual(
    maxMinFair(150, [
      { id: 'none', demandKop: 0 },
      { id: 'needy', demandKop: 100 }
    ]),
    {
      allocations: [
        { id: 'none', allocKop: 0, satisfaction: 1 },
        { id: 'needy', allocKop: 100, satisfaction: 1 }
      ],
      minSatisfaction: 1,
      leftoverKop: 50
    }
  );

  assert.deepEqual(maxMinFair(50, []), {
    allocations: [],
    minSatisfaction: 1,
    leftoverKop: 50
  });

  const zero = maxMinFair(0, [
    { id: 'a', demandKop: 100, weight: 2 },
    { id: 'b', demandKop: 200, weight: 1 }
  ]);
  assert.deepEqual(zero.allocations, [
    { id: 'a', allocKop: 0, satisfaction: 0 },
    { id: 'b', allocKop: 0, satisfaction: 0 }
  ]);
  assert.equal(zero.minSatisfaction, 0);
  assert.equal(zero.leftoverKop, 0);
});

test('maxMinFair validates total, demands and weights', function () {
  assert.throws(function () { maxMinFair(-1, []); }, RangeError);
  assert.throws(function () { maxMinFair(1.5, []); }, TypeError);
  assert.throws(
    function () { maxMinFair(10, [{ id: 'a', demandKop: -1 }]); },
    RangeError
  );
  assert.throws(
    function () { maxMinFair(10, [{ id: 'a', demandKop: 1, weight: 0 }]); },
    RangeError
  );
  assert.throws(
    function () { maxMinFair(10, [{ demandKop: 1 }]); },
    TypeError
  );
});

test('tfidf ranks documents and filters zero scores', function () {
  const docs = [
    { id: 'a', text: 'Кот ест рыбу' },
    { id: 'b', text: 'Собака ест мясо' },
    { id: 'c', text: 'Кот и собака' }
  ];

  assert.deepEqual(tfidf('кот', docs).map(function (item) { return item.id; }), ['a', 'c']);
  assert.deepEqual(tfidf('рыбу', docs).map(function (item) { return item.id; }), ['a']);
  assert.deepEqual(tfidf('нет такого', docs), []);

  const both = tfidf('кот собака', docs);
  assert.equal(both[0].id, 'c');
  assert.equal(both.length, 3);
});

test('tfidf tokenizes Unicode letters and digits and respects limit', function () {
  const docs = [
    { id: 'x', text: 'Привет, МИР! 42' },
    { id: 'y', text: 'Другой текст' },
    { id: 'z', text: 'Привет снова' }
  ];
  assert.deepEqual(tfidf('мир 42', docs).map(function (item) { return item.id; }), ['x']);
  assert.deepEqual(tfidf('привет', docs, 1).map(function (item) { return item.id; }), ['z']);
  assert.deepEqual(tfidf('привет', docs, 0), []);
  assert.deepEqual(tfidf('', docs), []);
  assert.deepEqual(tfidf('кот', []), []);
});

test('tfidf breaks equal scores by id', function () {
  const docs = [
    { id: 'b', text: 'alpha' },
    { id: 'a', text: 'alpha' }
  ];
  assert.deepEqual(tfidf('alpha', docs).map(function (item) { return item.id; }), ['a', 'b']);
});

test('tfidf validates inputs', function () {
  assert.throws(function () { tfidf(1, []); }, TypeError);
  assert.throws(function () { tfidf('x', 'nope'); }, TypeError);
  assert.throws(function () { tfidf('x', [{ id: 'a', text: 1 }]); }, TypeError);
  assert.throws(function () { tfidf('x', [{ text: 'a' }]); }, TypeError);
  assert.throws(function () { tfidf('x', [], -1); }, RangeError);
  assert.throws(function () { tfidf('x', [], 1.5); }, TypeError);
});

test('the exported API has every documented function', function () {
  [
    'kop',
    'rub',
    'clamp',
    'knapsack',
    'milp01',
    'paretoFront',
    'seededRandom',
    'monteCarlo',
    'sroi',
    'maxMinFair',
    'tfidf'
  ].forEach(function (name) {
    assert.equal(typeof require('../src/friend/math-core.js')[name], 'function');
  });
});
