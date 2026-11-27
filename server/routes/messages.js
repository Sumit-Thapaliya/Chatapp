const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const Message = require("../models/Message");
const multer = require("multer");
const path = require("path");

// Multer Config (Memory Storage for MongoDB Atlas)
const storage = multer.memoryStorage();

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB Limit
});

// Upload File
// Upload File with Error Handling
router.post("/upload", auth, (req, res) => {
    upload.single("file")(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({ msg: "File too large. Max limit is 10MB." });
            }
            return res.status(400).json({ msg: err.message });
        } else if (err) {
            console.error(err);
            return res.status(500).json({ msg: "Server Error during upload" });
        }

        if (!req.file) return res.status(400).json({ msg: "No file uploaded" });

        try {
            // Convert to Base64 Data URI
            const base64Data = req.file.buffer.toString("base64");
            const dataUri = `data:${req.file.mimetype};base64,${base64Data}`;

            // Return file info
            res.json({
                fileUrl: dataUri,
                fileName: req.file.originalname,
                fileType: req.body.fileType || "document"
            });
        } catch (err) {
            console.error(err);
            res.status(500).send("Server Error processing file");
        }
    });
});

// Get Messages between current user and friend
router.get("/:friendId", auth, async (req, res) => {
    try {
        const messages = await Message.find({
            $or: [
                { sender: req.user.id, receiver: req.params.friendId },
                { sender: req.params.friendId, receiver: req.user.id },
            ],
            deletedFor: { $ne: req.user.id } // Exclude messages deleted by this user
        }).sort({ timestamp: 1 });
        res.json(messages);
    } catch (err) {
        res.status(500).send("Server Error");
    }
});

// Clear Chat History with a friend (Delete for Me)
router.delete("/clear/:friendId", auth, async (req, res) => {
    try {
        await Message.updateMany({
            $or: [
                { sender: req.user.id, receiver: req.params.friendId },
                { sender: req.params.friendId, receiver: req.user.id },
            ]
        }, {
            $addToSet: { deletedFor: req.user.id }
        });
        res.json({ msg: "Chat history cleared for you" });
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

// Delete Single Message (Delete for Me)
router.delete("/:id", auth, async (req, res) => {
    try {
        const message = await Message.findById(req.params.id);
        if (!message) return res.status(404).json({ msg: "Message not found" });

        await Message.findByIdAndUpdate(req.params.id, {
            $addToSet: { deletedFor: req.user.id }
        });

        res.json({ msg: "Message deleted for you" });
    } catch (err) {
        res.status(500).send("Server Error");
    }
});

// Toggle Reaction on Message
router.post("/react/:id", auth, async (req, res) => {
    try {
        const { emoji } = req.body;
        const message = await Message.findById(req.params.id);
        if (!message) return res.status(404).json({ msg: "Message not found" });

        const existingReactionIndex = message.reactions.findIndex(
            (r) => r.user.toString() === req.user.id
        );

        if (existingReactionIndex > -1) {
            if (message.reactions[existingReactionIndex].emoji === emoji) {
                // Remove reaction if same emoji
                message.reactions.splice(existingReactionIndex, 1);
            } else {
                // Change emoji if different
                message.reactions[existingReactionIndex].emoji = emoji;
            }
        } else {
            // Add new reaction
            message.reactions.push({ user: req.user.id, emoji });
        }

        await message.save();
        res.json(message.reactions);
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

module.exports = router;
