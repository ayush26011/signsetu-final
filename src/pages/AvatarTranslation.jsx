import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Mic, RotateCcw, Languages, Video, Sparkles, AlertCircle, Volume2, Search, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { signVideos, signCategories } from "../data/signVideos";

const AvatarTranslation = () => {
    const [inputValue, setInputValue] = useState("");
    const [currentVideo, setCurrentVideo] = useState(null);
    const [isRecording, setIsRecording] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [showAllPills, setShowAllPills] = useState(false);
    const [activeTab, setActiveTab] = useState("Popular");

    const videoRef = useRef(null);

    // Advanced NLP Matcher: Exact match -> Substring match -> Word token match
    const findBestMatch = (text) => {
        if (!text) return null;
        const input = text.toLowerCase().trim();

        // 1. Direct exact dictionary match
        if (signVideos[input]) {
            return { word: input, video: signVideos[input], matchType: 'Exact Match' };
        }

        // 2. Direct substring search (longest match first)
        const sortedKeys = Object.keys(signVideos).sort((a, b) => b.length - a.length);
        for (const key of sortedKeys) {
            if (input.includes(key)) {
                return { word: key, video: signVideos[key], matchType: 'Smart Match' };
            }
        }

        // 3. Tokenize input words and match individual tokens
        const tokens = input.split(/\s+/).filter(Boolean);
        for (const token of tokens) {
            if (signVideos[token]) {
                return { word: token, video: signVideos[token], matchType: 'Keyword Match' };
            }
        }

        return null;
    };

    const handleTranslate = (text) => {
        const match = findBestMatch(text);
        if (match) {
            setCurrentVideo(match);
            setErrorMsg("");
        } else {
            setCurrentVideo(null);
            setErrorMsg("No avatar gesture found. Try: good morning, sorry, work, hello, dance, woman, strong");
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!inputValue.trim()) return;
        handleTranslate(inputValue);
    };

    const handleWatchAgain = () => {
        if (videoRef.current) {
            videoRef.current.currentTime = 0;
            videoRef.current.play();
        }
    };

    const handleMicClick = () => {
        const SpeechRecognition =
            window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
            alert("Your browser does not support Speech Recognition. Please try using Chrome.");
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.lang = "en-US";

        recognition.onstart = () => setIsRecording(true);
        recognition.onend = () => setIsRecording(false);

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            setInputValue(transcript);
            handleTranslate(transcript);
        };

        recognition.start();
    };

    useEffect(() => {
        if (currentVideo && videoRef.current) {
            // Smoothly update source without unmounting or tearing
            if (videoRef.current.src !== currentVideo.video) {
                videoRef.current.src = currentVideo.video;
                videoRef.current.currentTime = 0;
            }
            const playPromise = videoRef.current.play();
            if (playPromise !== undefined) {
                playPromise.catch((err) => {
                    console.log("Playback interaction or autoplay note:", err);
                });
            }
        }
    }, [currentVideo]);

    // Categorized phrases for structured, non-overlapping clean display
    const pillTabs = {
        "Popular": [
            "namaste", "dhanyawad", "shubh prabhat", "aao", "ghar", "kaam"
        ],
        "Sentences": [
            "aap sabhi ko mera namaste hai",
            "please come visit my sweet home",
            "thank you very much my friend",
            "chalo ab jaldi kaam par jao",
            "aao sab milkar nacho aur gao",
            "aaj hum sab bahut khush hain",
            "mujhe maaf kar dijiye kripya",
            "woh ladka bahut tagda hai"
        ],
        "All Signs": [
            "namaste", "dhanyawad", "shubh prabhat", "shukriya", "aao",
            "ghar", "maaf", "kaam", "jao", "tagda", "nacho", "ladki",
            "hello", "thank you", "good morning", "sorry", "work", "power", "happy"
        ]
    };

    const currentPills = pillTabs[activeTab] || pillTabs["Popular"];
    const displayedPills = showAllPills ? currentPills : currentPills.slice(0, 6);

    return (
        <div className="avatar-translation-page" style={{ padding: "1rem" }}>
            <motion.div
                className="glass-card"
                style={{
                    padding: "2rem",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "2rem",
                    background: "var(--color-primary)",
                    color: "#FFF"
                }}
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
            >
                <div>
                    <h2 style={{ color: "#FFF", margin: "0 0 0.5rem 0", display: "flex", alignItems: "center", gap: "0.75rem" }}>
                        <Languages size={28} />
                        Avatar Live Translation
                    </h2>
                    <p style={{ opacity: 0.8, margin: 0 }}>
                        Type or speak a phrase and instantly view the matching 3D sign avatar in real time.
                    </p>
                </div>

                <div style={{ display: "flex", gap: "2rem" }}>
                    <div style={{ textAlign: "center" }}>
                        <div style={{ fontSize: "2rem", fontWeight: 800 }}>AI</div>
                        <div style={{ fontSize: "0.85rem", opacity: 0.8 }}>Natural NLP</div>
                    </div>
                    <div style={{ textAlign: "center" }}>
                        <div style={{ fontSize: "2rem", fontWeight: 800 }}>Live</div>
                        <div style={{ fontSize: "0.85rem", opacity: 0.8 }}>Voice & Text</div>
                    </div>
                </div>
            </motion.div>

            <div style={{ display: "flex", gap: "1.5rem", alignItems: "stretch", flexWrap: "wrap" }}>
                {/* Left: Video Player */}
                <motion.div
                    className="glass-card"
                    style={{
                        flex: 1.3,
                        minWidth: "320px",
                        display: "flex",
                        flexDirection: "column",
                        overflow: "hidden"
                    }}
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                >
                    <div
                        style={{
                            padding: "1.5rem",
                            borderBottom: "1px solid var(--glass-border)",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center"
                        }}
                    >
                        <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: "0.5rem" }}>
                            <Video size={22} color="var(--color-primary)" />
                            Avatar Preview
                        </h3>

                        {currentVideo && (
                            <button
                                className="btn btn-secondary"
                                onClick={handleWatchAgain}
                                style={{ padding: "0.6rem 1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}
                            >
                                <RotateCcw size={16} />
                                Watch Again
                            </button>
                        )}
                    </div>

                    <div
                        style={{
                            padding: "1.5rem",
                            display: "flex",
                            flexDirection: "column",
                            gap: "1rem",
                            flex: 1
                        }}
                    >
                        <div
                            style={{
                                position: "relative",
                                overflow: "hidden",
                                borderRadius: "18px",
                                background: "#000",
                                border: "1px solid var(--glass-border)",
                                aspectRatio: "16 / 9",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center"
                            }}
                        >
                            <video
                                ref={videoRef}
                                autoPlay
                                muted
                                loop
                                playsInline
                                preload="auto"
                                className="no-tilt"
                                style={{
                                    width: "100%",
                                    height: "100%",
                                    objectFit: "cover",
                                    borderRadius: "18px",
                                    background: "#FFF",
                                    display: currentVideo ? "block" : "none"
                                }}
                            />
                            {!currentVideo && (
                                <div
                                    style={{
                                        textAlign: "center",
                                        color: "var(--color-text-muted)",
                                        padding: "2rem",
                                        display: "flex",
                                        flexDirection: "column",
                                        alignItems: "center",
                                        gap: "0.75rem"
                                    }}
                                >
                                    <Video size={56} opacity={0.5} color="var(--color-primary)" />
                                    {errorMsg ? (
                                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem" }}>
                                            <AlertCircle size={22} color="#FF6B6B" />
                                            <p style={{ color: "#d9534f", fontWeight: 600, margin: 0 }}>{errorMsg}</p>
                                        </div>
                                    ) : (
                                        <p style={{ margin: 0, color: "var(--color-text-muted)" }}>
                                            Select a phrase or type a message to see the avatar sign!
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>

                        {currentVideo && (
                            <div
                                style={{
                                    background: "rgba(79, 62, 52, 0.05)",
                                    borderRadius: "14px",
                                    padding: "1rem 1.2rem",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    gap: "1rem"
                                }}
                            >
                                <div>
                                    <div style={{ fontSize: "0.8rem", color: "var(--color-text-muted)", marginBottom: "0.25rem" }}>
                                        Current Match ({currentVideo.matchType})
                                    </div>
                                    <div style={{ fontSize: "1.2rem", fontWeight: 700, textTransform: "capitalize", color: "var(--color-primary)" }}>
                                        {currentVideo.word}
                                    </div>
                                </div>

                                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--color-primary)", fontWeight: 600 }}>
                                    <Sparkles size={18} />
                                    <span style={{ fontSize: "0.9rem" }}>Avatar Active</span>
                                </div>
                            </div>
                        )}
                    </div>
                </motion.div>

                {/* Right: Translate Input & Dictionary */}
                <motion.div
                    className="glass-card"
                    style={{
                        flex: 1,
                        minWidth: "320px",
                        display: "flex",
                        flexDirection: "column",
                        overflow: "hidden"
                    }}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                >
                    <div
                        style={{
                            padding: "1.5rem",
                            borderBottom: "1px solid var(--glass-border)"
                        }}
                    >
                        <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: "0.5rem" }}>
                            <Languages size={20} />
                            Translate Input
                        </h3>
                    </div>

                    <div
                        style={{
                            padding: "1.5rem",
                            display: "flex",
                            flexDirection: "column",
                            gap: "1rem",
                            flex: 1
                        }}
                    >
                        <p style={{ margin: 0, color: "var(--color-text-muted)", fontSize: "0.95rem", lineHeight: 1.5 }}>
                            Enter a phrase, greeting, emotion, or action. Natural English and common Hindi phrases are supported.
                        </p>

                        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                            <div
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "0.75rem",
                                    background: "rgba(255,255,255,0.7)",
                                    border: "1px solid var(--glass-border)",
                                    borderRadius: "16px",
                                    padding: "0.75rem 1rem"
                                }}
                            >
                                <input
                                    type="text"
                                    placeholder="Type a word or sentence..."
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    style={{
                                        flex: 1,
                                        background: "transparent",
                                        border: "none",
                                        outline: "none",
                                        fontSize: "1rem",
                                        color: "var(--color-text-main)"
                                    }}
                                />

                                <button
                                    type="button"
                                    onClick={handleMicClick}
                                    className="icon-btn"
                                    title="Voice Input"
                                    style={{
                                        background: isRecording ? "#FF4D4F" : "transparent",
                                        color: isRecording ? "#FFF" : "var(--color-text-muted)",
                                        borderRadius: "12px",
                                        padding: "0.55rem"
                                    }}
                                >
                                    <Mic size={18} />
                                </button>
                            </div>

                            <button
                                type="submit"
                                disabled={!inputValue.trim()}
                                className="btn btn-primary w-100"
                                style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}
                            >
                                <Send size={18} />
                                Translate Now
                            </button>
                        </form>

                        {/* Clean Categorized Quick Expressions Box */}
                        <div
                            style={{
                                marginTop: "0.5rem",
                                background: "rgba(79, 62, 52, 0.04)",
                                borderRadius: "16px",
                                padding: "1.1rem",
                                border: "1px solid var(--glass-border)"
                            }}
                        >
                            {/* Header with Title and Tabs */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.85rem", flexWrap: "wrap", gap: "0.5rem" }}>
                                <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--color-primary)" }}>
                                    Quick Expressions
                                </span>

                                {/* Tab Selector */}
                                <div style={{ display: "flex", gap: "0.3rem", background: "rgba(0,0,0,0.04)", padding: "0.2rem", borderRadius: "10px" }}>
                                    {["Popular", "Sentences", "All Signs"].map((tab) => (
                                        <button
                                            key={tab}
                                            type="button"
                                            onClick={() => {
                                                setActiveTab(tab);
                                                setShowAllPills(false);
                                            }}
                                            style={{
                                                border: "none",
                                                background: activeTab === tab ? "var(--color-primary)" : "transparent",
                                                color: activeTab === tab ? "#FFF" : "var(--color-text-muted)",
                                                borderRadius: "8px",
                                                padding: "0.25rem 0.55rem",
                                                fontSize: "0.75rem",
                                                fontWeight: 600,
                                                cursor: "pointer",
                                                transition: "all 0.15s ease"
                                            }}
                                        >
                                            {tab}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Pill Container with Clean Flow Layout */}
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", maxHeight: showAllPills ? "220px" : "auto", overflowY: showAllPills ? "auto" : "visible", paddingBottom: "0.25rem" }}>
                                {displayedPills.map((item) => (
                                    <button
                                        key={item}
                                        type="button"
                                        onClick={() => {
                                            setInputValue(item);
                                            handleTranslate(item);
                                        }}
                                        style={{
                                            border: currentVideo?.word === item ? "2px solid var(--color-primary)" : "1px solid rgba(79, 62, 52, 0.15)",
                                            background: currentVideo?.word === item ? "var(--color-primary)" : "#FFF",
                                            color: currentVideo?.word === item ? "#FFF" : "var(--color-text-main)",
                                            borderRadius: "999px",
                                            padding: "0.4rem 0.85rem",
                                            fontSize: "0.8rem",
                                            cursor: "pointer",
                                            fontWeight: 500,
                                            whiteSpace: "normal",
                                            textAlign: "left",
                                            lineHeight: 1.3,
                                            boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
                                            transition: "all 0.15s ease"
                                        }}
                                    >
                                        {item}
                                    </button>
                                ))}
                            </div>

                            {/* View More / Show Less Toggle Button */}
                            {currentPills.length > 6 && (
                                <button
                                    type="button"
                                    onClick={() => setShowAllPills(!showAllPills)}
                                    style={{
                                        marginTop: "0.75rem",
                                        width: "100%",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: "0.35rem",
                                        background: "transparent",
                                        border: "none",
                                        color: "var(--color-primary)",
                                        fontSize: "0.8rem",
                                        fontWeight: 600,
                                        cursor: "pointer",
                                        padding: "0.35rem 0"
                                    }}
                                >
                                    {showAllPills ? (
                                        <>Show Less <ChevronUp size={15} /></>
                                    ) : (
                                        <>View More ({currentPills.length - 6} more) <ChevronDown size={15} /></>
                                    )}
                                </button>
                            )}
                        </div>

                        {/* Helper tip */}
                        <div
                            style={{
                                marginTop: "auto",
                                padding: "0.85rem",
                                borderRadius: "14px",
                                background: "rgba(198, 172, 143, 0.18)",
                                color: "var(--color-text-main)",
                                fontSize: "0.85rem",
                                display: "flex",
                                alignItems: "center",
                                gap: "0.5rem"
                            }}
                        >
                            <Sparkles size={16} color="var(--color-primary)" />
                            <span>Try saying or typing <strong>"hello"</strong>, <strong>"sorry"</strong>, <strong>"office"</strong>, or <strong>"namaste"</strong>!</span>
                        </div>
                    </div>
                </motion.div>
            </div>
        </div>
    );
};

export default AvatarTranslation;