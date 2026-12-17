// Merge saved messages by their permanent database ID. History and WebSocket
// deliveries can overlap or arrive in either order.
export function mergeMessages(first, second) {
  const byId = new Map();
  for (const message of [...first, ...second]) {
    if (!message._id) continue;
    byId.set(String(message._id), {...byId.get(String(message._id)), ...message});
  }
  return [...byId.values()].sort((a, b) =>
    (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0));
}

export function messagesForConversation(messages, ownId, selectedId) {
  if (!ownId || !selectedId) return [];
  return messages.filter(({sender, recipient}) =>
    (String(sender) === String(ownId) && String(recipient) === String(selectedId)) ||
    (String(sender) === String(selectedId) && String(recipient) === String(ownId))
  );
}
