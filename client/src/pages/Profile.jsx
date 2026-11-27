import { useContext, useState } from "react";
import { AuthContext } from "../context/AuthContext";
import { NotificationContext } from "../context/NotificationContext";
import axios from "axios";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import "../styles/Profile.css";

const Profile = () => {
    const { user, logout, updateUser } = useContext(AuthContext);
    const { showToast, showConfirm } = useContext(NotificationContext);
    const [status, setStatus] = useState(user?.status || "Hey there! I am using Chat App");
    const [isEditing, setIsEditing] = useState(false);
    const navigate = useNavigate();
    const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";

    const handleDelete = async () => {
        showConfirm(
            "Are you sure you want to delete your account? This cannot be undone.",
            async () => {
                try {
                    await axios.delete(`${apiUrl}/api/users/delete`, {
                        headers: { "x-auth-token": localStorage.getItem("token") },
                    });
                    logout();
                    navigate("/login");
                } catch (err) {
                    showToast("Error deleting account", "error");
                }
            }
        );
    };

    const handleUpdateStatus = async () => {
        try {
            const res = await axios.put(`${apiUrl}/api/users/profile`, { status }, {
                headers: { "x-auth-token": localStorage.getItem("token") },
            });
            updateUser({
                ...user,
                status: res.data.status
            });
            showToast("Status updated successfully!", "success");
            setIsEditing(false);
        } catch (err) {
            showToast("Error updating status", "error");
        }
    };

    return (
        <div className="profile-page">
            <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="profile-container"
            >
                <div className="profile-header">
                    <div className="profile-avatar">
                        {user?.username?.[0]?.toUpperCase()}
                    </div>
                    <h1>{user?.username}</h1>
                    <p className="user-id">ID: {user?.id}</p>
                </div>

                <div className="profile-card">
                    <div className="info-row status-row">
                        <span className="label">Status</span>
                        {isEditing ? (
                            <div className="status-edit">
                                <input
                                    type="text"
                                    value={status}
                                    onChange={(e) => setStatus(e.target.value)}
                                    maxLength={100}
                                    autoFocus
                                />
                                <div className="status-btns">
                                    <button onClick={handleUpdateStatus} className="save-btn">Save</button>
                                    <button onClick={() => setIsEditing(false)} className="cancel-btn">Cancel</button>
                                </div>
                            </div>
                        ) : (
                            <div className="status-display" onClick={() => setIsEditing(true)}>
                                <span className="value">{user?.status || "Tap to set status..."}</span>
                                <span className="edit-icon">✎</span>
                            </div>
                        )}
                    </div>
                    <div className="info-row">
                        <span className="label">Account Status</span>
                        <span className="value active">Verified</span>
                    </div>
                </div>

                <div className="profile-actions">
                    <Link to="/" className="back-btn">Back to Chat</Link>
                    <button onClick={logout} className="logout-btn">Log Out</button>
                    <button onClick={handleDelete} className="delete-btn">Delete Account</button>
                </div>
            </motion.div>
        </div>
    );
};

export default Profile;
