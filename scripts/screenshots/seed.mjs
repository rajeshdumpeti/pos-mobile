#!/usr/bin/env node
/* global process, console, URL, fetch */
// RD-M0 seed for the "before" screenshots. NOT YET RUN against a real backend (see
// docs/design/before-screenshots.md). It signs in as a dedicated QA account on a LOCAL backend and
// makes sure that account has finished onboarding and holds the same fixed demo plan items, so
// before and after screenshots show the same content.
//
//   POS_QA_EMAIL=...  POS_QA_PASSWORD=...  [POS_API_URL=http://127.0.0.1:8000]  node scripts/screenshots/seed.mjs
//
// Safe by design: local hosts only, no account is created, nothing is deleted (the API has no
// delete), and every item uses a fixed Idempotency-Key per day, so running it twice changes nothing.
// It never prints the email, password or tokens.

const ZONE = 'America/New_York';
const base = (process.env.POS_API_URL ?? 'http://127.0.0.1:8000').replace(/\/$/, '');
const email = process.env.POS_QA_EMAIL;
const password = process.env.POS_QA_PASSWORD;

function fail(message) {
  console.error(`seed: ${message}`);
  process.exit(1);
}

const host = new URL(base).hostname;
if (
  !/^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(
    host,
  )
)
  fail('refusing to run against a non-local host.');
if (!email || !password) fail('set POS_QA_EMAIL and POS_QA_PASSWORD (a dedicated QA account).');

async function call(method, path, { token, body, headers = {}, expect = [200] } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const json = text ? JSON.parse(text) : undefined;
  if (!expect.includes(response.status)) {
    const where = (json?.details ?? [])
      .map((d) => (Array.isArray(d.loc) ? d.loc.join('.') : (d.field ?? '')))
      .filter(Boolean)
      .join(', ');
    fail(
      `${method} ${path} -> ${response.status} ${json?.code ?? ''}${where ? ` (${where})` : ''}`,
    );
  }
  return json;
}

function localDate(zone, offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

// The wall-clock time on a date in ZONE as an ISO string with that zone's own offset
// (for example 2026-12-04T09:00:00-05:00). The API rejects UTC "Z" times for a zone.
function instant(date, hour, minute) {
  const wall = `${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
  const probe = new Date(`${wall}Z`);
  const name = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, timeZoneName: 'longOffset' })
    .formatToParts(probe)
    .find((p) => p.type === 'timeZoneName').value; // "GMT-05:00"
  return `${wall}${name === 'GMT' ? '+00:00' : name.replace('GMT', '')}`;
}

const session = await call('POST', '/api/v1/auth/sessions', {
  body: { email, password },
  expect: [200],
});
const token = session.access_token;
if (!token) fail('sign-in did not return a session (is the email verified?).');

// 1. Onboarding: finish it with fixed choices when it is not finished.
let onboarding = await call('GET', '/api/v1/onboarding', { token });
if (onboarding.status !== 'completed') {
  onboarding = await call('PATCH', '/api/v1/onboarding', {
    token,
    body: {
      expected_version: onboarding.version,
      priority_life_areas: ['health', 'focus'],
      unit_system: 'metric',
      unit_system_confirmed: true,
      currency: 'USD',
      currency_confirmed: true,
    },
  });
  await call('PATCH', '/api/v1/onboarding', {
    token,
    body: {
      expected_version: onboarding.version,
      integration_preferences: Object.fromEntries(
        onboarding.configuration.integration_identifiers.map((k) => [k, 'deferred']),
      ),
      notification_preferences: Object.fromEntries(
        onboarding.configuration.notification_identifiers.map((k) => [k, 'deferred']),
      ),
    },
  }).then(async (latest) => {
    await call('POST', '/api/v1/onboarding/complete', {
      token,
      body: { expected_version: latest.version },
    });
  });
}

// 2. Time zone, so Today and Plan agree with the simulator.
await call('PUT', '/api/v1/account/timezone', { token, body: { timezone: ZONE } });

// 3. Fixed demo items. Same titles, order and times every run; keys are per day.
const today = localDate(ZONE);
const tomorrow = localDate(ZONE, 1);
const plan = [
  {
    n: 1,
    date: today,
    title: 'Morning walk',
    start: [7, 30],
    end: [8, 0],
    priority: false,
    done: true,
  },
  {
    n: 2,
    date: today,
    title: 'Draft the weekly plan',
    start: [9, 0],
    end: [10, 0],
    priority: true,
  },
  { n: 3, date: today, title: 'Call the dentist', start: [13, 30], priority: false },
  { n: 4, date: today, title: 'Read for twenty minutes', priority: false },
  { n: 5, date: today, title: 'Prepare tomorrow’s meeting notes', start: [18, 0], priority: true },
  { n: 6, date: tomorrow, title: 'Team check-in', start: [10, 0], end: [10, 30], priority: false },
  { n: 7, date: tomorrow, title: 'Grocery run', priority: false },
];
for (const item of plan) {
  const body = {
    title: item.title,
    scheduled_for_date: item.date,
    timezone: ZONE,
    scheduled_start_at: item.start ? instant(item.date, ...item.start) : null,
    scheduled_end_at: item.end ? instant(item.date, ...item.end) : null,
    is_priority: item.priority,
  };
  const created = await call('POST', '/api/v1/plan/items', {
    token,
    body,
    headers: { 'Idempotency-Key': `rd-seed-v1-${item.date}-${item.n}` },
    expect: [201],
  });
  if (item.done && !created.completed_at) {
    await call('POST', `/api/v1/plan/items/${created.id}/complete`, {
      token,
      body: { expected_version: created.version },
    });
  }
}

const dashboard = await call('GET', `/api/v1/today?timezone=${encodeURIComponent(ZONE)}`, {
  token,
});
console.log(
  `seed ok: ${today} has ${dashboard.score.denominator} items, ${dashboard.score.numerator} completed.`,
);
