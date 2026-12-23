/*
 * HiBlow linear air pumps for the SludgeHammer Design Calculator (built in, read-only).
 * Source: HiBlow USA performance curve sheets and maximum continuous pressures from hiblow-usa.com, December 2026.
 *   max:   highest continuous operating pressure, kPa. A curve that ends sooner stops there.
 *   rated: HiBlow's rating as [kPa, L/min], where the sheet gives one.
 *   pts:   60 Hz curve as [kPa, L/min] from low to high pressure. The points were read from the published
 *          graph, and straight lines between them stay within 0.5 L/min of it.
 * The alarm models (HP-60A, HP-80A, HP-150A, HP-200A) have the same curves as the models without an alarm.
 * NS-30 is left out. The L/min and CFM scales on its sheet don't agree.
 */
(function (root) {
  'use strict';
  const BLOWERS = [
    { id: 'HP-20', max: 15, rated: [9.8, 20], pts: [[3, 28.4], [15, 14.1]] },
    { id: 'HP-40', max: 20, rated: [12.8, 40], pts: [[8.3, 50.1], [20, 32.9]] },
    { id: 'HP-60', max: 25, rated: [14.7, 60], pts: [[5.1, 82.1], [15.1, 61.7], [25, 41.1]] },
    { id: 'HP-80', max: 25, rated: [14.7, 80], pts: [[5, 99.8], [11.6, 86], [19.9, 66.3], [25, 55.1]] },
    { id: 'HP-100', max: 25, rated: [17.7, 100], pts: [[3.8, 116.5], [5, 115.7], [9.1, 110.8], [13.5, 103.7], [16.1, 98.6], [25, 77.5]] },
    { id: 'HP-100LL', max: 30, rated: [17.7, 100], pts: [[5, 113], [9.9, 104.6], [17.1, 94], [19.2, 90.3], [22.7, 82.5], [24.9, 76.9], [27.6, 68.6], [30, 60.2]] },
    { id: 'HP-120', max: 25, rated: [17.7, 120], pts: [[5, 136.7], [10.2, 130], [16.5, 118.3], [19, 112.3], [25, 96.8]] },
    { id: 'HP-120LL', max: 30, rated: [17.7, 120], pts: [[5, 132.6], [9.7, 125.6], [16.6, 117.1], [19.5, 112.6], [22.7, 105.9], [24.9, 100.5], [27.5, 93.1], [30, 84.6]] },
    { id: 'HP-150', max: 30, rated: [20, 150], pts: [[7.6, 176.2], [14.7, 163.2], [20.8, 150], [25.3, 137.9], [30, 122.2]] },
    { id: 'HP-200', max: 30, rated: [20, 200], pts: [[9.6, 198.3], [18.6, 189.1], [22.4, 183.9], [25.7, 177.3], [30, 165.1]] },
    { id: 'XP-40', max: 20, rated: [12.8, 40], pts: [[0.5, 72.3], [3.1, 67.5], [4.5, 64.2], [7.1, 57.5], [10.1, 48.7], [13.4, 38.3], [18.3, 20.4], [20, 14.6]] },
    { id: 'XP-60', max: 23, rated: [14.7, 60], pts: [[0.6, 90.7], [9.9, 68.3], [14.6, 55.9], [19.8, 43], [23, 34.2]] },
    { id: 'XP-80', max: 27, rated: [14.7, 80], pts: [[1.9, 106], [4.8, 97.1], [9.8, 88.6], [14.6, 76.2], [19.9, 62.3], [24.7, 46.4], [27, 43.8]] },
    { id: 'DUO-60', max: 20, rated: [14.7, 60], pts: [[4.2, 103.3], [8.4, 83.8], [10.4, 75.6], [11.6, 72], [14.7, 64.3], [20, 48.1]] },
    { id: 'DUO-80', max: 25, rated: [14.7, 80], pts: [[1.8, 117.3], [11, 90.5], [18.6, 69.7], [21, 61.9], [25, 47.8]] },
    { id: 'WG-2', max: 20, pts: [[5, 58], [10, 47.9], [12.8, 41], [14.7, 36.3], [20, 20.4]] },
    { id: 'WG-3', max: 25, pts: [[5, 79.1], [12.8, 63.3], [14.7, 59], [20, 45.8], [23.4, 35.7], [25, 29.9]] },
    { id: 'WG-4', max: 29, pts: [[5, 95], [12.8, 80.2], [20.1, 64.8], [23.5, 55.8], [27.5, 44.7], [29, 39.8]] },
    { id: 'KP-4020', max: 26.7, pts: [[0.4, 36.4], [5, 29.4], [10, 24.1], [14.4, 18.7], [20, 9.9], [26.7, 0.6]] },
    { id: 'KP-5030', max: 32.7, pts: [[0.6, 44.8], [5, 39], [10, 31.9], [16.5, 24], [32.7, 0.7]] },
    { id: 'KP-6035', max: 37.7, pts: [[0.7, 50.2], [10, 38.2], [16.9, 29.7], [21.2, 23.6], [29.5, 10.8], [37.7, 0.7]] },
    { id: 'VP-4020', max: 26, pts: [[0.5, 44.6], [10, 29], [19.5, 11.8], [26, 1.6]] },
    { id: 'VP-5030', max: 32, pts: [[0.7, 54.5], [7.7, 42.4], [20.6, 18.4], [25.2, 11.3], [32, 1.6]] },
    { id: 'VP-6035', max: 37.6, pts: [[0.9, 60.5], [9.2, 47.3], [19.7, 28.4], [24.1, 21], [29.1, 13.4], [37.6, 1.6]] },
    { id: 'VP-7045', max: 25, pts: [[0.7, 62], [3.9, 58.4], [6, 55.4], [10.2, 48.2], [15.4, 38.8], [25, 23.2]] },
    { id: 'C-5BN', max: 19.5, pts: [[1.6, 9.4], [11.1, 4.4], [19.5, 0.5]] },
    { id: 'CD-8', max: 20, rated: [10, 10], pts: [[5, 13.4], [11.2, 9.2], [20, 5.2]] },
  ];

  // Airflow in L/min at a pressure in kPa. Below the first point it holds that point's airflow, which is lower than
  // the real one. Above the maximum pressure there is no answer (NaN).
  function blowerFlow(b, kPa) {
    const p = b.pts;
    if (!(kPa <= b.max + 1e-9)) return NaN;
    if (kPa <= p[0][0]) return p[0][1];
    for (let i = 1; i < p.length; i++) {
      const [x0, y0] = p[i - 1], [x1, y1] = p[i];
      if (kPa <= x1 + 1e-9) return y0 + ((y1 - y0) * (kPa - x0)) / (x1 - x0);
    }
    return NaN;
  }

  root.HiBlow = { BLOWERS, blowerFlow };
})(typeof self !== 'undefined' ? self : this);
