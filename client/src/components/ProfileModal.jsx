import { useState } from 'react';

const ProfileModal = ({ isOpen, onClose, currentUser, onUpdateUsername, onDeleteAccount }) => {
    const [newUsername, setNewUsername] = useState(currentUser || '');
    const [isEditing, setIsEditing] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    if (!isOpen) return null;

    const handleUpdate = () => {
        if (newUsername.trim() && newUsername !== currentUser) {
            setIsLoading(true);
            setError('');
            // Call parent handler
            onUpdateUsername(newUsername)
                .then(() => {
                    setIsEditing(false);
                    onClose();
                })
                .catch(err => setError(err.message || 'Failed to update'))
                .finally(() => setIsLoading(false));
        }
    };

    const handleDelete = () => {
        if (window.confirm("Are you sure you want to delete your account? This cannot be undone.")) {
            setIsLoading(true);
            onDeleteAccount()
                .catch(err => setError(err.message || 'Failed to delete'))
                .finally(() => setIsLoading(false));
        }
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h3>Profile Settings</h3>
                    <button className="close-btn" onClick={onClose}>&times;</button>
                </div>

                <div className="modal-body">
                    {error && <div className="error-msg">{error}</div>}

                    <div className="profile-section">
                        <label>Username</label>
                        <div className="input-group">
                            {isEditing ? (
                                <input
                                    type="text"
                                    value={newUsername}
                                    onChange={(e) => setNewUsername(e.target.value)}
                                    autoFocus
                                />
                            ) : (
                                <span className="username-display">{currentUser}</span>
                            )}

                            {isEditing ? (
                                <div className="action-buttons">
                                    <button onClick={handleUpdate} disabled={isLoading} className="save-btn">Save</button>
                                    <button onClick={() => { setIsEditing(false); setNewUsername(currentUser); }} className="cancel-btn">Cancel</button>
                                </div>
                            ) : (
                                <button onClick={() => setIsEditing(true)} className="edit-btn">Edit</button>
                            )}
                        </div>
                    </div>

                    <div className="danger-zone">
                        <h4>Danger Zone</h4>
                        <button onClick={handleDelete} disabled={isLoading} className="delete-btn">
                            {isLoading ? 'Deleting...' : 'Delete Account'}
                        </button>
                    </div>
                </div>
            </div>
            <style>{`
                .modal-overlay {
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background-color: rgba(0, 0, 0, 0.7);
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    z-index: 1000;
                }
                .modal-content {
                    background-color: var(--bg-primary);
                    border: 1px solid var(--border);
                    border-radius: 8px;
                    width: 90%;
                    max-width: 400px;
                    padding: 20px;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.5);
                }
                .modal-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 20px;
                }
                .modal-header h3 {
                    margin: 0;
                    font-size: 18px;
                }
                .close-btn {
                    font-size: 24px;
                    color: var(--text-secondary);
                }
                .close-btn:hover {
                    color: var(--text-primary);
                }
                .profile-section {
                    margin-bottom: 30px;
                }
                .profile-section label {
                    display: block;
                    font-size: 12px;
                    color: var(--text-secondary);
                    margin-bottom: 5px;
                }
                .input-group {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    justify-content: space-between;
                }
                .username-display {
                    font-size: 16px;
                    font-weight: 500;
                }
                .input-group input {
                    background: var(--bg-input);
                    border: 1px solid var(--border);
                    padding: 8px;
                    border-radius: 4px;
                    color: white;
                    flex-grow: 1;
                }
                .action-buttons {
                    display: flex;
                    gap: 5px;
                }
                .edit-btn, .cancel-btn {
                    color: var(--text-secondary);
                    font-size: 14px;
                }
                .edit-btn:hover, .cancel-btn:hover {
                    text-decoration: underline;
                }
                .save-btn {
                    color: var(--accent);
                    font-size: 14px;
                }
                .save-btn:hover {
                    color: var(--accent-hover);
                }
                .danger-zone {
                    border-top: 1px solid var(--border);
                    padding-top: 20px;
                }
                .danger-zone h4 {
                    font-size: 14px;
                    color: #ff6347;
                    margin: 0 0 10px 0;
                }
                .delete-btn {
                    background-color: rgba(255, 99, 71, 0.1);
                    color: #ff6347;
                    padding: 10px;
                    border-radius: 4px;
                    width: 100%;
                    border: 1px solid #ff6347;
                }
                .delete-btn:hover:not(:disabled) {
                    background-color: #ff6347;
                    color: white;
                }
                .error-msg {
                    color: #ff6347;
                    margin-bottom: 10px;
                    font-size: 14px;
                }
            `}</style>
        </div>
    );
};

export default ProfileModal;
