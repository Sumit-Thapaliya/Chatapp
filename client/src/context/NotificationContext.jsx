import { createContext, useState, useCallback, useEffect } from "react";

export const NotificationContext = createContext();

export const NotificationProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);
    const [confirmDialog, setConfirmDialog] = useState(null);

    // Request Notification Permissions on Mount
    useEffect(() => {
        const requestPermissions = async () => {
            if (window.Capacitor) {
                try {
                    const { LocalNotifications } = await import('@capacitor/local-notifications');
                    const perm = await LocalNotifications.requestPermissions();
                    if (perm.display !== 'granted') {
                        console.warn('Notification permission not granted');
                    }
                } catch (e) {
                    console.error('Capacitor LocalNotifications not found or failed', e);
                }
            }
        };
        requestPermissions();
    }, []);

    const showToast = useCallback((message, type = "info") => {
        const id = Date.now();
        const newToast = { id, message, type };

        setToasts(prev => [...prev, newToast]);

        // Auto-dismiss after 4 seconds
        setTimeout(() => {
            setToasts(prev => prev.filter(toast => toast.id !== id));
        }, 4000);
    }, []);

    const removeToast = useCallback((id) => {
        setToasts(prev => prev.filter(toast => toast.id !== id));
    }, []);

    const showConfirm = useCallback((message, onConfirm, onCancel) => {
        setConfirmDialog({
            message,
            onConfirm: () => {
                onConfirm?.();
                setConfirmDialog(null);
            },
            onCancel: () => {
                onCancel?.();
                setConfirmDialog(null);
            }
        });
    }, []);

    const hideConfirm = useCallback(() => {
        setConfirmDialog(null);
    }, []);

    return (
        <NotificationContext.Provider value={{ showToast, removeToast, showConfirm, hideConfirm, toasts, confirmDialog }}>
            {children}
        </NotificationContext.Provider>
    );
};
