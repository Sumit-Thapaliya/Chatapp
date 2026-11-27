import { motion, AnimatePresence } from "framer-motion";

const ChatSidebar = ({
    user,
    requests,
    friends,
    groups,
    onlineUsers,
    unreadMessages,
    activeTab,
    setActiveTab,
    handleChatSelect,
    searchQuery,
    setSearchQuery,
    handleSearch,
    searchResults,
    sendRequest,
    acceptRequest,
    rejectRequest,

    setShowProfile,
    showProfile,
    setShowCreateGroup,
    showNotifications,
    setShowNotifications,
    currentChat
}) => {
    return (
        <>
            <div className="mesh-bg"></div>
            <motion.div
                initial={{ x: -50, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                className="sidebar"
            >
                <div className="sidebar-header">
                    <h3>Messages</h3>
                    <div className="sidebar-actions">
                        <div className="notification-container">
                            <button
                                className={`notification-btn ${requests.length > 0 ? 'has-notifications' : ''}`}
                                onClick={() => setShowNotifications(!showNotifications)}
                                title="Notifications"
                            >
                                🔔
                                {requests.length > 0 && <span className="notification-badge">{requests.length}</span>}
                            </button>

                            <AnimatePresence>
                                {showNotifications && (
                                    <motion.div
                                        initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.95, y: 10 }}
                                        className="notifications-dropdown"
                                    >
                                        <div className="dropdown-header">
                                            <span>Friend Requests</span>
                                        </div>
                                        <div className="dropdown-content">
                                            {requests.length > 0 ? (
                                                requests.filter(r => r.from && r.from.username).map(r => (
                                                    <div key={r._id} className="dropdown-item">
                                                        <div className="item-user">
                                                            <div className="item-avatar">
                                                                {r.from.username[0].toUpperCase()}
                                                            </div>
                                                            <div className="item-info">
                                                                <span className="item-name">{r.from.username}</span>
                                                                <span className="item-text">sent you a request</span>
                                                            </div>
                                                        </div>
                                                        <div className="item-actions">
                                                            <button className="dropdown-acc-btn" onClick={() => acceptRequest(r._id)}>Accept</button>
                                                            <button className="dropdown-rej-btn" onClick={() => rejectRequest(r._id)}>✕</button>
                                                        </div>
                                                    </div>
                                                ))
                                            ) : (
                                                <div className="empty-notifications">
                                                    No new requests ✨
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        <button className="profile-toggle" onClick={() => setShowProfile(!showProfile)}>
                            {user?.username?.[0]?.toUpperCase()}
                        </button>
                    </div>
                </div>
                <div className="search-users">
                    <input
                        type="text"
                        placeholder="Search for people..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    />
                    <button onClick={handleSearch}>Search</button>
                </div>

                {searchResults.length > 0 && (
                    <div className="search-results">
                        <h4>Discovery</h4>
                        <div className="search-grid">
                            {searchResults.map(u => (
                                <motion.div
                                    key={u._id}
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="search-card"
                                >
                                    <div className="card-avatar">
                                        {u.username[0].toUpperCase()}
                                    </div>
                                    <div className="card-info">
                                        <span className="card-name">{u.username}</span>
                                        <button className="add-btn" onClick={() => sendRequest(u._id)}>
                                            Request
                                        </button>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="sidebar-tabs">
                    <button
                        className={`tab-btn ${activeTab === 'friends' ? 'active' : ''}`}
                        onClick={() => setActiveTab('friends')}
                    >
                        Friends
                    </button>
                    <button
                        className={`tab-btn ${activeTab === 'groups' ? 'active' : ''}`}
                        onClick={() => setActiveTab('groups')}
                    >
                        Groups
                    </button>
                </div>

                <div className="sidebar-content">
                    {activeTab === 'friends' ? (
                        <div className="friends-list">
                            {requests.length > 0 && (
                                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="pending-section">
                                    <h4>Requests ({requests.length})</h4>
                                    {requests.filter(r => r.from && r.from.username).map(r => (
                                        <div key={r._id} className="request-item">
                                            <span>{r.from.username}</span>
                                            <div className="request-btns">
                                                <button className="acc-btn" onClick={() => acceptRequest(r._id)}>Accept</button>
                                                <button className="rej-btn" onClick={() => rejectRequest(r._id)}>✕</button>
                                            </div>
                                        </div>
                                    ))}
                                </motion.div>
                            )}

                            <h4>Conversations</h4>
                            <div className="conversations-grid">
                                {friends.map((f, i) => (
                                    <motion.div
                                        key={f._id}
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: i * 0.05 }}
                                        className={`friend-item ${currentChat?._id === f._id && !currentChat.isGroup ? 'active' : ''} ${unreadMessages[f._id] ? 'has-unread' : ''}`}
                                        onClick={() => handleChatSelect(f, false)}
                                    >
                                        <div className="avatar-placeholder">
                                            {f.username[0].toUpperCase()}
                                            {onlineUsers.includes(f._id) && <span className="online-dot" />}
                                            {unreadMessages[f._id] > 0 && (
                                                <div className="unread-badge">{unreadMessages[f._id]}</div>
                                            )}
                                        </div>
                                        <div className="friend-info">
                                            <span className="name">{f.username}</span>
                                            <span className="status-text">
                                                {unreadMessages[f._id]
                                                    ? <span style={{ color: 'var(--primary)', fontWeight: '700' }}>{unreadMessages[f._id]} new messages</span>
                                                    : (onlineUsers.includes(f._id) ? 'Active Now' : 'Last seen recently')
                                                }
                                            </span>
                                        </div>
                                    </motion.div>
                                ))}
                            </div>
                            {friends.length === 0 && <p className="empty-msg">No friends yet. Start searching!</p>}
                        </div>
                    ) : (
                        <div className="groups-list">
                            <button className="create-group-btn" onClick={() => setShowCreateGroup(true)}>
                                + Create New Group
                            </button>
                            <div className="conversations-grid">
                                {groups.map((g, i) => (
                                    <motion.div
                                        key={g._id}
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: i * 0.05 }}
                                        className={`friend-item group-item ${currentChat?._id === g._id && currentChat.isGroup ? 'active' : ''}`}
                                        onClick={() => handleChatSelect(g, true)}
                                    >
                                        <div className="avatar-placeholder group-avatar">
                                            🏘️
                                        </div>
                                        <div className="friend-info">
                                            <span className="name">{g.name}</span>
                                            <span className="status-text">{g.members.length} members</span>
                                        </div>
                                    </motion.div>
                                ))}
                            </div>
                            {groups.length === 0 && <p className="empty-msg">No groups yet. Create one!</p>}
                        </div>
                    )}
                </div>
            </motion.div>
        </>
    );
};

export default ChatSidebar;
