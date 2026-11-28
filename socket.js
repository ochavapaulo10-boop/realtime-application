const { Server } = require("socket.io");

const MAX_LENGTH = 2000;
const MAX_NAME = 20;

function cleanName(name, fallback) {
  if (typeof name !== "string") return fallback;
  const trimmed = name.trim().slice(0, MAX_NAME);
  return trimmed || fallback;
}

function setupChat(server) {
  const allowedOrigins = (process.env.SOCKET_CORS_ORIGIN || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const io = new Server(server, { cors: { origin: allowedOrigins } });

  const broadcastOnline = () => io.emit("online", io.engine.clientsCount);

  io.on("connection", (socket) => {
    socket.data.name = "Guest-" + socket.id.slice(0, 4);
    broadcastOnline();

    // Client tells the server what name it wants to use
    socket.on("join", (name) => {
      socket.data.name = cleanName(name, socket.data.name);
      io.emit("system", { text: `${socket.data.name} joined the chat`, sentAt: new Date().toISOString() });
    });

    socket.on("message", (text, acknowledge) => {
      const reply = (result) => {
        if (typeof acknowledge === "function") acknowledge(result);
      };

      if (typeof text !== "string" || !text.trim() || text.trim().length > MAX_LENGTH) {
        const error = `Message must not be empty or longer than ${MAX_LENGTH} characters`;
        socket.emit("message:error", { success: false, error });
        return reply({ success: false, error });
      }

      io.emit("message", {
        text: text.trim(),
        senderId: socket.id,
        senderName: socket.data.name,
        sentAt: new Date().toISOString()
      });
      reply({ success: true });
    });

    socket.on("disconnect", () => {
      broadcastOnline();
      io.emit("system", { text: `${socket.data.name} left the chat`, sentAt: new Date().toISOString() });
    });
  });
}

module.exports = setupChat;
