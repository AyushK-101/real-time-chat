const {test} = require('node:test');
const assert = require('node:assert/strict');
const {startAfterDatabase, broadcastSavedMessage} = require('./chatLifecycle');

test('listens only after the database and upload directory are ready', async () => {
  let connected;
  const ready = new Promise(resolve => { connected = resolve; });
  const calls = [];
  const startup = startAfterDatabase({
    connect: async () => { calls.push('connect'); await ready; },
    prepare: async () => { calls.push('prepare'); },
    listen: async () => { calls.push('listen'); }
  });
  assert.deepEqual(calls, ['connect']);
  connected();
  await startup;
  assert.deepEqual(calls, ['connect', 'prepare', 'listen']);
});

test('does not listen when MongoDB connection fails', async () => {
  let listening = false;
  await assert.rejects(startAfterDatabase({
    connect: async () => { throw new Error('database unavailable'); },
    prepare: async () => { assert.fail('should not prepare'); },
    listen: async () => { listening = true; }
  }), /database unavailable/);
  assert.equal(listening, false);
});

test('sends a persisted attachment exactly once to each open participant', () => {
  const client = (userId, readyState = 1) => ({userId, readyState, received: [],
    send(payload) { this.received.push(JSON.parse(payload)); }});
  const sender = client('reg'), recipient = client('hul'),
    other = client('other'), closed = client('reg', 3), secondTab = client('reg');
  const message = {_id: 'mongo-id', sender: 'reg', recipient: 'hul', text: '',
    file: 'file.png', createdAt: '2026-12-17T00:00:00Z'};
  broadcastSavedMessage([sender, recipient, other, closed, secondTab], message, 1);
  for (const target of [sender, recipient, secondTab]) assert.deepEqual(target.received, [message]);
  assert.deepEqual(other.received, []);
  assert.deepEqual(closed.received, []);
});
