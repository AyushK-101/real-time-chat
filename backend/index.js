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
const frontendDirectory = path.join(__dirname, '..', 'frontend', 'dist');
const jwtCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: process.env.CLIENT_URL ? 'none' : 'lax',
};
const uploadsDirectory = path.join(__dirname, 'uploads');
// User-supplied files must download rather than execute on the chat app's origin.
app.use('/uploads', express.static(uploadsDirectory, {
  setHeaders: (res) => {
    res.setHeader('Content-Disposition', 'attachment');
    res.setHeader('X-Content-Type-Options', 'nosniff');
  },
}));
app.use(express.json());
app.use(cookieParser());
app.use(cors({
  credentials: true,
  origin: process.env.CLIENT_URL || false,
}));

async function getUserDataFromRequest(req) {
  return new Promise((resolve, reject) => {
    const token = req.cookies?.token;
    if (token) {
      jwt.verify(token, jwtSecret, {}, (err, userData) => {
        if (err) return reject(err);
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
  let userData;
  try {
    userData = await getUserDataFromRequest(req);
  } catch {
    return res.status(401).json('Invalid or missing token');
  }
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
      if (err) return res.status(401).json('Invalid token');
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
        res.cookie('token', token, jwtCookieOptions).json({
          id: foundUser._id,
        });
      });
    } else {
      res.status(401).json('Incorrect username or password');
    }
  } else {
    res.status(401).json('Incorrect username or password');
  }
});

app.post('/logout', (req,res) => {
  res.clearCookie('token', jwtCookieOptions).json('ok');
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
      res.cookie('token', token, jwtCookieOptions).status(201).json({
        id: createdUser._id,
      });
    });
  } catch(err) {
    if (err) throw err;
    res.status(500).json('Error registering user');
  }
 }
});

// A production Vite build is served by the same server as REST and WebSockets.
// Local development can still start the frontend separately.
app.use(express.static(frontendDirectory));
const server = http.createServer(app);

const wss = new ws.WebSocketServer({server});
wss.on('connection', (connection, req) => {
  // Require a valid authentication cookie before accepting chat traffic.
  const allowedOrigin = process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL;
  if (allowedOrigin && req.headers.origin !== allowedOrigin) {
    connection.close(1008, 'Origin not allowed');
    return;
  }
  const tokenCookie = req.headers.cookie?.split(';').map(value => value.trim())
    .find(value => value.startsWith('token='));
  try {
    const {userId, username} = jwt.verify(tokenCookie?.slice(6), jwtSecret);
    connection.userId = userId;
    connection.username = username;
  } catch {
    connection.close(1008, 'Authentication required');
    return;
  }


  function notifyAboutOnlinePeople() {
    [...wss.clients].filter(client => client.readyState === ws.OPEN && client.userId).forEach(client => {
      client.send(JSON.stringify({
        online: [...wss.clients].filter(c => c.readyState === ws.OPEN && c.userId).map(c => ({userId:c.userId,username:c.username})),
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
  connection.on('close', () => {
    clearInterval(connection.timer);
    clearTimeout(connection.deathTimer);
    notifyAboutOnlinePeople();
  });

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
    server.listen(process.env.PORT || 4040, '0.0.0.0', () => {
      server.removeListener('error', reject);
      console.log('Connected to MongoDB; server listening');
      resolve();
    });
  }),
}).catch(err => {
  console.error('Server startup failed:', err.message);
  process.exit(1);
});
