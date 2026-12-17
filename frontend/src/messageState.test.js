import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mergeMessages, messagesForConversation} from './messageState.js';

const sent = {_id: '1', sender: 'reg', recipient: 'hul', text: '', file: 'file.png',
  createdAt: '2026-12-17T00:00:01Z'};
const reply = {_id: '2', sender: 'hul', recipient: 'reg', text: 'hello',
  createdAt: '2026-12-17T00:00:02Z'};

test('sender and recipient both see the saved file without a refresh', () => {
  const state = mergeMessages([], [sent]);
  assert.deepEqual(messagesForConversation(state, 'reg', 'hul'), [sent]);
  assert.deepEqual(messagesForConversation(state, 'hul', 'reg'), [sent]);
  assert.deepEqual(messagesForConversation(state, 'reg', 'other'), []);
});

test('stale history cannot remove a live message; duplicate IDs collapse', () => {
  const live = mergeMessages([], [reply, sent, sent]);
  const fromHistory = mergeMessages([sent], live);
  assert.deepEqual(fromHistory, [sent, reply]);
  assert.deepEqual(mergeMessages(fromHistory, [reply]), [sent, reply]);
});
