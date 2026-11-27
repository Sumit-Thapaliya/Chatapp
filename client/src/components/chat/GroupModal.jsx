import { motion } from "framer-motion";

const GroupModal = ({
    showCreateGroup,
    showAddMember,
    onClose,
    friends,
    selectedMembers,
    setSelectedMembers,
    newGroupName,
    setNewGroupName,
    createGroup,
    addMembers
}) => {
    if (!showCreateGroup && !showAddMember) return null;

    const isCreate = showCreateGroup;

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="modal-overlay"
            onClick={(e) => {
                if (e.target.className === 'modal-overlay') {
                    onClose();
                }
            }}
        >
            <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="group-modal"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="modal-header">
                    <h3>{isCreate ? 'Create New Group' : 'Add Members'}</h3>
                    <button onClick={onClose}>✕</button>
                </div>
                <div className="modal-body">
                    {isCreate && (
                        <div className="input-group">
                            <label>Group Name</label>
                            <input
                                type="text"
                                placeholder="Enter group name..."
                                value={newGroupName}
                                onChange={(e) => setNewGroupName(e.target.value)}
                            />
                        </div>
                    )}
                    <div className="member-selection">
                        <label>Select Friends</label>
                        <div className="friends-selection-list">
                            {friends.map(f => (
                                <div key={f._id} className="selection-item">
                                    <input
                                        type="checkbox"
                                        id={`friend-${f._id}`}
                                        checked={selectedMembers.includes(f._id)}
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                setSelectedMembers([...selectedMembers, f._id]);
                                            } else {
                                                setSelectedMembers(selectedMembers.filter(id => id !== f._id));
                                            }
                                        }}
                                    />
                                    <label htmlFor={`friend-${f._id}`}>
                                        <div className="sel-avatar">{f.username[0].toUpperCase()}</div>
                                        <span>{f.username}</span>
                                    </label>
                                </div>
                            ))}
                            {friends.length === 0 && <p className="no-friends-warning">Add some friends first!</p>}
                        </div>
                    </div>
                </div>
                <div className="modal-footer">
                    <button className="cancel-btn" onClick={onClose}>Cancel</button>
                    <button
                        className="confirm-btn"
                        onClick={isCreate ? createGroup : addMembers}
                        disabled={isCreate ? (!newGroupName.trim() || selectedMembers.length === 0) : selectedMembers.length === 0}
                    >
                        {isCreate ? 'Create Group' : 'Add Selected'}
                    </button>
                </div>
            </motion.div>
        </motion.div>
    );
};

export default GroupModal;
