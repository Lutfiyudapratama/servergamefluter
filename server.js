const express = require("express");
const cors = require("cors");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const PORT = 3000;

// Middleware
app.use(cors({ origin: "*", methods: ["GET", "POST"] }));
app.use(express.json());

// Server & Socket.IO
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

// ==================== DATA ROOM ====================
const DEFAULT_ROOM_ID = "room_default_123";
let rooms = [];
const colors = ["red", "blue", "green", "yellow", "purple"];

// ==================== JOIN ROOM ====================
app.post("/join", (req, res) => {
  let { playerId, username } = req.body;
  if (!username) return res.status(400).json({ message: "Username required" });
  if (!playerId) playerId = "player_" + Date.now();

  let room = rooms.find(r => r.id === DEFAULT_ROOM_ID);
  if (!room) {
    room = { id: DEFAULT_ROOM_ID, status: "waiting", host: playerId, players: [] };
    rooms.push(room);
  }

  // Set warna unik
  const usedColors = room.players.map(p => p.color);
  const color = colors.find(c => !usedColors.includes(c)) || "white";

  room.players.push({ id: playerId, username, color });

  res.json({
    playerId,
    roomId: room.id,
    isHost: room.host === playerId,
    room
  });

  // Broadcast update ke semua player
  io.to(DEFAULT_ROOM_ID).emit("room_update", {
    hostId: room.host,
    players: room.players
  });
});

// ==================== START GAME ====================
app.post("/start", (req, res) => {
  const { playerId } = req.body;
  const room = rooms.find(r => r.id === DEFAULT_ROOM_ID);
  if (!room) return res.status(404).json({ message: "Room not found" });
  if (room.host !== playerId) return res.status(403).json({ message: "Only host can start game" });

  room.status = "playing";

  // Broadcast ke semua player untuk masuk gameplay bersamaan
  io.to(DEFAULT_ROOM_ID).emit("game_started", {
    hostId: room.host,
    players: room.players
  });

  res.json({ message: "Game started", room });
});

// ==================== GET ROOM ====================
app.get("/room/:id", (req, res) => {
  const room = rooms.find(r => r.id === req.params.id);
  if (!room) return res.status(404).json({ message: "Room not found" });
  res.json(room);
});

// ==================== SOCKET.IO ====================
io.on("connection", socket => {
  console.log("Player connected:", socket.id);

  socket.on("join_room", () => {
    const room = rooms.find(r => r.id === DEFAULT_ROOM_ID);
    if (!room) return;

    socket.join(DEFAULT_ROOM_ID);

    io.to(DEFAULT_ROOM_ID).emit("room_update", {
      hostId: room.host,
      players: room.players
    });
  });

  socket.on("player_update", data => {
    socket.to(DEFAULT_ROOM_ID).emit("player_update", data);
  });

  socket.on("player_jump", data => {
    socket.to(DEFAULT_ROOM_ID).emit("player_jump", data);
  });

  socket.on("disconnect", () => {
    console.log("Player disconnected:", socket.id);
  });
});

// ==================== SERVE FLUTTER WEB ====================
const webBuildPath = path.join(__dirname, "build", "web");
app.use(express.static(webBuildPath));
app.use((req, res) => {
  res.sendFile(path.join(webBuildPath, "index.html"));
});

// ==================== START SERVER ====================
server.listen(PORT, "0.0.0.0", () => {
  console.log("=================================");
  console.log("SERVER RUNNING");
  console.log(`Local   : http://localhost:${PORT}`);
  console.log(`Network : http://192.168.1.9:${PORT}`);
  console.log("=================================");
});