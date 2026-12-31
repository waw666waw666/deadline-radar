// Deadline Radar — pure logic (browser + Node testable, no dependencies)
(function (root) {
  'use strict';
  var DAY = 86400000;

  function parseDate(s) {
    if (typeof s !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) return null;
    return d;
  }

  // risk 0..100: urgency (days left) weighted by grade weight & effort hours
  function riskScore(item, today) {
    var due = parseDate(item.due);
    if (!due || item.done) return 0;
    var days = Math.round((due - today) / DAY);
    var weight = Math.min(100, Math.max(0, +item.weight || 0)); // % of grade
    var hours = Math.min(200, Math.max(0, +item.hours || 0));   // estimated effort
    if (days < 0) return 100;
    var urgency = days === 0 ? 1 : Math.min(1, 7 / (days + 1)); // decays over ~a week
    var load = Math.min(1, hours / Math.max(1, (days + 1) * 4)); // >4h/day = overloaded
    var score = 100 * urgency * (0.45 + 0.35 * (weight / 100) + 0.20 * load);
    return Math.round(Math.min(100, score));
  }

  function band(score) {
    if (score >= 70) return 'critical';
    if (score >= 40) return 'high';
    if (score >= 15) return 'watch';
    return 'calm';
  }

  function rank(items, today) {
    return items.filter(function (i) { return !i.done; })
      .map(function (i) { return { item: i, score: riskScore(i, today) }; })
      .sort(function (a, b) { return b.score - a.score || String(a.item.due).localeCompare(String(b.item.due)); });
  }

  // Greedy daily plan: spread each item's hours over days until due, cap per day.
  function dailyPlan(items, today, capHours, horizonDays) {
    capHours = capHours || 6; horizonDays = horizonDays || 14;
    var plan = [];
    for (var d = 0; d < horizonDays; d++) {
      var date = new Date(today.getTime() + d * DAY);
      plan.push({ date: date, entries: [], total: 0 });
    }
    rank(items, today).forEach(function (r) {
      var due = parseDate(r.item.due);
      var left = Math.max(0, +r.item.hours || 0);
      var lastDay = Math.min(horizonDays - 1, Math.max(0, Math.round((due - today) / DAY)));
      for (var d = 0; d <= lastDay && left > 0; d++) {
        var room = capHours - plan[d].total;
        if (room <= 0) continue;
        var take = Math.min(room, left);
        plan[d].entries.push({ title: r.item.title, hours: Math.round(take * 10) / 10, score: r.score });
        plan[d].total = Math.round((plan[d].total + take) * 10) / 10;
        left = Math.round((left - take) * 10) / 10;
      }
      r.unscheduled = left;
    });
    return plan.filter(function (p) { return p.entries.length; });
  }

  function icsEscape(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function toICS(items) {
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Deadline Radar//EN'];
    items.filter(function (i) { return !i.done && parseDate(i.due); }).forEach(function (i, n) {
      var d = i.due.replace(/-/g, '');
      lines.push('BEGIN:VEVENT', 'UID:deadline-radar-' + n + '-' + d + '@local',
        'DTSTART;VALUE=DATE:' + d, 'SUMMARY:' + icsEscape(i.title) + ' due',
        'DESCRIPTION:' + icsEscape((i.course || '') + ' weight ' + (i.weight || 0) + '% est ' + (i.hours || 0) + 'h'),
        'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  var api = { parseDate: parseDate, riskScore: riskScore, band: band, rank: rank, dailyPlan: dailyPlan, toICS: toICS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DeadlineRadar = api;
})(typeof window !== 'undefined' ? window : globalThis);
