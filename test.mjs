import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const DR = require('./app.js');
let pass = 0, fail = 0;
const eq = (name, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) { pass++; } else { fail++; console.log('FAIL', name, 'got', got, 'want', want); } };
const today = new Date(2027, 0, 10); // 2027-01-10 local

eq('parse valid', !!DR.parseDate('2027-01-18'), true);
eq('parse invalid day', DR.parseDate('2027-02-30'), null);
eq('parse garbage', DR.parseDate('soon'), null);
eq('overdue = 100', DR.riskScore({ due: '2027-01-09', weight: 10, hours: 2 }, today), 100);
eq('done = 0', DR.riskScore({ due: '2027-01-10', weight: 50, hours: 9, done: true }, today), 0);
const dueToday = DR.riskScore({ due: '2027-01-10', weight: 40, hours: 8 }, today);
const dueWeek = DR.riskScore({ due: '2027-01-17', weight: 40, hours: 8 }, today);
eq('due today critical', DR.band(dueToday), 'critical');
eq('sooner scores higher', dueToday > dueWeek, true);
eq('band calm', DR.band(5), 'calm');
const items = [
  { title: 'Essay', course: 'ENG', due: '2027-01-12', weight: 30, hours: 10 },
  { title: 'Quiz', course: 'MATH', due: '2027-01-11', weight: 5, hours: 2 },
  { title: 'Old', course: 'HIST', due: '2027-01-01', weight: 10, hours: 1, done: true },
];
eq('rank excludes done', DR.rank(items, today).length, 2);
const plan = DR.dailyPlan(items, today, 6, 14);
eq('plan respects cap', plan.every(p => p.total <= 6), true);
eq('plan schedules all hours', Math.round(plan.reduce((s, p) => s + p.total, 0)), 12);
const ics = DR.toICS([{ title: 'Lab, final; v2', course: 'CS', due: '2027-01-18', weight: 20, hours: 6 }]);
eq('ics has event', ics.includes('BEGIN:VEVENT') && ics.includes('DTSTART;VALUE=DATE:20270118'), true);
eq('ics escapes comma/semicolon', ics.includes('Lab\\, final\\; v2'), true);
console.log(`Deadline Radar tests: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
