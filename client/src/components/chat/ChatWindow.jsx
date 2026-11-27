import { useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import EmojiPicker from 'emoji-picker-react';

const ChatWindow = ({
    user,
    currentChat,
    messages,
    typingUsers,
    onlineUsers,
    newMessage,
    setNewMessage,
    selectedFile,
    setSelectedFile,
    isUploading,
    showScrollBtn,
    scrollToBottom,
    handleScroll,
    sendMessage,
    handleInputChange,
    showEmojiPicker,
    setShowEmojiPicker,
    onEmojiClick,
    emojiPickerRef,
    messagesEndRef,
    inputRef,
    fileInputRef,
    deleteChat,
    leaveGroup,
    deleteGroup,
    setShowAddMember,
    setPreviewImage,
    apiUrl,
    friends,
    requests,
    initiateCall,
    setCurrentChat
}) => {
    return (
        <div className="chat-window">
            {currentChat ? (
                <>
                    <div className="chat-header">
                        <button className="mobile-back-btn" onClick={() => setCurrentChat(null)} title="Back to chats">
                            ❮
                        </button>
                        <div className="header-user-info">
                            <div className="header-avatar">
                                {currentChat.isGroup ? '🏘️' : currentChat.username[0].toUpperCase()}
                                {!currentChat.isGroup && onlineUsers.includes(currentChat._id) && <span className="online-dot-large" />}
                            </div>
                            <div>
                                <h3>{currentChat.isGroup ? currentChat.name : currentChat.username}</h3>
                                <span className="header-status">
                                    {currentChat.isGroup ? (
                                        `${currentChat.members.length} members`
                                    ) : (
                                        typingUsers[currentChat._id] ? (
                                            <span className="typing-indicator-text">typing...</span>
                                        ) : (
                                            <span className="status-with-dot">
                                                {onlineUsers.includes(currentChat._id) ? (
                                                    <><span className="dot online"></span> Online</>
                                                ) : (
                                                    <><span className="dot offline"></span> Offline</>
                                                )}
                                                {currentChat.status && <span className="status-bio"> • {currentChat.status}</span>}
                                            </span>
                                        )
                                    )}
                                </span>
                            </div>
                        </div>
                        <div className="header-actions">
                            {!currentChat.isGroup && (
                                <>
                                    <button className="header-tool-btn call-btn" title="Voice Call" onClick={() => initiateCall(false)}>📞</button>
                                </>
                            )}
                            {currentChat.isGroup ? (
                                <>
                                    {currentChat.admin === user.id ? (
                                        <>
                                            <button className="header-tool-btn admin-badge-btn" title="Add Member" onClick={() => setShowAddMember(true)}>
                                                ➕ <span className="admin-label">Admin</span>
                                            </button>
                                            <button className="header-tool-btn delete-chat-btn" title="Delete Group" onClick={deleteGroup}>🗑️</button>
                                        </>
                                    ) : (
                                        <button className="header-tool-btn leave-btn" title="Leave Group" onClick={leaveGroup}>🚪</button>
                                    )}
                                </>
                            ) : (
                                <button className="header-tool-btn delete-chat-btn" title="Clear History" onClick={deleteChat}>🗑️</button>
                            )}
                        </div>
                    </div>
                    <div className="messages" onScroll={handleScroll}>
                        <AnimatePresence initial={false}>
                            {messages.map((m, index) => {
                                const messageDate = new Date(m.timestamp).toLocaleDateString();
                                const prevDate = index > 0 ? new Date(messages[index - 1].timestamp).toLocaleDateString() : null;
                                const showDateHeader = messageDate !== prevDate;

                                return (
                                    <div key={index} className="message-wrapper">
                                        {showDateHeader && (
                                            <div className="date-separator">
                                                <span>
                                                    {messageDate === new Date().toLocaleDateString() ? "Today" :
                                                        messageDate === new Date(Date.now() - 86400000).toLocaleDateString() ? "Yesterday" :
                                                            messageDate}
                                                </span>
                                            </div>
                                        )}
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.95, y: 5 }}
                                            animate={{ opacity: 1, scale: 1, y: 0 }}
                                            whileHover={{ x: m.sender?._id === user.id || m.sender === user.id ? -4 : 4 }}
                                            className={`message ${m.sender?._id === user.id || m.sender === user.id ? 'own' : ''} ${m.fileUrl && !m.text ? 'media-message' : ''} ${m.fileType === 'image' && !m.text ? 'is-image' : ''}`}
                                        >
                                            {currentChat.isGroup && (m.sender?._id !== user.id && m.sender !== user.id) && (
                                                <div className="message-sender-name">{m.sender.username || 'Friend'}</div>
                                            )}
                                            <div className="message-content">
                                                {m.fileUrl && (
                                                    <div className="message-attachment">
                                                        {(m.fileType === 'image' || m.fileType === 'photo' || m.fileUrl.startsWith('data:image/') || /\.(jpg|jpeg|png|gif|webp)$/i.test(m.fileUrl)) ? (
                                                            <img
                                                                src={m.fileUrl.startsWith('data:') || m.fileUrl.startsWith('http') ? m.fileUrl : `${apiUrl}${m.fileUrl}`}
                                                                alt={m.fileName}
                                                                className="chat-image"
                                                                onClick={() => setPreviewImage(m.fileUrl.startsWith('data:') || m.fileUrl.startsWith('http') ? m.fileUrl : `${apiUrl}${m.fileUrl}`)}
                                                            />
                                                        ) : (m.fileType === 'video' || m.fileUrl.startsWith('data:video/') || /\.(mp4|webm|ogg)$/i.test(m.fileUrl)) ? (
                                                            <video
                                                                controls
                                                                className="chat-video"
                                                                src={m.fileUrl.startsWith('data:') || m.fileUrl.startsWith('http') ? m.fileUrl : `${apiUrl}${m.fileUrl}`}
                                                            />
                                                        ) : (
                                                            <a
                                                                href={m.fileUrl.startsWith('data:') || m.fileUrl.startsWith('http') ? m.fileUrl : `${apiUrl}${m.fileUrl}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="chat-file-link"
                                                                onClick={(e) => {
                                                                    if (m.fileUrl.startsWith('data:')) {
                                                                        e.preventDefault();
                                                                        const link = document.createElement('a');
                                                                        link.href = m.fileUrl;
                                                                        link.download = m.fileName || 'file';
                                                                        link.click();
                                                                    }
                                                                }}
                                                            >
                                                                <div className="file-box">
                                                                    <span className="file-icon">📄</span>
                                                                    <span className="file-name">{m.fileName || 'Document'}</span>
                                                                </div>
                                                            </a>
                                                        )}
                                                    </div>
                                                )}
                                                {m.text && <p className="message-text">{m.text}</p>}
                                            </div>
                                            <div className="message-meta-container">
                                                <span className="message-meta">
                                                    {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                                {(m.sender?._id === user.id || m.sender === user.id) && (
                                                    <span className="status-icon">✓✓</span>
                                                )}
                                            </div>
                                        </motion.div>
                                    </div>
                                );
                            })}

                            {currentChat && typingUsers[currentChat._id] && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="typing-bubble-container"
                                >
                                    <div className="typing-bubble">
                                        <div className="typing-dot"></div>
                                        <div className="typing-dot"></div>
                                        <div className="typing-dot"></div>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                        <div ref={messagesEndRef} />

                        <button
                            className={`scroll-bottom-btn ${showScrollBtn ? 'visible' : ''}`}
                            onClick={scrollToBottom}
                        >
                            ↓
                        </button>
                    </div>
                    <form className="chat-input" onSubmit={sendMessage}>
                        {selectedFile && (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="file-preview-container"
                            >
                                <div className="preview-card">
                                    {selectedFile.type.startsWith('image/') ? (
                                        <img src={URL.createObjectURL(selectedFile)} alt="preview" className="preview-image" />
                                    ) : selectedFile.type.startsWith('video/') ? (
                                        <div className="preview-file-info">
                                            <span>🎬</span>
                                            <p>{selectedFile.name}</p>
                                        </div>
                                    ) : (
                                        <div className="preview-file-info">
                                            <span>📄</span>
                                            <p>{selectedFile.name}</p>
                                        </div>
                                    )}
                                    <button type="button" className="remove-preview" onClick={() => setSelectedFile(null)}>✕</button>
                                </div>
                            </motion.div>
                        )}
                        <div className="input-actions">
                            <div className="emoji-container" ref={emojiPickerRef}>
                                <button type="button" className="action-btn" onClick={() => setShowEmojiPicker(!showEmojiPicker)}>😊</button>
                                {showEmojiPicker && (
                                    <div className="emoji-picker-wrapper">
                                        <EmojiPicker onEmojiClick={onEmojiClick} theme="light" />
                                    </div>
                                )}
                            </div>
                            <button type="button" className="action-btn" onClick={() => fileInputRef.current.click()}>📎</button>
                            <input
                                type="file"
                                ref={fileInputRef}
                                style={{ display: 'none' }}
                                accept="*/*"
                                onChange={(e) => setSelectedFile(e.target.files[0])}
                            />
                        </div>
                        <input
                            ref={inputRef}
                            type="text"
                            placeholder={selectedFile ? "Add a caption..." : "Type a message..."}
                            value={newMessage}
                            onChange={handleInputChange}
                            autoFocus
                        />
                        <button type="submit" disabled={isUploading}>
                            {isUploading ? '...' : 'Send'}
                        </button>
                    </form>
                </>
            ) : (
                <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="no-chat">
                    <div className="welcome-icon">🌌</div>
                    <h2>Your Galaxy of Chats</h2>
                    <p>Pick a friend to start a vibrant conversation or discover new people to connect with.</p>
                    <div className="stats-preview">
                        <div className="stat"><span>{friends.length}</span><label>Friends</label></div>
                        <div className="stat"><span>{requests.length}</span><label>Invites</label></div>
                    </div>
                </motion.div>
            )}
        </div>
    );
};

export default ChatWindow;
