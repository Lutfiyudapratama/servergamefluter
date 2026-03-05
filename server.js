const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = 3000;

app.use(cors({
  origin: "*", // bisa diakses dari laptop & HP
  methods: ["GET","POST"]
}));
app.use(express.json());

let rooms = [];
const colors = ["red", "blue", "green", "yellow", "purple"];

// ================= API =================

// JOIN
app.post("/join", (req, res) => {
  console.log("JOIN HIT:", req.body);

  let { playerId, username } = req.body;

  if (!username) {
    return res.status(400).json({ message: "Username required" });
  }

  if (!playerId) {
    playerId = "player_" + Date.now();
  }

  let room = rooms.find(
    r => r.status === "waiting" && r.players.length < 5
  );

  if (!room) {
    const newRoom = {
      id: "room_" + Date.now(),
      status: "waiting",
      host: playerId,
      players: []
    };

    newRoom.players.push({
      id: playerId,
      username,
      color: colors[0]
    });

    rooms.push(newRoom);

    return res.json({
      playerId,
      roomId: newRoom.id,
      isHost: true,
      room: newRoom
    });
  }

  const usedColors = room.players.map(p => p.color);
  const availableColor =
    colors.find(c => !usedColors.includes(c)) || "white";

  room.players.push({
    id: playerId,
    username,
    color: availableColor
  });

  res.json({
    playerId,
    roomId: room.id,
    isHost: false,
    room
  });
});

// START
app.post("/start", (req, res) => {
  const { roomId, playerId } = req.body;

  const room = rooms.find(r => r.id === roomId);
  if (!room) return res.status(404).json({ message: "Room not found" });

  if (room.host !== playerId)
    return res.status(403).json({ message: "Only host can start game" });

  room.status = "playing";
  res.json({ message: "Game started", room });
});

// GET ROOM
app.get("/room/:id", (req, res) => {
  const room = rooms.find(r => r.id === req.params.id);
  if (!room) return res.status(404).json({ message: "Room not found" });

  res.json(room);
});

// ================= STATIC =================

// Serve Flutter build
app.use(express.static(path.join(__dirname, "build", "web")));

// Fallback
app.use((req, res) => {
  res.sendFile(path.join(__dirname, "build", "web", "index.html"));
});

// ================= START SERVER =================
app.listen(PORT, "0.0.0.0", () => {
  console.log("Server running at:");
  console.log("http://192.168.1.9:3000");
});