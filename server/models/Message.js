const mongoose = require("mongoose");

const MessageSchema = new mongoose.Schema({
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    receiver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: false, // Optional for group messages
    },
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Group",
        required: false,
    },
    isGroupMessage: {
        type: Boolean,
        default: false,
    },
    text: {
        type: String,
        required: false, // Text is optional if there's a file
    },
    fileUrl: {
        type: String,
        required: false,
    },
    fileType: {
        type: String,
        enum: ["image", "video", "photo", "document", "audio", "file"],
        required: false,
    },
    fileName: {
        type: String,
        required: false,
    },
    reactions: [
        {
            user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
            emoji: String
        }
    ],
    timestamp: {
        type: Date,
        default: Date.now,
    },
    deletedFor: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    }]
});

module.exports = mongoose.model("Message", MessageSchema);
