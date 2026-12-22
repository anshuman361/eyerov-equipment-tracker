require("dotenv").config();
const http = require("http");
const express = require("express");
const cors = require("cors");
const { Server } = require("socket.io");
const { initDb } = require("./db");
const authRoutes = require("./routes/auth");
const createEquipmentRouter = require("./routes/equipment");

const PORT = process.env.PORT || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "*";

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CLIENT_ORIGIN, methods: ["GET", "POST", "PUT", "DELETE"] },
});

app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/equipment", createEquipmentRouter(io));

io.on("connection", (socket) => {
  console.log(`WS client connected: ${socket.id}`);
  socket.on("disconnect", () =>
    console.log(`WS client disconnected: ${socket.id}`),
  );
});

async function start() {
  let retries = 10;
  while (retries > 0) {
    try {
      await initDb();
      break;
    } catch (err) {
      retries -= 1;
      console.log(`Database not ready, retrying... (${retries} left)`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  if (retries === 0) {
    console.error("Failed to initialize database.");
    process.exit(1);
  }
  server.listen(PORT, () =>
    console.log(`API & WebSocket server listening on port ${PORT}`),
  );
}

start();
