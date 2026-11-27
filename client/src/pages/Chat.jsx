import { useState, useEffect, useContext, useRef } from "react";
import { createPortal } from "react-dom";
import { AuthContext } from "../context/AuthContext";
import { NotificationContext } from "../context/NotificationContext";
import io from "socket.io-client";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import Profile from "./Profile";
import ChatSidebar from "../components/chat/ChatSidebar";
import ChatWindow from "../components/chat/ChatWindow";
import GroupModal from "../components/chat/GroupModal";
import ImageLightbox from "../components/chat/ImageLightbox";
import CallInterface from "../components/chat/CallInterface";
import "../styles/Chat.css";
import "../styles/ChatSidebar.css";
import "../styles/ChatWindow.css";
import "../styles/ChatOverlays.css";

const apiUrl = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");
const socket = io(apiUrl);

const Chat = () => {
    const { user } = useContext(AuthContext);
    const { showToast } = useContext(NotificationContext);
    const [friends, setFriends] = useState([]);
    const [currentChat, setCurrentChat] = useState(null);
    const [messages, setMessages] = useState([]);
    const [onlineUsers, setOnlineUsers] = useState([]);
    const [typingUsers, setTypingUsers] = useState({}); // friendId -> boolean
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [newMessage, setNewMessage] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState([]);
    const [requests, setRequests] = useState([]);
    const [theme, setTheme] = useState('light');
    const [showProfile, setShowProfile] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [showScrollBtn, setShowScrollBtn] = useState(false);
    const [activeTab, setActiveTab] = useState('friends'); // 'friends' or 'groups'
    const [groups, setGroups] = useState([]);
    const [showCreateGroup, setShowCreateGroup] = useState(false);
    const [newGroupName, setNewGroupName] = useState("");
    const [selectedMembers, setSelectedMembers] = useState([]);
    const [showAddMember, setShowAddMember] = useState(false);
    const typingTimeoutRef = useRef(null);
    const emojiPickerRef = useRef(null);
    const scrollRef = useRef();
    const inputRef = useRef();
    const messagesEndRef = useRef();
    const fileInputRef = useRef();

    const [selectedFile, setSelectedFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [previewImage, setPreviewImage] = useState(null);
    const [unreadMessages, setUnreadMessages] = useState({}); // friendId -> count

    // Call State
    const [callData, setCallData] = useState({
        isCalling: false,
        isIncoming: false,
        signal: null,
        from: null,
        name: null,
        targetUser: null,
        isCallActive: false
    });

    useEffect(() => {
        console.log("%c[DEBUG] Active API URL: " + apiUrl, "color: #00ffff; font-weight: bold; font-size: 14px;");
    }, []);

    useEffect(() => {
        if (user) {
            console.log("[SOCKET] User verified:", user.username, user.id);
            const onConnect = () => {
                const userIdStr = String(user.id || user._id).toLowerCase();
                console.log("%c[DIAGNOSTIC] My Receiver ID is: " + userIdStr, "color: #00ff00; font-weight: bold; font-size: 14px;");
                console.log("[SOCKET] Attempting to join room:", userIdStr);
                socket.emit("join_room", userIdStr);
            };

            if (socket.connected) {
                console.log("[SOCKET] Socket already connected, joining room now.");
                onConnect();
            } else {
                console.log("[SOCKET] Socket currently disconnected, waiting for 'connect' event...");
            }

            socket.on("connect", () => {
                console.log("[SOCKET] Connect event triggered!");
                onConnect();
            });

            socket.on("connect_error", (err) => {
                console.error("[SOCKET] Connection Error:", err.message);
                showToast("Connection to server failed. Please try refreshing.", "error");
            });

            socket.on("disconnect", (reason) => {
                console.warn("[SOCKET] Disconnected! Reason:", reason);
            });

            // Delay initial fetches slightly to ensure token is ready
            const timeout = setTimeout(() => {
                getRequests();
                getGroups();
            }, 3000);

            // Heartbeat join to ensure we stay in the room
            const heartbeat = setInterval(onConnect, 30000);

            return () => {
                socket.off("connect");
                socket.off("connect_error");
                socket.off("disconnect");
                clearTimeout(timeout);
                clearInterval(heartbeat);
            };
        } else {
            console.warn("[SOCKET] No user found in AuthContext. join_room skipped.");
        }
    }, [user]);

    useEffect(() => {
        socket.on("get_online_users", (users) => {
            setOnlineUsers(users);
        });


        socket.on("receive_message", (data) => {
            const isGroup = data.isGroupMessage;
            const identifier = isGroup ? data.groupId : data.senderId;
            const isCurrentChat = currentChat && (
                isGroup
                    ? data.groupId === currentChat._id
                    : (data.senderId === currentChat._id || data.receiverId === currentChat._id)
            );

            // Play notification sound
            if (data.senderId !== user.id) {
                const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2354/2354-preview.mp3');
                audio.volume = 0.5;
                audio.play().catch(e => console.log("Sound play blocked"));
            }

            if (isCurrentChat) {
                if (data.senderId !== user.id) {
                    setMessages(prev => [...prev, {
                        sender: isGroup ? data.sender : data.senderId,
                        text: data.message,
                        fileUrl: data.fileUrl,
                        fileType: data.fileType,
                        fileName: data.fileName,
                        timestamp: Date.now(),
                        isGroupMessage: isGroup
                    }]);
                }
            } else if (data.senderId !== user.id) {
                setUnreadMessages(prev => ({
                    ...prev,
                    [identifier]: (prev[identifier] || 0) + 1
                }));
                const senderName = isGroup ? `Group message` : (friends.find(f => f._id === data.senderId)?.username || 'Someone');
                showToast(`New message from ${senderName}`, 'info');
            }
        });

        socket.on("new_friend_request", () => getRequests());
        socket.on("request_accepted", () => getFriends());
        socket.on("new_group_created", () => getGroups());

        const handleTyping = (data, isTyping) => {
            const id = typeof data === 'object' ? data.id : data;
            const isGroup = typeof data === 'object' && data.isGroup;
            const groupId = isGroup ? data.groupId : null;

            if (isGroup) {
                if (currentChat && currentChat._id === groupId) {
                    setTypingUsers(prev => ({ ...prev, [id]: isTyping }));
                }
            } else {
                setTypingUsers(prev => ({ ...prev, [id]: isTyping }));
            }
        };

        socket.on("user_typing", (data) => handleTyping(data, true));
        socket.on("user_stop_typing", (data) => handleTyping(data, false));

        return () => {
            socket.off("get_online_users");
            socket.off("receive_message");
            socket.off("new_friend_request");
            socket.off("request_accepted");
            socket.off("new_group_created");
            socket.off("user_typing");
            socket.off("user_stop_typing");
        };
    }, [currentChat, user.id, friends, groups]);


    // Specialized Call Listener Effect
    useEffect(() => {
        const handleIncomingCall = (data) => {
            console.log("[CALL_EVENT] Signal received from server:", data);

            // Standardize IDs
            const myId = String(user?.id || user?._id || "").toLowerCase();
            const callerId = String(data.from).toLowerCase();

            if (!myId) {
                console.warn("[CALL_EVENT] Missing local User ID, signal ignored.");
                return;
            }

            console.log(`[CALL_EVENT] SUCCESS: Triggering UI for ${data.isVideo ? 'video' : 'voice'} call from ${data.name}`);
            showToast(`Incoming ${data.isVideo ? 'video' : 'voice'} call from ${data.name}`, "info");

            // Trigger Local Notification for Mobile Background
            if (window.Capacitor) {
                import('@capacitor/local-notifications').then(({ LocalNotifications }) => {
                    LocalNotifications.schedule({
                        notifications: [{
                            title: `Incoming Call`,
                            body: `${data.name} is calling you...`,
                            id: 101,
                            schedule: { at: new Date(Date.now() + 100) },
                            sound: 'ringtone.wav',
                            extra: data,
                            ongoing: true,
                            importance: 5, // High priority
                        }]
                    });
                });
            }

            setCallData(prev => ({
                ...prev,
                isIncoming: true,
                signal: data.signal,
                from: callerId,
                name: data.name,
                isCallActive: true,
                isCalling: false,
                targetUser: { _id: callerId, username: data.name }
            }));
        };

        socket.on("call_user", handleIncomingCall);

        // Handle Notification Clicks
        if (window.Capacitor) {
            import('@capacitor/local-notifications').then(({ LocalNotifications }) => {
                LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
                    console.log('Notification action performed', notification);
                    // Bring app to foreground and focus on the call
                    if (notification.notification.id === 101) {
                        // The app is already opening, the state update in handleIncomingCall 
                        // should have already set isCallActive: true
                    }
                });
            });
        }

        socket.on("room_joined", (roomId) => {
            console.log("%c[SOCKET] Room Joined Successfully: " + roomId, "color: #ffffff; background: #222; padding: 2px 5px;");
        });

        return () => {
            socket.off("call_user", handleIncomingCall);
            socket.off("room_joined");
        };
    }, [user]);



    const handleChatSelect = (item, isGroup = false) => {
        const chatWithFlags = { ...item, isGroup };
        setCurrentChat(chatWithFlags);

        if (isGroup) {
            socket.emit("join_group", item._id);
        }

        // Clear unread messages
        setUnreadMessages(prev => {
            const newUnread = { ...prev };
            delete newUnread[item._id];
            return newUnread;
        });
    };

    const getGroups = async () => {
        try {
            const res = await axios.get(`${apiUrl}/api/groups/my-groups`, {
                headers: { "x-auth-token": localStorage.getItem("token") },
            });
            setGroups(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    const createGroup = async (e) => {
        if (e) e.preventDefault();
        if (!newGroupName.trim() || selectedMembers.length === 0) {
            showToast("Group name and at least one member required", "error");
            return;
        }

        try {
            const res = await axios.post(`${apiUrl}/api/groups/create`,
                { name: newGroupName, members: selectedMembers },
                { headers: { "x-auth-token": localStorage.getItem("token") } }
            );
            setGroups(prev => [...prev, res.data]);
            setShowCreateGroup(false);
            setNewGroupName("");
            setSelectedMembers([]);
            showToast("Group created!", "success");
            handleChatSelect(res.data, true);
        } catch (err) {
            showToast("Error creating group", "error");
        }
    };

    const addMembers = async () => {
        if (selectedMembers.length === 0) return;
        try {
            const res = await axios.post(`${apiUrl}/api/groups/add-members`,
                { groupId: currentChat._id, memberIds: selectedMembers },
                { headers: { "x-auth-token": localStorage.getItem("token") } }
            );
            setCurrentChat(prev => ({ ...prev, members: res.data.members }));
            getGroups(); // Refresh group list
            setShowAddMember(false);
            setSelectedMembers([]);
            showToast("Members added!", "success");
        } catch {
            showToast("Error adding members", "error");
        }
    };

    const getRequests = async () => {
        try {
            const res = await axios.get(`${apiUrl}/api/users/requests`, {
                headers: { "x-auth-token": localStorage.getItem("token") },
            });
            setRequests(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    const getFriends = async () => {
        try {
            const res = await axios.get(`${apiUrl}/api/users/friends`, {
                headers: { "x-auth-token": localStorage.getItem("token") },
            });
            setFriends(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    useEffect(() => {
        getFriends();
    }, [user]);

    const handleInputChange = (e) => {
        setNewMessage(e.target.value);
        if (!currentChat) return;

        socket.emit("typing", {
            senderId: user.id,
            receiverId: !currentChat.isGroup ? currentChat._id : null,
            groupId: currentChat.isGroup ? currentChat._id : null,
            isGroup: currentChat.isGroup
        });

        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
            socket.emit("stop_typing", {
                senderId: user.id,
                receiverId: !currentChat.isGroup ? currentChat._id : null,
                groupId: currentChat.isGroup ? currentChat._id : null,
                isGroup: currentChat.isGroup
            });
        }, 2000);
    };

    const onEmojiClick = (emojiData) => {
        setNewMessage(prev => prev + emojiData.emoji);
    };

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
    }, [theme]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) {
                setShowEmojiPicker(false);
            }
            // Close notifications if clicking outside
            if (!event.target.closest('.notification-container')) {
                setShowNotifications(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const sendRequest = async (friendId) => {
        const requestUrl = `${apiUrl}/api/users/send-request`;
        console.log(`[DEBUG] Attempting POST to: ${requestUrl} with friendId: ${friendId}`);
        try {
            const res = await axios.post(requestUrl, { friendId }, {
                headers: { "x-auth-token": localStorage.getItem("token") },
            });
            console.log("[DEBUG] Send Request Success:", res.data);
            showToast("Friend request sent!", "success");
            setSearchQuery("");
            setSearchResults([]);
        } catch (err) {
            console.error("Full Send Request Error:", err);
            let errorMsg = "Error sending request";
            if (err.response) {
                console.error("Server Response Error Data:", err.response.data);
                console.error("Server Response Status:", err.response.status);
                console.error("Server Response Headers:", err.response.headers);

                const serverMsg = err.response.data.msg || (typeof err.response.data === 'string' ? err.response.data : '');
                errorMsg = `Server Error ${err.response.status}: ${serverMsg || 'URL: ' + requestUrl}`;
            } else if (err.request) {
                console.error("No response received. URL hit was:", requestUrl);
                errorMsg = `Network error: Could not reach server at ${requestUrl}. Check CORS/Network.`;
            } else {
                errorMsg = "Error: " + err.message;
            }
            showToast(errorMsg, "error");
        }
    };

    const acceptRequest = async (requestId) => {
        try {
            const res = await axios.post(`${apiUrl}/api/users/accept-request`, { requestId }, {
                headers: { "x-auth-token": localStorage.getItem("token") },
            });

            // Re-fetch friends to get the latest list
            const friendsRes = await axios.get(`${apiUrl}/api/users/friends`, {
                headers: { "x-auth-token": localStorage.getItem("token") },
            });
            const updatedFriends = friendsRes.data;
            setFriends(updatedFriends);
            getRequests();

            // Auto-switch to the new friend's chat
            // The API returns the new friend list, find the one that was just added (who sent the request)
            // We need to find the user who sent the request. We had it in 'requests' state.
            const acceptedReq = requests.find(r => r._id === requestId);
            if (acceptedReq) {
                const newFriend = updatedFriends.find(f => f._id === acceptedReq.from._id);
                if (newFriend) setCurrentChat(newFriend);
            }

            setShowNotifications(false);
        } catch (err) {
            console.error("Full Accept Request Error:", err);
            if (err.response) {
                console.error("Server Response Error:", err.response.data);
                showToast(err.response.data.msg || "Error accepting request", "error");
            } else {
                showToast("Error accepting request", "error");
            }
        }
    };

    const rejectRequest = async (requestId) => {
        try {
            await axios.post(`${apiUrl}/api/users/reject-request`, { requestId }, {
                headers: { "x-auth-token": localStorage.getItem("token") },
            });
            getRequests();
        } catch {
            showToast("Error rejecting request", "error");
        }
    };

    useEffect(() => {
        const getMessages = async () => {
            if (currentChat) {
                try {
                    const endpoint = currentChat.isGroup
                        ? `${apiUrl}/api/groups/messages/${currentChat._id}`
                        : `${apiUrl}/api/messages/${currentChat._id}`;

                    const res = await axios.get(endpoint, {
                        headers: { "x-auth-token": localStorage.getItem("token") },
                    });
                    setMessages(res.data);
                    // Focus input on chat switch
                    setTimeout(() => inputRef.current?.focus(), 100);
                } catch (err) {
                    console.error(err);
                }
            }
        };
        getMessages();
    }, [currentChat]);

    // Auto-scroll to bottom on new message
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, typingUsers]);

    const handleScroll = (e) => {
        const { scrollTop, scrollHeight, clientHeight } = e.target;
        // Show button if we are more than 300px away from bottom
        const distanceToBottom = scrollHeight - scrollTop - clientHeight;
        setShowScrollBtn(distanceToBottom > 300);
    };

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    const handleSearch = async () => {
        if (!searchQuery) return;
        try {
            const res = await axios.get(`${apiUrl}/api/users/search?username=${searchQuery}`, {
                headers: { "x-auth-token": localStorage.getItem("token") },
            });
            setSearchResults(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    const getFileType = (file) => {
        if (file.type.startsWith('image/')) return 'image';
        if (file.type.startsWith('video/')) return 'video';
        return 'document';
    };

    const sendMessage = async (e) => {
        if (e) e.preventDefault();
        if (!newMessage.trim() && !selectedFile) return;

        setIsUploading(true);
        let fileData = null;

        if (selectedFile) {
            const formData = new FormData();
            formData.append("fileType", getFileType(selectedFile));
            formData.append("file", selectedFile);

            try {
                const res = await axios.post(`${apiUrl}/api/messages/upload`, formData, {
                    headers: {
                        "x-auth-token": localStorage.getItem("token"),
                        "Content-Type": "multipart/form-data"
                    }
                });
                fileData = res.data;
            } catch (err) {
                const errMsg = err.response?.data?.msg || "Error uploading file";
                showToast(errMsg, "error");
                setIsUploading(false);
                return;
            }
        }

        const messageData = {
            senderId: user.id,
            receiverId: !currentChat.isGroup ? currentChat._id : null,
            groupId: currentChat.isGroup ? currentChat._id : null,
            message: newMessage,
            isGroupMessage: currentChat.isGroup,
            fileUrl: fileData?.fileUrl,
            fileType: fileData?.fileType,
            fileName: fileData?.fileName
        };

        socket.emit("send_message", messageData);

        // Optimistic update
        setMessages((prev) => [...prev, {
            sender: user.id,
            text: newMessage,
            fileUrl: fileData?.fileUrl,
            fileType: fileData?.fileType,
            fileName: fileData?.fileName,
            timestamp: Date.now()
        }]);

        setNewMessage("");
        setSelectedFile(null);
        setIsUploading(false);
    };

    const deleteChat = async () => {
        if (!currentChat) return;
        if (window.confirm(`Are you sure you want to clear all messages with ${currentChat.username}? This will not remove them as a friend.`)) {
            try {
                await axios.delete(`${apiUrl}/api/messages/clear/${currentChat._id}`, {
                    headers: { 'x-auth-token': localStorage.getItem('token') }
                });
                setMessages([]);
                showToast("Chat history cleared", "success");
            } catch (err) {
                console.error(err);
                showToast("Failed to clear chat", "error");
            }
        }
    };

    const leaveGroup = async () => {
        if (!currentChat || !currentChat.isGroup) return;
        if (window.confirm("Are you sure you want to leave this group?")) {
            try {
                await axios.post(`${apiUrl}/api/groups/leave/${currentChat._id}`, {}, {
                    headers: { 'x-auth-token': localStorage.getItem('token') }
                });
                setCurrentChat(null);
                getGroups();
                showToast("Left group successfully", "success");
            } catch (err) {
                console.error(err);
                showToast("Failed to leave group", "error");
            }
        }
    };

    const deleteGroup = async () => {
        if (!currentChat || !currentChat.isGroup) return;
        if (window.confirm("Are you sure you want to DELETE this group? All messages will be lost for everyone.")) {
            try {
                await axios.delete(`${apiUrl}/api/groups/${currentChat._id}`, {
                    headers: { 'x-auth-token': localStorage.getItem('token') }
                });
                setCurrentChat(null);
                getGroups();
                showToast("Group deleted successfully", "success");
            } catch (err) {
                console.error(err);
                showToast("Failed to delete group", "error");
            }
        }
    };



    const initiateCall = () => {
        if (!currentChat) return;
        console.log("[CALL] Starting call to:", currentChat.username);
        showToast(`Starting voice call with ${currentChat.username}...`, "info");

        setCallData({
            isCalling: true,
            isIncoming: false,
            targetUser: currentChat,
            isCallActive: true
        });
    };

    const endCall = () => {
        setCallData(prev => ({ ...prev, isCallActive: false, isCalling: false, isIncoming: false }));
    };

    return (
        <div className={`chat-container ${currentChat ? 'chat-active' : ''}`}>
            {callData.isCallActive && createPortal(
                <CallInterface
                    socket={socket}
                    user={user}
                    targetUser={callData.targetUser}
                    incomingCallData={{
                        signal: callData.signal,
                        from: callData.from,
                        name: callData.name
                    }}
                    isInitiator={callData.isCalling}
                    onEndCall={endCall}
                />,
                document.body
            )}
            <ChatSidebar
                user={user}
                requests={requests}
                friends={friends}
                groups={groups}
                onlineUsers={onlineUsers}
                unreadMessages={unreadMessages}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                handleChatSelect={handleChatSelect}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                handleSearch={handleSearch}
                searchResults={searchResults}
                sendRequest={sendRequest}
                acceptRequest={acceptRequest}
                rejectRequest={rejectRequest}
                setShowProfile={setShowProfile}
                showProfile={showProfile}
                setShowCreateGroup={setShowCreateGroup}
                showNotifications={showNotifications}
                setShowNotifications={setShowNotifications}
                currentChat={currentChat}
            />

            <ChatWindow
                user={user}
                currentChat={currentChat}
                messages={messages}
                typingUsers={typingUsers}
                onlineUsers={onlineUsers}
                newMessage={newMessage}
                setNewMessage={setNewMessage}
                selectedFile={selectedFile}
                setSelectedFile={setSelectedFile}
                isUploading={isUploading}
                showScrollBtn={showScrollBtn}
                scrollToBottom={scrollToBottom}
                handleScroll={handleScroll}
                sendMessage={sendMessage}
                handleInputChange={handleInputChange}
                showEmojiPicker={showEmojiPicker}
                setShowEmojiPicker={setShowEmojiPicker}
                onEmojiClick={onEmojiClick}
                emojiPickerRef={emojiPickerRef}
                messagesEndRef={messagesEndRef}
                inputRef={inputRef}
                fileInputRef={fileInputRef}
                deleteChat={deleteChat}
                leaveGroup={leaveGroup}
                deleteGroup={deleteGroup}
                setShowAddMember={setShowAddMember}
                setPreviewImage={setPreviewImage}
                apiUrl={apiUrl}
                friends={friends}
                requests={requests}
                initiateCall={initiateCall}
                setCurrentChat={setCurrentChat}
            />

            <AnimatePresence>
                <GroupModal
                    showCreateGroup={showCreateGroup}
                    showAddMember={showAddMember}
                    onClose={() => {
                        setShowCreateGroup(false);
                        setShowAddMember(false);
                        setSelectedMembers([]);
                    }}
                    friends={friends}
                    selectedMembers={selectedMembers}
                    setSelectedMembers={setSelectedMembers}
                    newGroupName={newGroupName}
                    setNewGroupName={setNewGroupName}
                    createGroup={createGroup}
                    addMembers={addMembers}
                />
            </AnimatePresence>

            <AnimatePresence>
                {showProfile && (
                    <>
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="profile-overlay" onClick={() => setShowProfile(false)} />
                        <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: "spring", damping: 25, stiffness: 200 }} className="profile-sidebar">
                            <div className="profile-sidebar-header">
                                <h3>Settings</h3>
                                <button onClick={() => setShowProfile(false)}>✕</button>
                            </div>
                            <Profile />
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            <AnimatePresence>
                <ImageLightbox previewImage={previewImage} setPreviewImage={setPreviewImage} />
            </AnimatePresence>
        </div>
    );
};

export default Chat;
