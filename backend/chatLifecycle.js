async function startAfterDatabase({connect, prepare, listen}) {
  await connect();
  await prepare();
  await listen();
}

function broadcastSavedMessage(clients, message, openState) {
  const sender = String(message.sender);
  const recipient = String(message.recipient);
  const payload = JSON.stringify({
    _id: String(message._id),
    sender,
    recipient,
    text: message.text || '',
    file: message.file || null,
    createdAt: message.createdAt,
  });
  for (const client of clients) {
    if (client.readyState === openState &&
        (String(client.userId) === sender || String(client.userId) === recipient)) {
      client.send(payload);
    }
  }
}

module.exports = {startAfterDatabase, broadcastSavedMessage};
