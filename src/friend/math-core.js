(function (root) {
  'use strict';

  /*
   * FriendMath — небольшая библиотека прикладной математики для прототипа.
   * Все денежные величины хранятся в целых копейках, чтобы избежать
   * накопления ошибок с плавающей точкой. Файл работает и как обычный
   * браузерный скрипт, и как CommonJS-модуль для тестов.
   */

  function isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function assertFiniteNumber(value, name) {
    if (!isFiniteNumber(value)) {
      throw new TypeError(name + ' must be a finite number');
    }
    return value;
  }

  function assertInteger(value, name, min) {
    if (!Number.isSafeInteger(value)) {
      throw new TypeError(name + ' must be a safe integer');
    }
    if (min !== undefined && value < min) {
      throw new RangeError(name + ' must be >= ' + min);
    }
    return value;
  }

  function assertObject(value, name) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new TypeError(name + ' must be an object');
    }
    return value;
  }

  // Рубли -> целые копейки. Округление обычное математическое.
  function kop(rubles) {
    assertFiniteNumber(rubles, 'rub');
    const result = Math.round(rubles * 100);
    if (!Number.isSafeInteger(result)) {
      throw new RangeError('rub is outside the safe kopeck range');
    }
    return result;
  }

  // Копейки -> рубли (число с точностью до двух знаков после запятой).
  function rub(kopecks) {
    assertInteger(kopecks, 'kopecks');
    return kopecks / 100;
  }

  function clamp(value, min, max) {
    assertFiniteNumber(value, 'value');
    assertFiniteNumber(min, 'min');
    assertFiniteNumber(max, 'max');
    if (min > max) {
      throw new RangeError('min must be <= max');
    }
    return Math.min(max, Math.max(min, value));
  }

  function compareIds(a, b) {
    const left = String(a);
    const right = String(b);
    if (left < right) return -1;
    if (left > right) return 1;
    return 0;
  }

  // Сравнение решений рюкзака: ценность выше, затем меньше предметов,
  // затем лексикографически меньший набор идентификаторов.
  function isBetterSolution(candidate, current) {
    if (candidate.valueKop !== current.valueKop) {
      return candidate.valueKop > current.valueKop;
    }
    if (candidate.ids.length !== current.ids.length) {
      return candidate.ids.length < current.ids.length;
    }
    for (let i = 0; i < candidate.ids.length; i += 1) {
      const order = compareIds(candidate.ids[i], current.ids[i]);
      if (order !== 0) return order < 0;
    }
    return false;
  }

  /*
   * 0/1 knapsack: максимизируем суммарную ценность при ограничении стоимости.
   * Детерминированный DP по вместимости. При равной ценности выбираем решение
   * с меньшим числом предметов, затем с лексикографически меньшими id.
   */
  function knapsack(items, capacityKop) {
    assertInteger(capacityKop, 'capacityKop', 0);
    if (!Array.isArray(items)) {
      throw new TypeError('items must be an array');
    }

    const dp = new Array(capacityKop + 1);
    for (let c = 0; c <= capacityKop; c += 1) {
      dp[c] = { valueKop: 0, costKop: 0, ids: [] };
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = assertObject(items[index], 'items[' + index + ']');
      if (item.id === undefined || item.id === null) {
        throw new TypeError('items[' + index + '].id is required');
      }
      const cost = assertInteger(item.costKop, 'items[' + index + '].costKop', 0);
      const value = assertInteger(item.valueKop, 'items[' + index + '].valueKop', 0);

      // Идём по вместимости вниз, чтобы каждый предмет использовался не более раза.
      for (let c = capacityKop; c >= cost; c -= 1) {
        const base = dp[c - cost];
        const ids = base.ids.concat([item.id]).sort(compareIds);
        const candidate = {
          valueKop: base.valueKop + value,
          costKop: base.costKop + cost,
          ids: ids
        };
        if (isBetterSolution(candidate, dp[c])) {
          dp[c] = candidate;
        }
      }
    }

    const best = dp[capacityKop];
    return {
      valueKop: best.valueKop,
      costKop: best.costKop,
      ids: best.ids.slice()
    };
  }

  /*
   * Бинарная MILP: максимизировать c*x при A*x <= b, x in {0,1}.
   * Ветвление и границы без внешнего LP-решателя: верхняя граница —
   * текущая ценность плюс сумма положительных коэффициентов оставшихся
   * переменных. Для отсечения недопустимых ветвей используется минимально
   * возможный вклад оставшихся переменных в каждое ограничение.
   */
  function milp01(c, A, b) {
    if (!Array.isArray(c)) {
      throw new TypeError('c must be an array');
    }
    const n = c.length;
    if (n > 16) {
      throw new RangeError('milp01 supports at most 16 variables');
    }
    if (!Array.isArray(A)) {
      throw new TypeError('A must be an array of constraint rows');
    }
    if (!Array.isArray(b)) {
      throw new TypeError('b must be an array');
    }
    if (A.length !== b.length) {
      throw new RangeError('A and b must have the same number of rows');
    }

    for (let i = 0; i < n; i += 1) {
      assertFiniteNumber(c[i], 'c[' + i + ']');
    }
    for (let r = 0; r < A.length; r += 1) {
      if (!Array.isArray(A[r])) {
        throw new TypeError('A[' + r + '] must be an array');
      }
      if (A[r].length !== n) {
        throw new RangeError('A[' + r + '] must have length ' + n);
      }
      for (let i = 0; i < n; i += 1) {
        assertFiniteNumber(A[r][i], 'A[' + r + '][' + i + ']');
      }
      assertFiniteNumber(b[r], 'b[' + r + ']');
    }

    // Префиксные суммы положительных коэффициентов — простая верхняя граница.
    const positiveSuffix = new Array(n + 1).fill(0);
    for (let i = n - 1; i >= 0; i -= 1) {
      positiveSuffix[i] = positiveSuffix[i + 1] + Math.max(0, c[i]);
    }

    const rows = A.length;
    const rowSums = new Array(rows).fill(0);
    const x = new Array(n).fill(0);
    let nodes = 0;
    let bestValue = null;
    let bestX = null;

    function dfs(index, value) {
      nodes += 1;

      // Проверка возможности добрать ограничения оставшимися переменными.
      for (let r = 0; r < rows; r += 1) {
        let minimumAdditional = 0;
        for (let j = index; j < n; j += 1) {
          if (A[r][j] < 0) minimumAdditional += A[r][j];
        }
        if (rowSums[r] + minimumAdditional > b[r]) {
          return;
        }
      }

      if (bestValue !== null && value + positiveSuffix[index] <= bestValue) {
        return;
      }

      if (index === n) {
        if (bestValue === null || value > bestValue) {
          bestValue = value;
          bestX = x.slice();
        }
        return;
      }

      // Сначала пробуем включить переменную — так быстрее находится хороший incumbent.
      for (let branch = 0; branch < 2; branch += 1) {
        const choice = branch === 0 ? 1 : 0;
        x[index] = choice;
        for (let r = 0; r < rows; r += 1) {
          rowSums[r] += A[r][index] * choice;
        }
        dfs(index + 1, value + c[index] * choice);
        for (let r = 0; r < rows; r += 1) {
          rowSums[r] -= A[r][index] * choice;
        }
      }
      x[index] = 0;
    }

    dfs(0, 0);

    if (bestValue === null) {
      return { feasible: false, value: null, x: null, nodes: nodes };
    }
    return { feasible: true, value: bestValue, x: bestX, nodes: nodes };
  }

  /*
   * Парето-фронт: точка доминируется, если есть другая точка с не большей
   * стоимостью и не меньшей ценностью (хотя бы одно неравенство строгое).
   * При одинаковой стоимости оставляем только лучшую ценность, при полном
   * совпадении — первую по порядку входа.
   */
  function paretoFront(points, costKey, valueKey) {
    const costField = costKey === undefined ? 'costKop' : costKey;
    const valueField = valueKey === undefined ? 'valueKop' : valueKey;
    if (!Array.isArray(points)) {
      throw new TypeError('points must be an array');
    }
    if (typeof costField !== 'string' || typeof valueField !== 'string') {
      throw new TypeError('costKey and valueKey must be strings');
    }

    const bestByCost = new Map();
    for (let i = 0; i < points.length; i += 1) {
      const point = assertObject(points[i], 'points[' + i + ']');
      const cost = assertFiniteNumber(point[costField], 'points[' + i + '].' + costField);
      const value = assertFiniteNumber(point[valueField], 'points[' + i + '].' + valueField);
      const previous = bestByCost.get(cost);
      if (!previous || value > previous.value) {
        bestByCost.set(cost, { value: value, index: i });
      }
    }

    const candidates = [];
    for (let i = 0; i < points.length; i += 1) {
      const point = points[i];
      const cost = point[costField];
      const value = point[valueField];
      const best = bestByCost.get(cost);
      if (best.index === i && best.value === value) {
        candidates.push(i);
      }
    }

    return candidates
      .filter(function (index) {
        const current = points[index];
        for (let j = 0; j < candidates.length; j += 1) {
          if (candidates[j] === index) continue;
          const other = points[candidates[j]];
          const noWorseCost = other[costField] <= current[costField];
          const noWorseValue = other[valueField] >= current[valueField];
          const strictlyBetter =
            other[costField] < current[costField] ||
            other[valueField] > current[valueField];
          if (noWorseCost && noWorseValue && strictlyBetter) {
            return false;
          }
        }
        return true;
      })
      .map(function (index) {
        return points[index];
      });
  }

  // mulberry32: компактный детерминированный PRNG с периодом 2^32.
  function seededRandom(seed) {
    assertFiniteNumber(seed, 'seed');
    let state = seed >>> 0;
    return function random() {
      state |= 0;
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function quantile(sorted, probability) {
    if (sorted.length === 0) return NaN;
    const position = (sorted.length - 1) * probability;
    const lower = Math.floor(position);
    const upper = Math.ceil(position);
    if (lower === upper) return sorted[lower];
    const fraction = position - lower;
    return sorted[lower] + (sorted[upper] - sorted[lower]) * fraction;
  }

  /*
   * Монте-Карло: fn(rng, index) должна вернуть конечное число.
   * Значения сортируются только для квантилей; исходный порядок сохраняется.
   */
  function monteCarlo(fn, trials, seed) {
    if (typeof fn !== 'function') {
      throw new TypeError('fn must be a function');
    }
    assertInteger(trials, 'trials', 1);
    if (trials > 200000) {
      throw new RangeError('trials must be <= 200000');
    }
    const rng = seededRandom(seed);
    const values = new Array(trials);
    let sum = 0;

    for (let i = 0; i < trials; i += 1) {
      const value = fn(rng, i);
      if (!isFiniteNumber(value)) {
        throw new TypeError('fn must return a finite number');
      }
      values[i] = value;
      sum += value;
    }

    const sorted = values.slice().sort(function (a, b) {
      return a - b;
    });

    return {
      mean: sum / trials,
      p05: quantile(sorted, 0.05),
      p50: quantile(sorted, 0.5),
      p95: quantile(sorted, 0.95),
      values: values
    };
  }

  /*
   * Social return on investment: ценность / затраты.
   * При нулевых затратах отношение не определено (null).
   */
  function sroi(valueKop, costKop) {
    assertInteger(valueKop, 'valueKop', 0);
    assertInteger(costKop, 'costKop', 0);
    return {
      ratio: costKop === 0 ? null : valueKop / costKop,
      valueKop: valueKop,
      costKop: costKop
    };
  }

  /*
   * Max-min справедливость с целыми копейками.
   *
   * Участвуют только группы с demandKop > 0. Базовое распределение
   * пропорционально спросу (water-filling до потолка demandKop), остаток
   * копеек отдаётся первым группам по порядку входа, у которых ещё есть
   * неудовлетворённый спрос. Поле weight принимается и проверяется ради
   * совместимости, но в этой упрощённой версии справедливость считается как
   * allocKop / demandKop без веса. Группы с нулевым спросом получают 0 и
   * satisfaction = 1 (потребность удовлетворена тривиально).
   */
  function maxMinFair(totalKop, groups) {
    assertInteger(totalKop, 'totalKop', 0);
    if (!Array.isArray(groups)) {
      throw new TypeError('groups must be an array');
    }

    const normalized = [];
    let sumDemand = 0;
    for (let i = 0; i < groups.length; i += 1) {
      const group = assertObject(groups[i], 'groups[' + i + ']');
      if (group.id === undefined || group.id === null) {
        throw new TypeError('groups[' + i + '].id is required');
      }
      const demand = assertInteger(group.demandKop, 'groups[' + i + '].demandKop', 0);
      let weight = 1;
      if (group.weight !== undefined) {
        if (!isFiniteNumber(group.weight) || group.weight <= 0) {
          throw new RangeError('groups[' + i + '].weight must be a positive finite number');
        }
        weight = group.weight;
      }
      sumDemand += demand;
      if (!Number.isSafeInteger(sumDemand)) {
        throw new RangeError('sum of demandKop is too large');
      }
      normalized.push({ id: group.id, demandKop: demand, weight: weight, allocKop: 0 });
    }

    const allZero = normalized.map(function (group) {
      return {
        id: group.id,
        allocKop: 0,
        satisfaction: group.demandKop === 0 ? 1 : 0
      };
    });

    if (sumDemand === 0) {
      return { allocations: allZero, minSatisfaction: 1, leftoverKop: totalKop };
    }

    if (totalKop >= sumDemand) {
      const allocations = normalized.map(function (group) {
        return {
          id: group.id,
          allocKop: group.demandKop,
          satisfaction: group.demandKop === 0 ? 1 : 1
        };
      });
      return {
        allocations: allocations,
        minSatisfaction: 1,
        leftoverKop: totalKop - sumDemand
      };
    }

    let assigned = 0;
    for (let i = 0; i < normalized.length; i += 1) {
      const group = normalized[i];
      if (group.demandKop === 0) continue;
      group.allocKop = Math.floor((group.demandKop * totalKop) / sumDemand);
      assigned += group.allocKop;
    }

    // Остаток меньше числа групп, но цикл оставляем устойчивым к округлению.
    let remainder = totalKop - assigned;
    while (remainder > 0) {
      let advanced = false;
      for (let i = 0; i < normalized.length && remainder > 0; i += 1) {
        const group = normalized[i];
        if (group.demandKop === 0) continue;
        if (group.allocKop < group.demandKop) {
          group.allocKop += 1;
          remainder -= 1;
          advanced = true;
        }
      }
      if (!advanced) break;
    }

    let minSatisfaction = 1;
    let hasPositive = false;
    const allocations = normalized.map(function (group) {
      const satisfaction =
        group.demandKop === 0 ? 1 : group.allocKop / group.demandKop;
      if (group.demandKop > 0) {
        if (!hasPositive || satisfaction < minSatisfaction) {
          minSatisfaction = satisfaction;
        }
        hasPositive = true;
      }
      return {
        id: group.id,
        allocKop: group.allocKop,
        satisfaction: satisfaction
      };
    });

    return {
      allocations: allocations,
      minSatisfaction: hasPositive ? minSatisfaction : 1,
      leftoverKop: remainder
    };
  }

  function tokenize(text) {
    const matches = text.toLowerCase().match(/[\p{L}\p{N}]+/gu);
    return matches || [];
  }

  function compareScores(a, b) {
    if (a.score !== b.score) return b.score - a.score;
    return compareIds(a.id, b.id);
  }

  /*
   * TF-IDF с косинусной нормализацией. Токенизация — Unicode-буквы и цифры,
   * поэтому русский и английский текст обрабатываются одинаково.
   * Возвращаем только документы с положительным сходством.
   */
  function tfidf(query, docs, limit) {
    if (typeof query !== 'string') {
      throw new TypeError('query must be a string');
    }
    if (!Array.isArray(docs)) {
      throw new TypeError('docs must be an array');
    }
    const maxResults = limit === undefined ? 5 : limit;
    assertInteger(maxResults, 'limit', 0);

    const prepared = docs.map(function (doc, index) {
      const item = assertObject(doc, 'docs[' + index + ']');
      if (item.id === undefined || item.id === null) {
        throw new TypeError('docs[' + index + '].id is required');
      }
      if (typeof item.text !== 'string') {
        throw new TypeError('docs[' + index + '].text must be a string');
      }
      const tokens = tokenize(item.text);
      const counts = new Map();
      for (let i = 0; i < tokens.length; i += 1) {
        const token = tokens[i];
        counts.set(token, (counts.get(token) || 0) + 1);
      }
      return { id: item.id, counts: counts, length: tokens.length };
    });

    if (maxResults === 0 || prepared.length === 0) return [];

    const documentFrequency = new Map();
    for (let i = 0; i < prepared.length; i += 1) {
      prepared[i].counts.forEach(function (_count, term) {
        documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
      });
    }

    const queryTerms = Array.from(new Set(tokenize(query)));
    if (queryTerms.length === 0) return [];

    const documentCount = prepared.length;
    function inverseDocumentFrequency(term) {
      const frequency = documentFrequency.get(term) || 0;
      return Math.log((documentCount + 1) / (frequency + 1)) + 1;
    }

    const queryWeights = queryTerms.map(function (term) {
      return inverseDocumentFrequency(term);
    });
    let queryNormSquared = 0;
    for (let i = 0; i < queryWeights.length; i += 1) {
      queryNormSquared += queryWeights[i] * queryWeights[i];
    }
    const queryNorm = Math.sqrt(queryNormSquared);

    const scored = [];
    for (let i = 0; i < prepared.length; i += 1) {
      const doc = prepared[i];
      if (doc.length === 0) continue;

      const weights = new Map();
      let documentNormSquared = 0;
      doc.counts.forEach(function (count, term) {
        const weight = (count / doc.length) * inverseDocumentFrequency(term);
        weights.set(term, weight);
        documentNormSquared += weight * weight;
      });
      if (documentNormSquared === 0) continue;

      let dotProduct = 0;
      for (let j = 0; j < queryTerms.length; j += 1) {
        const term = queryTerms[j];
        const weight = weights.get(term);
        if (weight !== undefined) {
          dotProduct += weight * queryWeights[j];
        }
      }

      if (dotProduct > 0) {
        scored.push({
          id: doc.id,
          score: dotProduct / (Math.sqrt(documentNormSquared) * queryNorm)
        });
      }
    }

    scored.sort(compareScores);
    return scored.slice(0, maxResults);
  }

  const api = {
    kop: kop,
    rub: rub,
    clamp: clamp,
    knapsack: knapsack,
    milp01: milp01,
    paretoFront: paretoFront,
    seededRandom: seededRandom,
    monteCarlo: monteCarlo,
    sroi: sroi,
    maxMinFair: maxMinFair,
    tfidf: tfidf
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FriendMath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
