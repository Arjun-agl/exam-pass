/* Pure logic: dates (IST), the plan, syllabus, streaks, carry-over, stats, quiz mistakes.
   No DOM here, so it can be tested on its own. */
(function (root) {
  'use strict';

  /* ---------- Dates (all in IST, Asia/Kolkata) ---------- */
  const TZ = 'Asia/Kolkata';
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
  function istDate(ts) { return fmt.format(new Date(ts == null ? Date.now() : ts)); }
  function toUTC(ds) { const [y, m, d] = ds.split('-').map(Number); return Date.UTC(y, m - 1, d); }
  function addDays(ds, n) { return new Date(toUTC(ds) + n * 864e5).toISOString().slice(0, 10); }
  function diffDays(a, b) { return Math.round((toUTC(b) - toUTC(a)) / 864e5); } // b minus a
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dow(ds) { return DOW[new Date(toUTC(ds)).getUTCDay()]; }
  function pretty(ds) { const [, m, d] = ds.split('-').map(Number); return dow(ds) + ' ' + d + ' ' + MON[m - 1]; }
  function short(ds) { const [, m, d] = ds.split('-').map(Number); return d + ' ' + MON[m - 1]; }

  function uid() {
    try { if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID(); } catch (e) {}
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  /* ---------- Plan ("!" = must-do) ---------- */
  const PLAN = {
    '2026-11-23': ['!NSAT 1 hr', 'Coordination revision'],
    '2026-11-24': ['!NSAT 1 hr', '!PE practical prep (2 h)', '!Coordination NCERT exercise', 'Vectors NCERT exercise', '3D Geometry NCERT (start)'],
    '2026-11-25': ['!NSAT 1 hr', '3D Geometry NCERT (finish)', 'Atoms NCERT exercise', 'Maths practical prep (1 h)'],
    '2026-11-26': ['!NSAT 1 hr', '!Physics practical prep (2 h)', 'Nuclei: learn from notes'],
    '2026-11-27': ['!NSAT 1 hr', '!Nuclei NCERT exercise', 'Dual Nature NCERT exercise'],
    '2026-11-28': ['!NSAT 1 hr', '!Semiconductors theory', 'Probability start', 'Maths revision: Relations & Functions + Inverse Trig'],
    '2026-11-29': ['!NSAT 1 hr', '!Semiconductors NCERT + logic gates', 'Probability', 'Maths revision: Matrices + Determinants'],
    '2026-11-30': ['!NSAT 1 hr', '!Probability NCERT', 'Biomolecules notes sections 1-8', 'Maths revision: Continuity & Differentiability'],
    '2026-12-01': ['!NSAT 1 hr', '!English practical prep', 'Biomolecules rest', 'd & f block NCERT', 'Maths revision: Application of Derivatives'],
    '2026-12-02': ['!NSAT 1 hr', '!English: writing formats + Flamingo/Vistas (3 h)', 'Physics revision Ch 1-3', 'Maths revision: Indefinite integrals'],
    '2026-12-03': ['!NSAT 1 hr', 'Physics revision Ch 4-7', 'Maths revision: Definite integrals'],
    '2026-12-04': ['!NSAT 1 hr', '!Physics sample paper 1 (timed 3 h)', 'Physics revision Ch 8-10', 'Maths revision: Application of Integrals'],
    '2026-12-05': ['!NSAT 1 hr', '!Modern Physics + Semiconductors revision', 'Fix Physics paper 1 mistakes', 'Maths revision: Differential Equations + LPP'],
    '2026-12-06': ['!NSAT 1 hr', '!Physics sample paper 2 (timed)', 'Physics formula sheets', 'Maths revision: Vectors + 3D', 'Sleep by 11 pm'],
    '2026-12-07': ['!Maths sample paper 1 (timed 3 h)', 'Organic reactions revision (2 h)', 'NSAT 30 min'],
    '2026-12-08': ['!Chem physical numericals', '!Chem inorganic: Coordination, d & f, Biomolecules', 'Chem sample paper', 'NSAT 30 min'],
    '2026-12-09': ['!Maths: paper 1 mistakes + formula sheet + Probability', 'NSAT 30 min'],
    '2026-12-10': ['PE revision (2 h)', 'NSAT 30 min'],
    '2026-12-11': ['!NSAT 1 hr']
  };
  for (let d = '2026-12-12'; d <= '2027-01-06'; d = addDays(d, 1)) PLAN[d] = ['!NSAT 2 hrs'];

  // A state with no `plan` uses the built-in plan above (the original user's). Everyone else gets an imported plan.
  function planSource(state) { return state && state.plan && state.plan.days ? state.plan : null; }
  function planFor(ds, state) {
    const p = planSource(state);
    const list = p ? (p.days[ds] || []) : (PLAN[ds] || []), prefix = p ? 'p' + p.rev + '-' : 'p-';
    return list.map((s, i) => ({ id: prefix + ds + '-' + i, text: s.replace(/^!/, ''), must: s[0] === '!', done: false }));
  }
  // Read a day without changing anything (plan days appear even before they are opened).
  function dayTasks(state, ds) { return state.days[ds] ? state.days[ds].tasks : planFor(ds, state); }
  // Make a day real in storage before changing it.
  function ensureDay(state, ds) { if (!state.days[ds]) state.days[ds] = { tasks: planFor(ds, state) }; return state.days[ds]; }
  function sortTasks(tasks) { return tasks.map((t, i) => [t, i]).sort((a, b) => (b[0].must - a[0].must) || (a[1] - b[1])).map(x => x[0]); }
  function findTask(state, ds, id) { return ensureDay(state, ds).tasks.find(t => t.id === id); }
  function toggleTask(state, ds, id) { const t = findTask(state, ds, id); if (t) t.done = !t.done; return t; }
  function addTask(state, ds, text, must) { const t = { id: uid(), text: text.trim(), must: !!must, done: false }; ensureDay(state, ds).tasks.push(t); return t; }
  function deleteTask(state, ds, id) {
    const day = ensureDay(state, ds); const t = day.tasks.find(x => x.id === id); if (!t) return;
    day.tasks = day.tasks.filter(x => x.id !== id);
    // Deleting a carried copy frees the original so it can be carried again.
    if (t.srcId && t.from && state.days[t.from]) { const o = state.days[t.from].tasks.find(x => x.id === t.srcId); if (o && o.copiedTo === ds) delete o.copiedTo; }
  }

  /* ---------- Streak, carry-over, stats ---------- */
  // The streak follows the goal exam's name (NSAT for the original user). No goal = no streak.
  function goalName(state) { return state && state.profile ? ((state.profile.goal && state.profile.goal.name) || '') : 'NSAT'; }
  function hasGoalDone(state, ds, kw) {
    if (!kw) return false;
    const re = new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    return dayTasks(state, ds).some(t => t.done && re.test(t.text));
  }
  function hasNsatDone(state, ds) { return hasGoalDone(state, ds, 'NSAT'); }
  function streak(state, today, kw) {
    if (kw === undefined) kw = goalName(state);
    let d = hasGoalDone(state, today, kw) ? today : addDays(today, -1), n = 0;
    while (n < 4000 && hasGoalDone(state, d, kw)) { n++; d = addDays(d, -1); }
    return n;
  }
  function allKnownDates(state) { const s = new Set(Object.keys(state.days)); const p = planSource(state); Object.keys(p ? p.days : PLAN).forEach(d => s.add(d)); return [...s].sort(); }
  function unfinishedBefore(state, today) {
    const out = [];
    for (const ds of allKnownDates(state)) { if (ds >= today) break; for (const t of dayTasks(state, ds)) if (!t.done && !t.copiedTo) out.push({ ds, t }); }
    return out;
  }
  function carryOver(state, today) {
    const list = unfinishedBefore(state, today), day = ensureDay(state, today);
    for (const { ds, t } of list) {
      const orig = findTask(state, ds, t.id); orig.copiedTo = today;
      day.tasks.push({ id: uid(), text: t.text, must: t.must, done: false, carried: true, from: ds, srcId: t.id });
    }
    return list.length;
  }
  function dayCounts(state, ds) { const t = dayTasks(state, ds); return { done: t.filter(x => x.done).length, total: t.length }; }
  function minutesOn(state, ds) { return state.sessions.filter(s => s.date === ds).reduce((a, s) => a + s.minutes, 0); }
  function lastNDays(state, today, n) { return Array.from({ length: n }, (_, i) => { const ds = addDays(today, i - n + 1); return { ds, min: minutesOn(state, ds) }; }); }
  function hm(min) { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? h + ' h ' + m + ' min' : m + ' min'; }
  function nextEvents(events, today, n) {
    return events.filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name))
      .slice(0, n || 3).map(e => Object.assign({}, e, { days: diffDays(today, e.date) }));
  }

  /* ---------- Syllabus ---------- */
  const SYLLABUS = [
    { subject: 'Physics', chapters: ['Electric Charges and Fields', 'Electrostatic Potential and Capacitance', 'Current Electricity', 'Moving Charges and Magnetism', 'Magnetism and Matter', 'Electromagnetic Induction', 'Alternating Current', 'Electromagnetic Waves', 'Ray Optics', 'Wave Optics', 'Dual Nature', 'Atoms', 'Nuclei', 'Semiconductors'] },
    { subject: 'Chemistry', chapters: ['Solutions', 'Electrochemistry', 'Chemical Kinetics', 'd and f Block', 'Coordination Compounds', 'Haloalkanes and Haloarenes', 'Alcohols, Phenols and Ethers', 'Aldehydes, Ketones and Carboxylic Acids', 'Amines', 'Biomolecules'] },
    { subject: 'Maths', chapters: ['Relations and Functions', 'Inverse Trigonometric Functions', 'Matrices', 'Determinants', 'Continuity and Differentiability', 'Application of Derivatives', 'Integrals', 'Application of Integrals', 'Differential Equations', 'Vectors', '3D Geometry', 'Linear Programming', 'Probability'] },
    { subject: 'Biology', chapters: ['Sexual Reproduction in Flowering Plants', 'Human Reproduction', 'Reproductive Health', 'Principles of Inheritance and Variation', 'Molecular Basis of Inheritance', 'Evolution', 'Human Health and Disease', 'Microbes in Human Welfare', 'Biotechnology: Principles and Processes', 'Biotechnology and its Applications', 'Organisms and Populations', 'Ecosystem', 'Biodiversity and Conservation'] }
  ];
  // Class 11 chapters: used by the Library only (the Syllabus tracker and Quiz are Class 12).
  const SYLLABUS11 = [
    { subject: 'Physics', chapters: ['Units and Measurements', 'Motion in a Straight Line', 'Motion in a Plane', 'Laws of Motion', 'Work, Energy and Power', 'System of Particles and Rotational Motion', 'Gravitation', 'Mechanical Properties of Solids', 'Mechanical Properties of Fluids', 'Thermal Properties of Matter', 'Thermodynamics', 'Kinetic Theory', 'Oscillations', 'Waves'] },
    { subject: 'Chemistry', chapters: ['Some Basic Concepts of Chemistry', 'Structure of Atom', 'Classification of Elements and Periodicity in Properties', 'Chemical Bonding and Molecular Structure', 'Thermodynamics', 'Equilibrium', 'Redox Reactions', 'Organic Chemistry: Basic Principles and Techniques', 'Hydrocarbons'] },
    { subject: 'Maths', chapters: ['Sets', 'Relations and Functions', 'Trigonometric Functions', 'Complex Numbers and Quadratic Equations', 'Linear Inequalities', 'Permutations and Combinations', 'Binomial Theorem', 'Sequences and Series', 'Straight Lines', 'Conic Sections', 'Introduction to 3D Geometry', 'Limits and Derivatives', 'Statistics', 'Probability'] },
    { subject: 'Biology', chapters: ['The Living World', 'Biological Classification', 'Plant Kingdom', 'Animal Kingdom', 'Morphology of Flowering Plants', 'Anatomy of Flowering Plants', 'Structural Organisation in Animals', 'Cell: The Unit of Life', 'Biomolecules', 'Cell Cycle and Cell Division', 'Photosynthesis in Higher Plants', 'Respiration in Plants', 'Plant Growth and Development', 'Breathing and Exchange of Gases', 'Body Fluids and Circulation', 'Excretory Products and their Elimination', 'Locomotion and Movement', 'Neural Control and Coordination', 'Chemical Coordination and Integration'] }
  ];
  const STREAMS = { PCM: ['Physics', 'Chemistry', 'Maths'], PCB: ['Physics', 'Chemistry', 'Biology'], PCMB: ['Physics', 'Chemistry', 'Maths', 'Biology'] };
  const EXTRAS = ['Physical Education', 'Computer Science', 'Informatics Practices', 'Hindi', 'Economics'];
  const GOALS = ['NSAT', 'JEE Main', 'NEET', 'CUET', 'MHT-CET'];
  function streamSubjects(state) { const p = state && state.profile; return STREAMS[(p && p.stream) || 'PCM'] || STREAMS.PCM; }
  function subjectGroups(state) { const subs = streamSubjects(state); return SYLLABUS.filter(g => subs.includes(g.subject)); }
  const chapId = (subject, name) => subject.toLowerCase() + ':' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  function blankSyllabus() { const s = {}; SYLLABUS.forEach(g => g.chapters.forEach(c => { s[chapId(g.subject, c)] = { l: false, n: false, r: false, note: '' }; })); return s; }
  // The original user's starting ticks (PCM). New users start blank.
  function defaultSyllabus() {
    const s = {}; const set = (subj, name, l, n, r) => { s[chapId(subj, name)] = { l: !!l, n: !!n, r: !!r, note: '' }; };
    SYLLABUS.filter(g => g.subject !== 'Biology').forEach(g => g.chapters.forEach(c => set(g.subject, c, 0, 0, 0)));
    const P = SYLLABUS[0].chapters, C = SYLLABUS[1].chapters, M = SYLLABUS[2].chapters;
    P.slice(0, 10).forEach(c => set('Physics', c, 1, 1, 0)); // NCERT Ch 1-10
    ['Moving Charges and Magnetism', 'Magnetism and Matter', 'Electromagnetic Induction', 'Ray Optics', 'Wave Optics'].forEach(c => set('Physics', c, 1, 1, 1));
    set('Physics', 'Atoms', 1, 0, 0);
    ['Solutions', 'Electrochemistry', 'Chemical Kinetics'].forEach(c => set('Chemistry', c, 1, 1, 0));
    set('Chemistry', 'Coordination Compounds', 1, 0, 0);
    C.slice(5, 9).forEach(c => set('Chemistry', c, 1, 0, 0)); // Haloalkanes to Amines
    M.slice(0, 9).forEach(c => set('Maths', c, 1, 1, 0));
    set('Maths', 'Linear Programming', 1, 1, 0);
    set('Maths', 'Vectors', 1, 0, 0); set('Maths', '3D Geometry', 1, 0, 0);
    return s;
  }
  function chapTicks(e) { return e ? (e.l ? 1 : 0) + (e.n ? 1 : 0) + (e.r ? 1 : 0) : 0; }
  function subjectProgress(state, group) {
    const ticks = group.chapters.reduce((a, c) => a + chapTicks(state.syllabus[chapId(group.subject, c)]), 0);
    return ticks / (group.chapters.length * 3);
  }

  /* ---------- Events, defaults ---------- */
  function defaultEvents() {
    return [
      ['PE practical', '2026-11-25'], ['Maths practical', '2026-11-26'], ['Physics practical', '2026-11-27'], ['English practical', '2026-12-01'],
      ['English exam', '2026-12-03'], ['Physics exam', '2026-12-07'], ['Chemistry exam', '2026-12-09'], ['Maths exam', '2026-12-10'],
      ['Physical Education exam', '2026-12-11'], ['NSAT', '2027-01-07']
    ].map(([name, date]) => ({ id: uid(), name, date }));
  }
  // The original user's setup: built-in plan (no `plan` field), PCM, NSAT goal, pre-ticked syllabus.
  const PRESET_PROFILE = { name: 'Arjun', stream: 'PCM', extra: 'Physical Education', goal: { name: 'NSAT', date: '2027-01-07' } };
  function presetState() {
    return { v: 1, profile: JSON.parse(JSON.stringify(PRESET_PROFILE)), events: defaultEvents(), days: {}, sessions: [], syllabus: defaultSyllabus(), quiz: { mistakes: {} }, timer: null, prefs: { focus: 25, brk: 5 }, updated: 0 };
  }
  // A brand-new person: no profile yet (the app asks first), an empty plan until they import one.
  function defaultState() {
    return { v: 1, profile: null, plan: { rev: 1, name: '', days: {} }, events: defaultEvents(), days: {}, sessions: [], syllabus: blankSyllabus(), quiz: { mistakes: {} }, timer: null, prefs: { focus: 25, brk: 5 }, updated: 0 };
  }
  // After first-time setup: keep only exam events that fit the stream and extra subject.
  function eventsForStream(events, stream, extra) {
    const subs = STREAMS[stream] || STREAMS.PCM;
    return events.filter(e => {
      const n = e.name.toLowerCase();
      if (/maths/.test(n)) return subs.includes('Maths');
      if (/\bpe\b|physical education/.test(n)) return extra === 'Physical Education';
      return true;
    });
  }

  // Save a profile and keep the exam list in step: the goal exam shows as a countdown event with its date,
  // and another goal's event (e.g. the original user's NSAT) is dropped. First-time setup also trims by stream.
  function applyProfile(state, d, firstTime) {
    const oldGoal = state.profile && state.profile.goal ? state.profile.goal.name : '';
    let ev = firstTime ? eventsForStream(state.events, d.stream, d.extra) : state.events.slice();
    const goalNames = GOALS.concat(oldGoal ? [oldGoal] : []);
    ev = ev.filter(e => !(goalNames.includes(e.name) && e.name !== d.goal.name));
    if (d.goal.name && d.goal.date) {
      const ex = ev.find(e => e.name === d.goal.name);
      if (ex) ex.date = d.goal.date; else ev.push({ id: uid(), name: d.goal.name, date: d.goal.date });
    }
    state.events = ev; state.profile = d;
  }

  /* ---------- Plans made for someone (plan codes) ---------- */
  const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  function checkPlan(p) {
    if (!p || typeof p !== 'object' || !p.days || typeof p.days !== 'object') return 'This plan code has no days in it.';
    for (const [d, list] of Object.entries(p.days)) {
      if (!isDate(d)) return 'A day in this plan has a bad date: ' + d;
      if (!Array.isArray(list) || list.length > 40 || list.some(t => typeof t !== 'string' || !t.replace(/^!/, '').trim() || t.length > 160)) return 'The tasks for ' + d + ' look wrong.';
    }
    if (p.events && (!Array.isArray(p.events) || p.events.some(e => !e || typeof e.name !== 'string' || !e.name.trim() || !isDate(e.date)))) return 'An exam date in this plan looks wrong.';
    if (p.goal && (typeof p.goal.name !== 'string' || (p.goal.date && !isDate(p.goal.date)))) return 'The goal exam in this plan looks wrong.';
    return null;
  }
  const b64enc = s => (typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64'));
  const b64dec = s => (typeof atob === 'function' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8'));
  function makePlanCode(p) { const err = checkPlan(p); if (err) throw new Error(err); return 'EPP1:' + b64enc(JSON.stringify(p)); }
  function readPlanCode(code) {
    const raw = String(code || '').trim().replace(/\s+/g, '');
    if (!raw.startsWith('EPP1:')) return { error: "That isn't a plan code. It starts with EPP1:" };
    let p; try { p = JSON.parse(b64dec(raw.slice(5))); } catch (e) { return { error: "Couldn't read that code. Copy the whole thing and try again." }; }
    const err = checkPlan(p); return err ? { error: err } : { plan: p };
  }
  // Swap in a new plan. Past days stay exactly as they were. From today on, plan tasks are replaced;
  // tasks the person added themselves and carried-over tasks are kept.
  function importPlan(state, p, today) {
    const rev = ((planSource(state) && state.plan.rev) || 0) + 1;
    state.plan = { rev, name: p.name || '', days: p.days, imported: today };
    for (const ds of Object.keys(state.days)) {
      if (ds < today) continue;
      const kept = state.days[ds].tasks.filter(t => !/^p\d*-\d{4}-/.test(t.id));
      state.days[ds].tasks = planFor(ds, state).concat(kept);
    }
    if (Array.isArray(p.events) && p.events.length) state.events = p.events.map(e => ({ id: uid(), name: e.name.trim(), date: e.date }));
    if (p.goal && state.profile) state.profile.goal = { name: p.goal.name || '', date: p.goal.date || '' };
  }
  // For one day the app split Ch 2 into "Electrostatic Potential" and "Capacitance". Merge any such save back into Ch 2.
  function migrate(s) {
    let changed = false;
    // Saves from before profiles existed belong to the original user: keep the built-in plan and NSAT.
    if (s && !('profile' in s)) { s.profile = JSON.parse(JSON.stringify(PRESET_PROFILE)); changed = true; }
    // The original user's profile was saved with a blank name for a while: fill it in.
    if (s && s.profile && !s.profile.name && !s.plan) { s.profile.name = PRESET_PROFILE.name; changed = true; }
    return migrateCh2(s) || changed;
  }
  function migrateCh2(s) {
    const ch2 = 'physics:electrostatic-potential-and-capacitance', parts = ['physics:electrostatic-potential', 'physics:capacitance'];
    if (!s || !s.syllabus || !parts.some(id => s.syllabus[id])) return false;
    const got = parts.map(id => s.syllabus[id]).filter(Boolean), cur = s.syllabus[ch2];
    const all = cur ? [cur, ...got] : got;
    const notes = [...new Set(all.map(e => (e.note || '').trim()).filter(Boolean))];
    s.syllabus[ch2] = { l: all.some(e => e.l), n: all.some(e => e.n), r: all.some(e => e.r), note: notes.join(' · ') };
    parts.forEach(id => delete s.syllabus[id]);
    return true;
  }
  function validState(s) { return s && typeof s === 'object' && Array.isArray(s.events) && s.days && typeof s.days === 'object' && Array.isArray(s.sessions) && s.syllabus && s.quiz; }

  /* ---------- Quiz ---------- */
  function qid(q) { let h = 2166136261; const s = q.chapter + '|' + q.q; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return 'q' + (h >>> 0).toString(36); }
  function recordAnswer(state, id, correct) {
    const m = state.quiz.mistakes;
    if (!correct) { m[id] = { right: 0 }; return; }
    if (m[id]) { m[id].right = (m[id].right || 0) + 1; if (m[id].right >= 2) delete m[id]; }
  }
  // Option shuffling. order[k] = index of the ORIGINAL option shown at position k.
  // Assertion-Reason and "fixed" questions keep A-B-C-D. The stored answer is never changed.
  function optionOrder(q, rand) {
    const order = [0, 1, 2, 3];
    if (!q || q.type === 'ar' || q.fixed) return order;
    const r = rand || Math.random;
    for (let i = 3; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    return order;
  }
  const isRight = (q, order, shownPos) => order[shownPos] === q.answer;
  const rightPosition = (q, order) => order.indexOf(q.answer);
  const validOrder = o => Array.isArray(o) && o.length === 4 && [...o].sort().join() === '0,1,2,3';
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  const api = { TZ, istDate, addDays, diffDays, pretty, short, dow, uid, PLAN, planFor, planSource, dayTasks, ensureDay, sortTasks, toggleTask, addTask, deleteTask,
    hasNsatDone, hasGoalDone, goalName, streak, unfinishedBefore, carryOver, dayCounts, minutesOn, lastNDays, hm, nextEvents,
    SYLLABUS, SYLLABUS11, STREAMS, EXTRAS, GOALS, streamSubjects, subjectGroups, chapId, defaultSyllabus, blankSyllabus, chapTicks, subjectProgress,
    defaultEvents, defaultState, presetState, eventsForStream, applyProfile, validState, migrate, checkPlan, makePlanCode, readPlanCode, importPlan, qid, recordAnswer, shuffle, optionOrder, isRight, rightPosition, validOrder };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Logic = api;
})(typeof window !== 'undefined' ? window : globalThis);
