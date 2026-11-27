const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
const Message = require("./models/Message");
require("dotenv").config();

const path = require("path");

// Placeholder for FCM (Firebase Cloud Messaging) - Needed for background ringing
// const admin = require("firebase-admin");
// const serviceAccount = require("./path/to/serviceAccountKey.json");
// admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

const app = express();
const server = http.createServer(app);

// Middleware
const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
// Robust CORS: Allow both the exact URL and the version without a trailing slash
const allowedOrigins = [clientUrl, clientUrl.replace(/\/$/, "")];

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            console.error(`[CORS Error] Origin: ${origin} not allowed. Allowed: ${clientUrl}`);
            callback(new Error("Not allowed by CORS"));
        }
    },
    credentials: true
}));
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ limit: "25mb", extended: true }));

// Request logging middleware
app.use((req, res, next) => {
    console.log(`[DEBUG] Incoming Request: ${req.method} ${req.url}`);
    next();
});

console.log(`[CONFIG] Allowed Client URL: ${clientUrl}`);

const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"],
        credentials: true
    },
    maxHttpBufferSize: 25e6 // 25MB
});

app.set("socketio", io);

// Root Route
app.get("/", (req, res) => {
    res.send("Chat App Server is running. Use /api/test for status.");
});

// Health Check Route
app.get("/api/test", (req, res) => {
    res.json({
        msg: "Backend is UP",
        timestamp: new Date().toISOString(),
        version: "1.0.3-ultra",
        clientUrl: clientUrl
    });
});

// Routes - Groups first for priority
app.use("/api/groups", require("./routes/groups"));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/users", require("./routes/users"));
app.use("/api/messages", require("./routes/messages"));

// Catch-all for undefined routes
app.use((req, res) => {
    console.warn(`[404 Error] No route for: ${req.method} ${req.url}`);
    res.status(404).json({ msg: `Route ${req.method} ${req.url} not found on this server` });
});

const onlineUsers = new Map(); // userId -> socketId

io.on("connection", (socket) => {
    console.log(`User connected: ${socket.id}`);

    socket.on("join_room", (userId) => {
        if (!userId) return;
        const userIdStr = String(userId).toLowerCase();
        socket.join(userIdStr);
        onlineUsers.set(userIdStr, socket.id);
        console.log(`[SOCKET] User ${userIdStr} connected with socket ${socket.id}`);
        socket.emit("room_joined", userIdStr);

        // Broadcast new online list
        io.emit("get_online_users", Array.from(onlineUsers.keys()));
    });

    socket.on("join_group", (groupId) => {
        if (!groupId) return;
        const groupIdStr = String(groupId);
        socket.join(groupIdStr);
        console.log(`[SOCKET] Socket ${socket.id} joined group room ${groupIdStr}`);
    });

    socket.on("send_message", async (data) => {
        const { senderId, receiverId, groupId, message, isGroupMessage, fileUrl, fileType, fileName } = data;
        try {
            const messageData = {
                sender: senderId,
                text: message,
                isGroupMessage,
                fileUrl,
                fileType,
                fileName
            };

            if (isGroupMessage) {
                messageData.groupId = groupId;
            } else {
                messageData.receiver = receiverId;
            }

            const newMessage = new Message(messageData);
            await newMessage.save();

            if (isGroupMessage) {
                // Find user to get username for live group message identification
                const sender = await mongoose.model("User").findById(senderId).select("username");
                io.to(groupId).emit("receive_message", {
                    ...data,
                    sender: { _id: sender._id, username: sender.username }
                });
            } else {
                io.to(receiverId).emit("receive_message", data);
                io.to(senderId).emit("receive_message", data);
            }
        } catch (err) {
            console.error(err);
        }
    });

    socket.on("typing", (data) => {
        // data: { senderId, receiverId, groupId, isGroup }
        if (data.isGroup) {
            io.to(data.groupId).emit("user_typing", { id: data.senderId, isGroup: true, groupId: data.groupId });
        } else {
            io.to(data.receiverId).emit("user_typing", data.senderId);
        }
    });

    socket.on("stop_typing", (data) => {
        // data: { senderId, receiverId, groupId, isGroup }
        if (data.isGroup) {
            io.to(data.groupId).emit("user_stop_typing", { id: data.senderId, isGroup: true, groupId: data.groupId });
        } else {
            io.to(data.receiverId).emit("user_stop_typing", data.senderId);
        }
    });

    socket.on("disconnect", () => {
        console.log("User disconnected", socket.id);
        // Find and remove the user from online list
        for (let [userId, socketId] of onlineUsers.entries()) {
            if (socketId === socket.id) {
                onlineUsers.delete(userId);
                break;
            }
        }
        io.emit("get_online_users", Array.from(onlineUsers.keys()));
    });

    // WebRTC Signaling
    socket.on("call_user", (data) => {
        const { userToCall, signalData, from, name, isVideo } = data;
        if (!userToCall || !from) {
            console.error("[CALL_SIGNAL] FAILED: Missing userToCall or from", { userToCall, from });
            return;
        }

        const targetId = String(userToCall).toLowerCase();
        const fromId = String(from).toLowerCase();

        console.log(`[CALL_SIGNAL] INITIATE: ${name} (${fromId}) -> Target: ${targetId} (${isVideo ? 'video' : 'voice'})`);

        const room = io.sockets.adapter.rooms.get(targetId);
        const recipientCount = room ? room.size : 0;

        if (recipientCount === 0) {
            console.warn(`[CALL_SIGNAL] WARNING: Target room ${targetId} is empty!`);
            console.log("[DEBUG] Currently connected users:", Array.from(onlineUsers.keys()));
        } else {
            console.log(`[CALL_SIGNAL] SUCCESS: Emitting to ${recipientCount} socket(s) in room ${targetId}`);
            console.log(`[DEBUG] Sockets in room ${targetId}:`, Array.from(room));
        }

        // We emit to the room named after the target user's ID
        io.to(targetId).emit("call_user", {
            signal: signalData,
            from: fromId,
            name,
            isVideo
        });

        // TIP: This is where you would also send a Push Notification via FCM
        // so the device rings even if the app is closed.
    });

    socket.on("answer_call", (data) => {
        if (!data.to) return;
        const targetId = String(data.to).toLowerCase();
        console.log(`[CALL_SIGNAL] ANSWER: Sending back to ${targetId}`);
        io.to(targetId).emit("call_accepted", data.signal);
    });

    socket.on("ice_candidate", (data) => {
        if (!data.to) return;
        const targetId = String(data.to).toLowerCase();
        io.to(targetId).emit("ice_candidate", data.candidate);
    });

    socket.on("end_call", (data) => {
        if (!data.to) return;
        const targetId = String(data.to).toLowerCase();
        console.log(`[CALL_SIGNAL] END: Notifying ${targetId}`);
        io.to(targetId).emit("end_call");
    });
});

// MongoDB Connection
console.log("Connecting to MongoDB...");
mongoose
    .connect(process.env.MONGO_URI)
    .then(() => console.log(">>> MONGODB CONNECTED SUCCESSFULLY <<<"))
    .catch((err) => {
        console.error("!!! MONGODB CONNECTION ERROR !!!");
        console.error(err);
    });

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
