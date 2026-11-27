import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import '../../styles/CallInterface.css';

const iceServers = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
    ],
};

const CallInterface = ({
    socket,
    user,
    targetUser, // The user we are calling (if initiator)
    incomingCallData, // { from, signal, name, isVideo } (if receiver)
    isInitiator,
    onEndCall, // Callback to close the interface
}) => {
    console.log("CallInterface Mounted", { isInitiator, targetUser });
    const [stream, setStream] = useState(null);
    const [callAccepted, setCallAccepted] = useState(false);
    const [remoteStream, setRemoteStream] = useState(null);
    const [isMuted, setIsMuted] = useState(false);
    const [callStatus, setCallStatus] = useState(isInitiator ? 'calling' : 'incoming'); // calling, incoming, connected, ended

    const peerConnection = useRef(null);

    const cleanup = () => {
        console.log("[CALL_UI] Running cleanup");
        if (stream) {
            stream.getTracks().forEach((track) => track.stop());
        }
        if (peerConnection.current) {
            peerConnection.current.close();
            peerConnection.current = null;
        }
        onEndCall();
    };

    // Initial Setup (Listeners & PC creation)
    useEffect(() => {
        console.log("[CALL_UI] Component Mounted. isInitiator:", isInitiator);

        // Setup Peer Connection
        peerConnection.current = new RTCPeerConnection(iceServers);

        // Handle ICE candidates
        peerConnection.current.onicecandidate = (event) => {
            if (event.candidate) {
                const targetId = isInitiator ? targetUser._id : incomingCallData.from;
                socket.emit("ice_candidate", {
                    to: String(targetId).toLowerCase(),
                    candidate: event.candidate
                });
            }
        };

        // Handle Track event (Remote Stream)
        peerConnection.current.ontrack = (event) => {
            console.log("[CALL_UI] Remote audio stream received");
            setRemoteStream(event.streams[0]);
        };

        // Listen for socket events
        socket.on("ice_candidate", (candidate) => {
            if (peerConnection.current) {
                peerConnection.current.addIceCandidate(new RTCIceCandidate(candidate))
                    .catch(e => console.error("Error adding candidate", e));
            }
        });

        socket.on("call_accepted", (signal) => {
            console.log("[CALL_UI] Call accepted by remote");
            setCallAccepted(true);
            setCallStatus('connected');
            peerConnection.current.setRemoteDescription(new RTCSessionDescription(signal))
                .catch(e => console.error("Error setting remote description", e));
        });

        socket.on("end_call", () => {
            console.log("[CALL_UI] Call ended by remote");
            cleanup();
        });

        // If we are the initiator, start the process
        if (isInitiator) {
            setupInitiator();
        }

        return () => {
            socket.off("ice_candidate");
            socket.off("call_accepted");
            socket.off("end_call");
            cleanup();
        };
    }, []);

    const setupInitiator = async () => {
        try {
            console.log("[CALL_UI] Initiator: Requesting audio device");
            const currentStream = await navigator.mediaDevices.getUserMedia({
                video: false,
                audio: true
            });

            if (!peerConnection.current) {
                console.log("[CALL_UI] PeerConnection cleared during media request");
                currentStream.getTracks().forEach(t => t.stop());
                return;
            }

            setStream(currentStream);

            currentStream.getTracks().forEach((track) => {
                if (peerConnection.current) {
                    peerConnection.current.addTrack(track, currentStream);
                }
            });

            const offer = await peerConnection.current.createOffer();
            if (!peerConnection.current) return;

            await peerConnection.current.setLocalDescription(offer);
            if (!peerConnection.current) return;

            const targetId = String(targetUser._id || targetUser.id).toLowerCase();
            const fromId = String(user.id || user._id).toLowerCase();

            console.log("%c[DIAGNOSTIC] Calling Target ID: " + targetId, "color: #ff9900; font-weight: bold; font-size: 14px;");
            console.log(`[CALL_UI] Connection Status: ${socket.connected ? 'Connected' : 'Disconnected'}`);
            console.log(`[CALL_UI] Sending offer to ${targetId}`);

            if (!socket.connected) {
                console.warn("[CALL_UI] Socket is disconnected! Signal may be delayed or lost.");
            }

            socket.emit("call_user", {
                userToCall: targetId,
                signalData: offer,
                from: fromId,
                name: user.username,
                isVideo: false
            });
        } catch (err) {
            console.error("[CALL_ERROR] Initiator media error:", err);
            onEndCall();
        }
    };

    const answerCall = async () => {
        try {
            setCallAccepted(true);
            setCallStatus('connected');
            console.log("[CALL_UI] Answer: Requesting audio device");

            // 1. Get local stream first
            let currentStream;
            try {
                currentStream = await navigator.mediaDevices.getUserMedia({
                    video: false,
                    audio: true
                });

                if (peerConnection.current) {
                    setStream(currentStream);
                    currentStream.getTracks().forEach((track) => {
                        if (peerConnection.current) {
                            peerConnection.current.addTrack(track, currentStream);
                        }
                    });
                } else {
                    currentStream.getTracks().forEach(t => t.stop());
                }
            } catch (mediaErr) {
                console.warn("[CALL_UI] Media access failed, continuing as receive-only", mediaErr);
            }

            // 2. Set remote and create answer
            const pc = peerConnection.current;
            if (!pc) return;

            await pc.setRemoteDescription(new RTCSessionDescription(incomingCallData.signal));
            if (!peerConnection.current) return;

            const answer = await pc.createAnswer();
            if (!peerConnection.current) return;

            await pc.setLocalDescription(answer);
            if (!peerConnection.current) return;

            const targetId = String(incomingCallData.from).toLowerCase();
            console.log(`[CALL_UI] Sending answer to ${targetId}`);
            socket.emit("answer_call", {
                signal: answer,
                to: targetId
            });
        } catch (err) {
            console.error("[CALL_ERROR] Answer sequence error:", err);
            cleanup();
        }
    };

    // Remote Audio Stream (Invisible audio element for voice calls)
    useEffect(() => {
        if (remoteStream) {
            const audio = new Audio();
            audio.srcObject = remoteStream;
            audio.play().catch(e => console.error("Remote audio play failed", e));
            return () => {
                audio.pause();
                audio.srcObject = null;
            };
        }
    }, [remoteStream, callAccepted]);

    // Ringtone Logic
    useEffect(() => {
        const ringtone = new Audio('https://assets.mixkit.co/active_storage/sfx/1359/1359-preview.mp3');
        ringtone.loop = true;

        if (!isInitiator && !callAccepted) {
            ringtone.play().catch(e => console.warn("Ringtone blocked:", e));
        }

        return () => {
            ringtone.pause();
            ringtone.currentTime = 0;
        };
    }, [isInitiator, callAccepted]);

    const leaveCall = () => {
        const targetId = isInitiator ? targetUser._id : incomingCallData.from;
        socket.emit("end_call", { to: targetId });
        cleanup();
    };

    const toggleMute = () => {
        if (stream) {
            stream.getAudioTracks()[0].enabled = !stream.getAudioTracks()[0].enabled;
            setIsMuted(!stream.getAudioTracks()[0].enabled);
        }
    };

    return (
        <div className="call-interface-overlay">
            <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="call-card voice-mode"
            >
                <div className="call-identity-container">
                    <div className="caller-avatar-pulse large">
                        {isInitiator ? targetUser.username[0] : incomingCallData.name[0]}
                    </div>
                </div>

                {/* Call Info / Status */}
                <div className="call-status-info">
                    <h3>{isInitiator ? targetUser.username : incomingCallData.name}</h3>
                    <p>
                        {callAccepted
                            ? (isMuted ? "Muted" : "Voice Call Active")
                            : (isInitiator ? "Calling..." : "Incoming Voice Call...")}
                    </p>
                </div>

                {/* Controls */}
                <div className="call-controls">
                    <button className={`control-btn ${isMuted ? 'active' : ''}`} onClick={toggleMute}>
                        {isMuted ? '🔇' : '🎤'}
                    </button>

                    {!callAccepted && !isInitiator && (
                        <button className="control-btn answer-btn" onClick={answerCall}>
                            📞
                        </button>
                    )}

                    <button className="control-btn end-btn" onClick={leaveCall}>
                        ☎️
                    </button>
                </div>
            </motion.div>
        </div>
    );
};

export default CallInterface;
