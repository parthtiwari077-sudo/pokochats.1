const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const fs = require('fs');

const app = express();
app.use(cors());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*", // Allow all origins for deployment
    methods: ["GET", "POST"]
  }
});

let messages = []; // Persistent storage
if (fs.existsSync('messages.json')) {
  try {
    messages = JSON.parse(fs.readFileSync('messages.json', 'utf-8'));
  } catch (err) {
    console.error('Error reading messages.json:', err);
  }
}
let users = {}; // Socket ID to Username mapping

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // Send past messages to the new user
  socket.emit('past_messages', messages);

  socket.on('join_chat', (username) => {
    users[socket.id] = username;
    io.emit('online_users', Object.values(users));
  });

  socket.on('send_message', (data) => {
    const message = {
      id: Date.now(),
      sender: data.sender,
      text: data.text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    messages.push(message);
    fs.writeFileSync('messages.json', JSON.stringify(messages, null, 2));
    io.emit('receive_message', message);
  });

  socket.on('typing', (username) => {
    socket.broadcast.emit('user_typing', username);
  });
  
  socket.on('stop_typing', () => {
    socket.broadcast.emit('user_stop_typing');
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
    delete users[socket.id];
    io.emit('online_users', Object.values(users));
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
