const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const Group = require("../models/Group");
const Message = require("../models/Message");

// Create a new group
router.post("/create", auth, async (req, res) => {
    const { name, members } = req.body; // members is an array of IDs
    try {
        const newGroup = new Group({
            name,
            admin: req.user.id,
            members: [...members, req.user.id], // Add admin as a member
        });
        const savedGroup = await newGroup.save();
        const populatedGroup = await Group.findById(savedGroup._id).populate("members", "username status avatar");
        res.json(populatedGroup);
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

// Get all groups for current user
router.get("/my-groups", auth, async (req, res) => {
    try {
        const groups = await Group.find({ members: req.user.id }).populate("members", "username status avatar");
        res.json(groups);
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

// Get group messages
router.get("/messages/:groupId", auth, async (req, res) => {
    try {
        const messages = await Message.find({ groupId: req.params.groupId }).populate("sender", "username");
        res.json(messages);
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

// Add members to group (Admin only)
router.post("/add-members", auth, async (req, res) => {
    const { groupId, memberIds } = req.body;
    try {
        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ msg: "Group not found" });
        if (group.admin.toString() !== req.user.id) return res.status(401).json({ msg: "Only admin can add members" });

        // Add new members, avoid duplicates
        memberIds.forEach(id => {
            if (!group.members.includes(id)) {
                group.members.push(id);
            }
        });

        await group.save();
        const updatedGroup = await Group.findById(groupId).populate("members", "username status avatar");
        res.json(updatedGroup);
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

// Leave Group
router.post("/leave/:groupId", auth, async (req, res) => {
    try {
        const group = await Group.findById(req.params.groupId);
        if (!group) return res.status(404).json({ msg: "Group not found" });

        // Admin cannot leave if they are the only member, or they must promote someone else
        // Simplifying for now: Admin can leave if there are other members (but who becomes admin?)
        // Let's just remove them from members array
        group.members = group.members.filter(m => m.toString() !== req.user.id);

        // If it was the admin leaving, and there are other members, assign new admin
        if (group.admin.toString() === req.user.id && group.members.length > 0) {
            group.admin = group.members[0];
        }

        await group.save();

        // If no members left, delete the group
        if (group.members.length === 0) {
            await Group.findByIdAndDelete(req.params.groupId);
            await Message.deleteMany({ groupId: req.params.groupId });
        }

        res.json({ msg: "Left group successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

// Delete Group (Admin only)
router.delete("/:groupId", auth, async (req, res) => {
    try {
        const group = await Group.findById(req.params.groupId);
        if (!group) return res.status(404).json({ msg: "Group not found" });
        if (group.admin.toString() !== req.user.id) return res.status(401).json({ msg: "Only admin can delete group" });

        await Group.findByIdAndDelete(req.params.groupId);
        await Message.deleteMany({ groupId: req.params.groupId });
        res.json({ msg: "Group deleted successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

module.exports = router;
