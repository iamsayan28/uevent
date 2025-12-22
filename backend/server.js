const express = require('express');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const cors = require('cors');
const http = require('http'); // Import HTTP
const { Server } = require('socket.io'); // Import Socket.io
const Message = require('./models/Message'); // <--- Add this
dotenv.config();
connectDB();

const app = express();

// CORS Config
app.use(cors());
app.use(express.json());

// Create HTTP Server
const server = http.createServer(app);

// Initialize Socket.io
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:8080", "http://localhost:8081", "https://uevent-frontend.onrender.com"], // Matches your Frontend Port
    methods: ["GET", "POST"],
  },
});

// Socket Logic
io.on("connection", (socket) => {
  console.log(`User Connected: ${socket.id}`);

  socket.on("join_event", (eventId) => {
    socket.join(eventId);
    console.log(`User ${socket.id} joined event: ${eventId}`);
  });

socket.on("send_message", async (data) => {
  try {
    // 1. Save to MongoDB
    const newMessage = new Message({
      eventId: data.room,
      sender: data.author,
      content: data.message,
      // timestamp is auto-created  
    });
    await newMessage.save();

    // 2. Broadcast to everyone (including sender, to be safe) in the room
    io.in(data.room).emit("receive_message", data); 

  } catch (error) {
    console.error("Error saving message:", error);
  }
});
  socket.on("disconnect", () => {
    console.log("User Disconnected", socket.id);
  });
});

// Routes
app.use('/api/users', require('./routes/user'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/events', require('./routes/events'));

app.get('/', (req, res) => {
  res.send('API is running...');
});

const PORT = process.env.PORT || 5000;

// IMPORTANT: Listen with 'server', not 'app'
server.listen(PORT, () =>
  console.log(`Server running on port ${PORT}`)
);