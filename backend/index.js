const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Message = require('./models/Message');
const ws = require('ws');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { randomUUID } = require('crypto');
const { startAfterDatabase, broadcastSavedMessage } = require('./chatLifecycle');

dotenv.config();


const jwtSecret = process.env.JWT_SECRET;
const bcryptSalt = bcrypt.genSaltSync(10);

const app = express();
const uploadsDirectory = path.join(__dirname, 'uploads');
app.use('/uploads', express.static(uploadsDirectory));
app.use(express.json());
app.use(cookieParser());
app.use(cors({
  credentials: true,
  origin: process.env.CLIENT_URL,
}));

async function getUserDataFromRequest(req) {
  return new Promise((resolve, reject) => {
    const token = req.cookies?.token;
    if (token) {
      jwt.verify(token, jwtSecret, {}, (err, userData) => {
        if (err) throw err;
        resolve(userData);
      });
    } else {
      reject('no token');
    }
  });

}

app.get('/test', (req,res) => {
  res.json('test ok');
});

app.get('/messages/:userId', async (req,res) => {
  const {userId} = req.params;
  const userData = await getUserDataFromRequest(req);
  const ourUserId = userData.userId;
  const messages = await Message.find({
    sender:{$in:[userId,ourUserId]},
    recipient:{$in:[userId,ourUserId]},
  }).sort({createdAt: 1});
  res.json(messages);
});

app.get('/people', async (req,res) => {
  const users = await User.find({}, {'_id':1,username:1});
  res.json(users);
});

app.get('/profile', (req,res) => {
  const token = req.cookies?.token;
  if (token) {
    jwt.verify(token, jwtSecret, {}, (err, userData) => {
      if (err) throw err;
      res.json(userData);
    });
  } else {
    res.status(401).json('no token');
  }
});

app.post('/login', async (req,res) => {
  const {username, password} = req.body;
  const foundUser = await User.findOne({username});
  if (foundUser) {
    const passOk = bcrypt.compareSync(password, foundUser.password);
    if (passOk) {
      jwt.sign({userId:foundUser._id,username}, jwtSecret, {}, (err, token) => {
        res.cookie('token', token, {sameSite:'none', secure:true}).json({
          id: foundUser._id,
        });
      });
    } else {
      res.status(401).json('Incorrect username or password');
    }
  }
});

app.post('/logout', (req,res) => {
  res.cookie('token', '', {sameSite:'none', secure:true}).json('ok');
});

app.post('/register', async (req,res) => {
  const {username,password} = req.body;

  const existingUser = await User.findOne({ username });
  if (existingUser) {
    res.status(400).json('User already exists');
  } else {
  try {
    const hashedPassword = bcrypt.hashSync(password, bcryptSalt);
    const createdUser = await User.create({
      username:username,
      password:hashedPassword,
    });
    jwt.sign({userId:createdUser._id,username}, jwtSecret, {}, (err, token) => {
      if (err) throw err;
      res.cookie('token', token, {sameSite:'none', secure:true}).status(201).json({
        id: createdUser._id,
      });
    });
  } catch(err) {
    if (err) throw err;
    res.status(500).json('Error registering user');
  }
 }
});

const server = http.createServer(app);

const wss = new ws.WebSocketServer({server});
wss.on('connection', (connection, req) => {

  function notifyAboutOnlinePeople() {
    [...wss.clients].forEach(client => {
      client.send(JSON.stringify({
        online: [...wss.clients].map(c => ({userId:c.userId,username:c.username})),
      }));
    });
  }

  connection.isAlive = true;

  connection.timer = setInterval(() => {
    connection.ping();
    connection.deathTimer = setTimeout(() => {
      connection.isAlive = false;
      clearInterval(connection.timer);
      connection.terminate();
      notifyAboutOnlinePeople();
      console.log('dead');
    }, 1000);
  }, 5000);

  connection.on('pong', () => {
    clearTimeout(connection.deathTimer);
  });

  // read username and id form the cookie for this connection
  const cookies = req.headers.cookie;
  if (cookies) {
    const tokenCookieString = cookies.split(';').find(str => str.startsWith('token='));
    if (tokenCookieString) {
      const token = tokenCookieString.split('=')[1];
      if (token) {
        jwt.verify(token, jwtSecret, {}, (err, userData) => {
          if (err) throw err;
          const {userId, username} = userData;
          connection.userId = userId;
          connection.username = username;
        });
      }
    }
  }

  connection.on('message', async (message) => {
    try {
      const {recipient, text, file} = JSON.parse(message.toString());
      if (!connection.userId || !recipient || (!text && !file)) return;

      let filename = null;
      if (file) {
        const extension = path.extname(file.name).replace(/[^.a-zA-Z0-9]/g, '');
        filename = randomUUID() + extension;
        const bufferData = Buffer.from(file.data.split(',')[1], 'base64');
        // Do not announce the attachment until the bytes are on disk.
        await fs.promises.writeFile(path.join(uploadsDirectory, filename), bufferData);
      }

      const messageDoc = await Message.create({
        sender: connection.userId,
        recipient,
        text,
        file: filename,
      });

      // One authoritative message with the database ID, sent once to every
      // connected device belonging to the sender or recipient.
      broadcastSavedMessage(wss.clients, messageDoc, ws.OPEN);
    } catch (err) {
      console.error('Error saving or delivering message:', err);
    }
  });

  // notify everyone about online people (when someone connects)
  notifyAboutOnlinePeople();
});

// Accept HTTP and WebSocket traffic only after MongoDB is ready.
startAfterDatabase({
  connect: () => mongoose.connect(process.env.MONGO_URL),
  prepare: () => fs.promises.mkdir(uploadsDirectory, {recursive: true}),
  listen: () => new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(process.env.PORT || 4040, () => {
      server.removeListener('error', reject);
      console.log('Connected to MongoDB; server listening');
      resolve();
    });
  }),
}).catch(err => {
  console.error('Server startup failed:', err.message);
  process.exit(1);
});
