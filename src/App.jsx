import React, { useEffect, useRef, useState } from 'react';
import { supabase } from "./supabaseClient";
import "./index.css";

function renderVal(v) {
  if (v === null || v === undefined || typeof v === "boolean") return "";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map(renderVal).filter(Boolean).join(", ");
  if (typeof v === "object") {
    if (v.email && typeof v.email === "string") return v.email;
    if (v.name && typeof v.name === "string") return v.name;
    if (v.title && typeof v.title === "string") return v.title;
    const keys = Object.keys(v);
    if (keys.length === 0) return "";
    return keys.map((k) => `${k}: ${renderVal(v[k])}`).join(", ");
  }
  return String(v);
}


function toSafeText(val) {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof val === "object") {
    if (val.message) return String(val.message);
    try { return JSON.stringify(val); } catch { return ""; }
  }
  return String(val);
}


function safeStr(v) {
  if (!v) return "";
  if (typeof v === "string") return v;
  if (typeof v === "object") return v.message ? String(v.message) : JSON.stringify(v);
  return String(v);
}


const INITIAL_POSTS = [
  { id: "init-1", user: "Maya Chen", loc: "Swiss Alps · 24m", cap: "Sometimes the best way to reconnect is to disconnect." },
  { id: "init-2", user: "Aarav Verma", loc: "Jaipur · 2h", cap: "Night sky views and calm vibes on snakelive." },
];

const STREAMS = [
  { id: 1, title: "Late Night Gaming & Chill", plat: "YouTube Live", url: "https://youtube.com" },
  { id: 2, title: "Live Coding & Tech Talk", plat: "Twitch", url: "https://twitch.tv" },
  { id: 3, title: "Weekend IRL Vibes", plat: "Kick", url: "https://kick.com" },
  { id: 4, title: "Creator Live Q&A", plat: "Facebook Live", url: "https://facebook.com" },
];


const MUSIC_SEEN_KEY = "snakelive_music_welcome_seen_v1";
const MUSIC_SUGGESTIONS_KEY = "snakelive_song_suggestions_v1";
const DEFAULT_MUSIC_TRACKS = [
  {
    id: "track-1",
    title: "Late Night Vibes",
    artist: "Snakelive Music",
    src: "/Snakelive-/music/track1.mp3",
  },
  {
    id: "track-2",
    title: "Chill Session",
    artist: "Snakelive Music",
    src: "/Snakelive-/music/track2.mp3",
  },
];

function MusicModal({ isOpen, onClose, onOpen, isPlaying, setIsPlaying, creatorTrack, isCreator }) {
  const audioRef = useRef(null);
  const [baseTracks, setBaseTracks] = useState(DEFAULT_MUSIC_TRACKS);
  const tracks = creatorTrack ? [creatorTrack, ...baseTracks] : baseTracks;
  const setTracks = setBaseTracks;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showSuggestForm, setShowSuggestForm] = useState(false);
  const [songTitle, setSongTitle] = useState("");
  const [artistName, setArtistName] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const toSafeText = (val) => {
      if (!val) return "";
      if (typeof val === "string") return val;
      if (typeof val === "object" && val.message) return String(val.message);
      return String(val);
    };
const handleGoogleLogin = async () => {
  setAuthError("");
  setAuthMessage("");
  setAuthLoading(true);

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/snakelive/`,
    },
  });

  if (error) {
    setAuthError(error.message);
    setAuthLoading(false);
  }
};

const handleEmailAuth = async (e) => {
  e.preventDefault();
  setAuthError("");
  setAuthMessage("");
  setAuthLoading(true);

  if (authMode === "signup") {
    const { error } = await supabase.auth.signUp({
      email: authEmail,
      password: authPassword,
    });
    if (error) setAuthError(error.message);
    else setAuthMessage("Account ban gaya! Email verification link check karein.");
  } else {
    const { error } = await supabase.auth.signInWithPassword({
      email: authEmail,
      password: authPassword,
    });
    if (error) setAuthError(error.message);
  }

  setAuthLoading(false);
};

const handleLogout = async () => {
  await supabase.auth.signOut();
};

  useEffect(() => {
    const seen = localStorage.getItem(MUSIC_SEEN_KEY);
    if (!seen) {
      localStorage.setItem(MUSIC_SEEN_KEY, "true");
      onOpen();
    }
  }, [onOpen]);

  const currentTrack = tracks[currentIndex] || DEFAULT_MUSIC_TRACKS[0];

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.play().catch(() => {
        setIsPlaying(false);
        setStatusMsg("Audio file nahi mili—public/music/ mein .mp3 check karein.");
      });
    } else {
      audio.pause();
    }
  }, [isPlaying, currentIndex, currentTrack?.src, setIsPlaying]);

  const handlePlayMusic = () => {
    setStatusMsg("");
    setIsPlaying(true);
    onClose();
  };

  const handleNextTrack = () => {
    setStatusMsg("");
    setCurrentIndex((prev) => (prev + 1) % tracks.length);
    setIsPlaying(true);
  };

  const handleSuggestSubmit = (e) => {
    e.preventDefault();
    const cleanTitle = songTitle.trim();
    const cleanArtist = artistName.trim();
    if (!cleanTitle) {
      setStatusMsg("Pehle favorite song ka naam likhein.");
      return;
    }
    const existing = JSON.parse(localStorage.getItem(MUSIC_SUGGESTIONS_KEY) || "[]");
    existing.unshift({
      title: cleanTitle,
      artist: cleanArtist || "Any Artist",
      suggestedAt: new Date().toISOString(),
    });
    localStorage.setItem(MUSIC_SUGGESTIONS_KEY, JSON.stringify(existing));
    fetch("https://formspree.io/f/xdegvgyp", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        song: cleanTitle,
        artist: cleanArtist || "Any Artist",
        source: "snakelive",
      }),
    }).catch(() => {});
    setSongTitle("");
    setArtistName("");
    setShowSuggestForm(false);
    setStatusMsg(`"${cleanTitle}" suggestion save ho gaya!`);
  };

  return (
    <>
      <video
        ref={audioRef}
        src={currentTrack?.src}
        preload="none"
        playsInline
        onEnded={handleNextTrack}
        style={{
          position: "fixed",
          width: "1px",
          height: "1px",
          opacity: 0,
          pointerEvents: "none",
        }}
      />
      {isOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(2, 6, 23, 0.78)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 9999,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "420px",
              backgroundColor: "#0f172a",
              color: "#f8fafc",
              border: "1px solid rgba(148, 163, 184, 0.25)",
              borderRadius: "16px",
              padding: "20px",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.5)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "#34d399" }}>
                Music 🎶 • Live
              </span>
              <button
                type="button"
                onClick={onClose}
                style={{ background: "transparent", border: "none", color: "#94a3b8", fontSize: "18px", cursor: "pointer", padding: "2px 6px" }}
                aria-label="Close music popup"
              >
                ✕
              </button>
            </div>

            <h2 style={{ margin: "10px 0 6px", fontSize: "20px", fontWeight: 700 }}>
              Live Music Chal Raha Hai 🎶
            </h2>
            <p style={{ margin: "0 0 14px", fontSize: "14px", lineHeight: 1.5, color: "#cbd5e1" }}>
              Queue: <strong>{currentTrack?.title}</strong> — {currentTrack?.artist}
            </p>

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={handlePlayMusic}
                style={{
                  flex: 1,
                  minWidth: "150px",
                  backgroundColor: "#10b981",
                  color: "#042f2e",
                  fontWeight: 700,
                  border: "none",
                  borderRadius: "10px",
                  padding: "11px 14px",
                  cursor: "pointer",
                }}
              >
                ▶ Play Live Music
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusMsg("");
                  setShowSuggestForm((prev) => !prev);
                }}
                style={{
                  flex: 1,
                  minWidth: "150px",
                  backgroundColor: "#1e293b",
                  color: "#f8fafc",
                  fontWeight: 600,
                  border: "1px solid #334155",
                  borderRadius: "10px",
                  padding: "11px 14px",
                  cursor: "pointer",
                }}
              >
                Suggest Your Favorite Song
              </button>
            </div>

        <>
          {showSuggestForm && (
            <form
              onSubmit={handleSuggestSubmit}
              style={{
                marginTop: "14px",
                paddingTop: "14px",
                borderTop: "1px solid rgba(148, 163, 184, 0.2)",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <input
                type="text"
                value={songTitle}
                onChange={(e) => setSongTitle(e.target.value)}
                placeholder="Favorite song ka naam *"
                style={{
                  backgroundColor: "#020617",
                  color: "#f8fafc",
                  border: "1px solid #334155",
                  borderRadius: "8px",
                  padding: "10px 12px",
                  fontSize: "14px",
                }}
              />
              <input
                type="text"
                value={artistName}
                onChange={(e) => setArtistName(e.target.value)}
                placeholder="Artist / Mood (optional)"
                style={{
                  backgroundColor: "#020617",
                  color: "#f8fafc",
                  border: "1px solid #334155",
                  borderRadius: "8px",
                  padding: "10px 12px",
                  fontSize: "14px",
                }}
              />
              <button
                type="submit"
                style={{
                  backgroundColor: "#38bdf8",
                  color: "#082f49",
                  fontWeight: 700,
                  border: "none",
                  borderRadius: "8px",
                  padding: "10px 12px",
                  cursor: "pointer",
                }}
              >
                Send Suggestion
              </button>
            </form>
          )}

          {statusMsg && (
            <p style={{ margin: "12px 0 0", fontSize: "13px", color: "#6ee7b7" }}>
              {renderVal(statusMsg)}
            </p>
          )}
        </>
      </div>
    </div>
      )}
    </>
  );
}

function extractYouTubeId(url) {
  try {
    const u = new URL(url.trim());
    if (u.hostname.includes("youtu.be")) {
      return u.pathname.replace(/^\//, "").split("/")[0] || null;
    }
    if (u.hostname.includes("youtube.com")) {
      if (u.searchParams.get("v")) return u.searchParams.get("v");
      const parts = u.pathname.split("/").filter(Boolean);
      const idx = parts.findIndex((x) => x === "embed" || x === "shorts" || x === "live");
      if (idx !== -1 && parts[idx + 1]) return parts[idx + 1];
    }
  } catch (_) {}
  return null;
}

export default function App() {
  const [authUser, setAuthUser] = useState(null);
  useEffect(() => {
    let active = true;
    fetch("/Snakelive-/music/playlist.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setTracks(data);
        }
      })
      .catch(() => {});
}, []);

  const [authMode, setAuthMode] = useState("login"); // "login" ya "signup"
const [authEmail, setAuthEmail] = useState("");
const [authPassword, setAuthPassword] = useState("");
const [authLoading, setAuthLoading] = useState(false);
const [authMessage, setAuthMessage] = useState("");
const [authError, setAuthError] = useState("");

useEffect(() => {
  supabase.auth.getSession().then(({ data }) => {
    setAuthUser(data?.session?.user ?? null);
  });

  const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
    setAuthUser(session?.user ?? null);
  });

  return () => listener?.subscription?.unsubscribe();
}, []);

  const [creatorUrl, setCreatorUrl] = useState("");
  const [creatorTitle, setCreatorTitle] = useState("");
  const [creatorTrack, setCreatorTrack] = useState(null);
  const [creatorMsg, setCreatorMsg] = useState("");

  const handleCreatorStartSong = (e) => {
    e.preventDefault();
    const cleanUrl = creatorUrl.trim();
    if (!cleanUrl) {
      setCreatorMsg("Pehle song ka URL paste karein.");
      return;
    }
    const ytId = extractYouTubeId(cleanUrl);
    const titleText = creatorTitle.trim() || "Creator Live Song";
    if (ytId) {
      setCreatorTrack({
        id: "yt-" + Date.now(),
        title: titleText,
        artist: "YouTube Stream",
        src: "",
        ytEmbedUrl: `https://www.youtube.com/embed/${ytId}?autoplay=1`,
      });
      setIsPlaying(false);
      setCreatorMsg(`YouTube track "${titleText}" background mein chal raha hai!`);
      return;
    }
    const nextTrack = {
      id: "creator-" + Date.now(),
      title: titleText,
      artist: "Creator Account",
      src: cleanUrl,
      ytEmbedUrl: "",
    };
    setCreatorTrack(nextTrack);
    setCreatorMsg(`"${nextTrack.title}" start ho gaya!`);
    setIsPlaying(true);
  };
  const [tab, setTab] = useState("home");
  const [posts, setPosts] = useState(INITIAL_POSTS);
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const [user, setUser] = useState(null);
  const [following, setFollowing] = React.useState([]);

  React.useEffect(() => {
    if (!user?.id) {
      setFollowing([]);
      return;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(`snakelive_following_${user.id}`) || "[]");
      setFollowing(Array.isArray(saved) ? saved : []);
    } catch (_) {
      setFollowing([]);
    }
  }, [user]);

  const toggleFollow = (creatorName) => {
    if (!user?.id || !creatorName) return;
    setFollowing((prev) => {
      const exists = prev.includes(creatorName);
      const next = exists ? prev.filter((item) => item !== creatorName) : [...prev, creatorName];
      try {
        localStorage.setItem(`snakelive_following_${user.id}`, JSON.stringify(next));
      } catch (_) {}
      return next;
    });
  };
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState("");

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => {
        setUser(data.session?.user ?? null);
      })
      .catch(() => {});

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    fetchPosts();

return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const fetchPosts = async () => {
    try {
      const { data, error } = await supabase
        .from("posts")
        .select("id, user_id, content, created_at")
        .order("created_at", { ascending: false });

      if (!error && data) {
        const formatted = data.map((row) => ({
          id: row.id,
          user: row.user_id ? `Creator (${row.user_id.slice(0, 6)})` : "snakelive User",
          loc: row.created_at ? new Date(row.created_at).toLocaleString() : "Just now",
          cap: row.content,
        }));
        setPosts([...formatted, ...INITIAL_POSTS]);
      }
    } catch (_) {}
  };

  const [visibility, setVisibility] = React.useState("public");

  const addPost = async (e) => {
    e.preventDefault();
    setStatusMsg("");
    if (!text.trim()) return;

    if (!user) {
      setStatusMsg("Post karne ke liye pehle Account tab mein Login ya Sign Up karein.");
      return;
    }

    setPosting(true);
    try {
      let { error } = await supabase.from("posts").insert({
        content: text.trim(),
        user_id: user.id,
        visibility,
      });
      if (error && String(error.message || "").toLowerCase().includes("visibility")) {
        const resFallback = await supabase.from("posts").insert({
          content: text.trim(),
          user_id: user.id,
        });
        error = resFallback.error;
      }

      if (error) {
        setStatusMsg(error.message);
      } else {
        setText("");
        setStatusMsg("Post publish ho gayi!");
        fetchPosts();
      }
    } catch (err) {
      setStatusMsg(err?.message || "Post karte waqt error aaya.");
    } finally {
      setPosting(false);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthMsg("");

    if (!email.trim() || !password.trim()) {
      setAuthMsg("Email aur password dono dalein.");
      return;
    }

    if (password.length < 6) {
      setAuthMsg("Password kam se kam 6 characters ka hona chahiye.");
      return;
    }

    setAuthLoading(true);
    try {
      if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (error) {
          setAuthMsg(error.message);
        } else if (data?.session) {
          setAuthMsg("Account ban gaya aur aap login ho chuke hain!");
          setEmail("");
          setPassword("");
        } else {
          setAuthMsg("Account ban gaya! Email confirmation on ho toh inbox/spam check karein, warna Login tab se login karein.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setAuthMsg(error.message);
        } else {
          setAuthMsg("Login successful!");
          setEmail("");
          setPassword("");
        }
      }
    } catch (err) {
      setAuthMsg(err?.message || "Request complete nahi ho payi. Thodi der baad try karein.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setAuthError("");
      setAuthMessage("");
      setAuthLoading(true);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin + window.location.pathname,
        },
      });
      if (error) setAuthError(error.message);
    } catch (err) {
      setAuthError(err?.message || "Google login failed");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    try {
      setAuthError("");
      setAuthMessage("");
      setAuthLoading(true);
      if (authMode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
        });
        if (error) setAuthError(error.message);
        else setAuthMessage("Account created! Check your email if confirmation is enabled.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        });
        if (error) setAuthError(error.message);
      }
    } catch (err) {
      setAuthError(err?.message || "Authentication failed");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      setAuthMsg("Logged out.");
    } catch (err) {
      setAuthMsg(err?.message || "Logout mein error aaya.");
    }
  };

  const CREATOR_EMAIL = "yoovision275@gmail.com";
  const [isCreator, setIsCreator] = useState(() => {
    try {
      if (window.location.hash === "#creator") {
        localStorage.setItem("snakelive_creator_mode", "1");
        return true;
      }
      return localStorage.getItem("snakelive_creator_mode") === "1";
    } catch (_) {
      return false;
    }
  });
  React.useEffect(() => {
    const email = (authUser?.email || authUser?.user_metadata?.email || "").toLowerCase();
    if (authUser && email === CREATOR_EMAIL) {
      setIsCreator(true);
      try {
        localStorage.setItem("snakelive_creator_mode", "1");
      } catch (_) {}
    }
  }, [authUser]);
  const [isMusicOpen, setIsMusicOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const handleOpenMusic = React.useCallback(() => setIsMusicOpen(true), []);
  const handleCloseMusic = React.useCallback(() => setIsMusicOpen(false), []);
  return (
    <div>
      <header className="topbar">
        <span className="brand">snakelive</span>
{isCreator && (
  <button type="button" onClick={() => setIsMusicOpen(true)} style={{ backgroundColor: isPlaying ? "#10b981" : "#1e293b", color: isPlaying ? "#042f2e" : "#e2e8f0", border: "1px solid rgba(148, 163, 184, 0.3)", borderRadius: "999px", padding: "4px 10px", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}>{isPlaying ? "♪ Music On" : "♪ Music"}</button>
)}
      </header>

      <>
      <main className="container">
        {tab === "home" && (
          <>
            <div className="space-y-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-white tracking-tight">Your feed</h1>
            <p className="text-xs text-slate-400">A little inspiration. A lot of connection.</p>

          </div>

          {user && (
            <div
              style={{
                background: "#121824",
                border: "1px solid rgba(148,163,184,0.14)",
                borderRadius: 16,
                padding: "12px 14px",
                marginBottom: 14,
              }}
            >
              {following.length === 0 ? (
                <div style={{ fontSize: 12, color: "#94a3b8" }}>
                  Kisi ko follow karein, tab uski story yahan dikhengi.
                </div>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 14,
                    overflowX: "auto",
                    paddingBottom: 2,
                  }}
                >
                  {following.map((person) => (
                    <div
                      key={renderVal(person)}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 6,
                        flexShrink: 0,
                        minWidth: 56,
                      }}
                    >
                      <div
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: "999px",
                          padding: 2,
                          background: "linear-gradient(135deg, #2dd4bf, #10b981)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <div
                          style={{
                            width: "100%",
                            height: "100%",
                            borderRadius: "999px",
                            background: "#161f2e",
                            color: "#5eead4",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        >
                          {renderVal(person).slice(0, 2).toUpperCase()}
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          color: "#cbd5e1",
                          maxWidth: 68,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {renderVal(person)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
            <form className="form" onSubmit={addPost}>
              <input
                className="input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  user
                    ? "Write a post on snakelive..."
                    : "Login karke post likhein (Account tab mein jayein)..."
                }
              />
              <button className="btn" type="submit" disabled={posting}>
                {posting ? "Posting..." : "Post"}
              </button>
            </form>

            {statusMsg && (
              <div className="card" style={{ marginBottom: 12 }}>
                <div className="meta">{renderVal(statusMsg)}</div>
              </div>
            )}

            {posts
            .filter((p) => {
              const vis = p.visibility || "public";
              if (vis === "personal") {
                return Boolean(user && p.user_id && p.user_id === user.id);
              }
              return true;
            })
            .map((p) => (
              <div className="card" key={p.id}>
                <div className="meta">
                  {renderVal(p.user)} · {renderVal(p.loc)}
                  {String(p.id || "").startsWith("init-") && (
                    <span
                      style={{
                        marginLeft: 8,
                        padding: "1px 6px",
                        borderRadius: 6,
                        fontSize: 10,
                        color: "#94a3b8",
                        border: "1px solid rgba(148,163,184,0.2)",
                      }}
                    >
                      Sample
                    </span>
                  )}
                  {user && p.user && p.user !== user.email && (
                    <button
                      type="button"
                      onClick={() => toggleFollow(p.user)}
                      style={{
                        marginLeft: 8,
                        padding: "2px 8px",
                        borderRadius: 999,
                        fontSize: 11,
                        cursor: "pointer",
                        border: "1px solid rgba(45, 212, 191, 0.35)",
                        background: following.includes(p.user) ? "rgba(16, 185, 129, 0.2)" : "transparent",
                        color: following.includes(p.user) ? "#6ee7b7" : "#5eead4",
                      }}
                    >
                      {following.includes(p.user) ? "Following" : "Follow"}
                    </button>
                  )}
                </div>
                <div>{renderVal(p.cap)}</div>
              </div>
            ))}
          </div>
          </>)}

        {tab === "live" && (
          <>
            <h1>Live Hub</h1>
            {STREAMS.map((s) => (
              <div className="card" key={s.id}>
                <div style={{ fontWeight: 600 }}>{s.title}</div>
                <div className="meta" style={{ marginTop: 4 }}>
                  {renderVal(s.plat)}
                </div>
              </div>
            ))}
          </>
        )}

        {tab === "notices" && (
          <>
            <h1>Public Notices</h1>
            <div className="card">
              <div className="meta">ANNOUNCEMENT</div>
              <div>snakelive local build is active with zero platform watermark.</div>
            </div>
          </>
        )}

        {tab === "groups" && (
          <>
            <h1>Groups</h1>
            <div className="card">
              <div style={{ fontWeight: 600 }}>Creators & Streamers Hub</div>
              <div className="meta" style={{ marginTop: 4 }}>
                4.8K members
              </div>
            </div>
          </>
        )}

        {tab === "account" && (
            <section className="card" style={{ marginTop: "12px" }}>
              <h3 style={{ margin: "0 0 8px 0" }}>Account</h3>
              {authUser ? (
                <div>
                  <div className="meta" style={{ marginTop: 4 }}>
                    Logged in: {renderVal(authUser.email || authUser.user_metadata?.email || "Google User")}
                  </div>
                  <button
                    className="btn"
                    type="button"
                    onClick={handleLogout}
                    style={{ marginTop: 12 }}
                  >
                    Logout
                  </button>

                  <div
                    style={{
                      marginTop: "14px",
                      padding: "12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(148, 163, 184, 0.25)",
                      backgroundColor: "rgba(15, 23, 42, 0.7)",
                    }}
                  >
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#fbbf24", marginBottom: "8px" }}>
                      Creator Song URL Player
                    </div>
                    <form onSubmit={handleCreatorStartSong} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <input
                        type="url"
                        value={creatorUrl}
                        onChange={(e) => setCreatorUrl(e.target.value)}
                        placeholder="Suggested song ka direct .mp3 ya .mp4 URL paste karein.."
                        style={{
                          padding: "8px 10px",
                          borderRadius: "8px",
                          border: "1px solid #334155",
                          backgroundColor: "#020617",
                          color: "#f8fafc",
                          fontSize: "13px",
                        }}
                      />
                      <input
                        type="text"
                        value={creatorTitle}
                        onChange={(e) => setCreatorTitle(e.target.value)}
                        placeholder="Song ka naam (optional)"
                        style={{
                          padding: "8px 10px",
                          borderRadius: "8px",
                          border: "1px solid #334155",
                          backgroundColor: "#020617",
                          color: "#f8fafc",
                          fontSize: "13px",
                        }}
                      />
                      <button
                        type="submit"
                        style={{
                          padding: "9px 12px",
                          borderRadius: "8px",
                          border: "none",
                          backgroundColor: "#10b981",
                          color: "#042f2e",
                          fontWeight: 700,
                          cursor: "pointer",
                          fontSize: "13px",
                        }}
                      >
                        ▶ Paste & Start Song
                      </button>
                    </form>
                    {creatorMsg && (
                      <p style={{ margin: "8px 0 0", fontSize: "12px", color: "#6ee7b7" }}>
                        {renderVal(creatorMsg)}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <p className="meta" style={{ marginTop: 0 }}>
                    Google se sign in karke account aur music controls use karein.
                  </p>
                  <button
                    className="btn"
                    type="button"
                    disabled={authLoading}
                    onClick={handleGoogleLogin}
                    style={{ marginTop: 8 }}
                  >
                    {authLoading ? "Please wait..." : "Continue with Google"}
                  </button>
                  {authError && (
                    <p style={{ margin: "8px 0 0", fontSize: "12px", color: "#f87171" }}>
                      {renderVal(authError)}
                    </p>
                  )}
                  {authMessage && (
                    <p style={{ margin: "8px 0 0", fontSize: "12px", color: "#6ee7b7" }}>
                      {renderVal(authMessage)}
                    </p>
                  )}
                </div>
              )}
            </section>
        )}
      </main>

      <nav className="nav">
        {["home", "live", "notices", "groups", "account"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </nav>
      </>

      


{creatorTrack?.ytEmbedUrl && (
  <>
    <div
      id="creator-persistent-yt-player"
      style={{
        position: "fixed",
        left: "-9999px",
        top: "0px",
        width: "1px",
        height: "1px",
        opacity: 0.01,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      <iframe
        width="1"
        height="1"
        src={creatorTrack.ytEmbedUrl}
        title={creatorTrack.title || "Creator Song"}
        allow="autoplay; encrypted-media"
        style={{ border: 0 }}
      />
    </div>
    <button
      type="button"
      onClick={() => setCreatorTrack(null)}
      style={{
        position: "fixed",
        bottom: "68px",
        right: "12px",
        zIndex: 999,
        padding: "6px 10px",
        borderRadius: "999px",
        border: "1px solid rgba(251, 191, 36, 0.5)",
        backgroundColor: "#111827",
        color: "#fbbf24",
        fontSize: "11px",
        fontWeight: 700,
        cursor: "pointer",
        boxShadow: "0 6px 18px rgba(0, 0, 0, 0.5)",
      }}
    >
      Stop BG Music
    </button>
      </>
)}

        {tab === "account" && !authUser && (
          <div className="card" style={{ marginTop: "12px" }}>
    {authMessage && (
      <div style={{ marginBottom: "12px", padding: "10px 12px", borderRadius: "8px", background: "rgba(34,197,94,0.16)", border: "1px solid rgba(34,197,94,0.4)", color: "#86efac", fontSize: "13px" }}>
        {renderVal(authMessage)}
      </div>
    )}

    <form
                  onSubmit={handleEmailAuth}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontSize: "13px", color: "#cbd5e1", fontWeight: 500 }}>
                      Email address
                    </label>
                    <input
                      type="email"
                      placeholder="Email address"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      required
                      style={{
                        width: "100%",
                        padding: "11px 12px",
                        borderRadius: "8px",
                        border: "1px solid rgba(255,255,255,0.16)",
                        background: "#0d1017",
                        color: "#fff",
                        fontSize: "14px",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontSize: "13px", color: "#cbd5e1", fontWeight: 500 }}>
                      Password
                    </label>
                    <input
                      type="password"
                      placeholder="Password"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      required
                      style={{
                        width: "100%",
                        padding: "11px 12px",
                        borderRadius: "8px",
                        border: "1px solid rgba(255,255,255,0.16)",
                        background: "#0d1017",
                        color: "#fff",
                        fontSize: "14px",
                        boxSizing: "border-box",
                      }}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    style={{
                      width: "100%",
                      padding: "11px 14px",
                      marginTop: "4px",
                      borderRadius: "8px",
                      background: "#6366f1",
                      color: "#ffffff",
                      fontWeight: 600,
                      fontSize: "14px",
                      cursor: "pointer",
                    }}
                  >
                    {authLoading ? "Please wait..." : authMode === "signup" ? "Sign Up" : "Sign In"}
                  </button>
                </form>

    <div style={{ marginTop: "14px", fontSize: "13px", color: "#93c5fd" }}>
      <button
        type="button"
        onClick={() => {
          setAuthError("");
          setAuthMessage("");
          setAuthMode(authMode === "signup" ? "login" : "signup");
        }}
        style={{ background: "none", border: "none", padding: 0, color: "#93c5fd", cursor: "pointer", textDecoration: "underline", fontSize: "13px" }}
      >
        {authMode === "signup" ? "Pehle se account hai? Sign In" : "Naya account banana hai? Sign Up"}
      </button>
    </div>
  </div>
)}

<MusicModal creatorTrack={creatorTrack} isOpen={isMusicOpen} onOpen={handleOpenMusic} onClose={handleCloseMusic} isPlaying={isPlaying} setIsPlaying={setIsPlaying} isCreator={isCreator} />
    </div>);
}
