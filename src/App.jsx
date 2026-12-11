import React, { useEffect, useRef, useState } from 'react';
import * as tus from 'tus-js-client';
import { Heart, MessageCircle, Share2, Bookmark } from 'lucide-react';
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
    src: "",
  },
  {
    id: "track-2",
    title: "Chill Session",
    artist: "Snakelive Music",
    src: "",
  },
];

function MusicModal({ isOpen, onClose, onOpen, isPlaying, setIsPlaying, creatorTrack, isCreator, onLiveSync, liveMusicSrc = "" }) {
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


const addPost = async (e) => {
    e.preventDefault();
    const cleanText = (typeof text === "string" ? text : "").trim();
    if (!cleanText) return;
    const authorEmail = authUser?.email || authUser?.user_metadata?.email || "Guest";
    const newItem = {
      id: Date.now(),
      text: cleanText,
      author: authorEmail,
      created_at: new Date().toISOString(),
    };
    if (typeof setPosts === "function") {
      setPosts((prev) => (Array.isArray(prev) ? [newItem, ...prev] : [newItem]));
    }
    if (typeof setText === "function") {
      setText("");
    }
    if (typeof supabase !== "undefined" && supabase) {
      try {
        await supabase.from("posts").insert([{ content: cleanText, author_email: authorEmail }]);
      } catch (_) {}
    }
  };
  if (typeof window !== 'undefined') window.addPost = addPost;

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

    // YouTube URLs must play through the YouTube iframe, not HTML audio.
    if (!isCreator && extractYouTubeId(liveMusicSrc || "")) {
      try {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      } catch (_) {}
      setStatusMsg("");
      return;
    }
    if (!isCreator && liveMusicSrc) {
      if (audio.src !== liveMusicSrc) {
        audio.src = liveMusicSrc;
      }
    }
    if (isPlaying) {
      if (isCreator && typeof onLiveSync === 'function') { onLiveSync(currentTrack, true); }
        const activeUrl = (liveMusicSrc || currentTrack?.src || currentTrack?.song_url || currentTrack?.url || "").trim();
        if (!activeUrl) {
          try { audio.pause(); audio.currentTime = 0; } catch (_) {}
          setIsPlaying(false);
          setStatusMsg("Pehle valid .mp3/.mp4 URL paste ya sync karein.");
          return;
        }
        if (audio.src !== activeUrl) { audio.src = activeUrl; try { audio.load(); } catch (_) {} }
        try { audio.muted = false; audio.volume = 1; } catch (_) {}
        if (isCreator && typeof onLiveSync === "function") { onLiveSync({ ...currentTrack, src: activeUrl, song_url: activeUrl }, true); }
        audio.play().catch(() => {
        setIsPlaying(false);
        setStatusMsg("Audio file nahi mili—public/music/ mein .mp3 check karein.");
      });
    } else {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch (_) {}
      if (isCreator && typeof onLiveSync === 'function') { onLiveSync(currentTrack, false); }
    }
    return () => {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch (_) {}
    };
  }, [isPlaying, currentIndex, currentTrack?.src, liveMusicSrc, isCreator, setIsPlaying]);

  const handlePlayMusic = () => {
    setStatusMsg("");
    if (isCreator && typeof onLiveSync === "function") {
      onLiveSync(currentTrack, true);
    }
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
  const [siteTheme, setSiteTheme] = React.useState(() => {
    try { return localStorage.getItem("snakelive_theme_preference") || "dark"; }
    catch (_) { return "dark"; }
  });

  const [customThemesOpen, setCustomThemesOpen] = React.useState(false);
  const [pendingTheme, setPendingTheme] = React.useState("aurora");
  const [previewTheme, setPreviewTheme] = React.useState("");
  const activeTheme = previewTheme || siteTheme;

  React.useEffect(() => {
    document.body.dataset.theme = activeTheme;
    try { localStorage.setItem("snakelive_theme_preference", siteTheme); } catch (_) {}
  }, [activeTheme, siteTheme]);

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
const [authName, setAuthName] = useState("");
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

  const publishLive = async (url, title, isPlayingNow) => {
    try {
      const cleanUrl = (url || "").trim();

      const payload = {
        id: "current",
        title: (title || "Live Song").trim(),
        artist: "Snakelive Live",
        src: isPlayingNow ? cleanUrl : "",
        is_playing: Boolean(isPlayingNow),
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from("live_music")
        .upsert(payload, { onConflict: "id" });

      if (error) {
        console.warn("Live music publish failed:", error.message);
        setCreatorMsg("Live music publish nahi hua: " + error.message);
        return false;
      }
      setLiveMusicState(payload);

      return true;
    } catch (err) {
      console.warn("Live music publish failed:", err);
      setCreatorMsg("Live music publish failed.");
      return false;
    }
  };
  const [liveSong, setLiveSong] = React.useState(null);
  const [liveListening, setLiveListening] = React.useState(false);
  React.useEffect(() => {
    let alive = true;

    const apply = (row) => {
      if (!alive || !row) return;

      if (row.is_playing && row.src) {
        setLiveSong({
          url: row.src,
          title: row.title || "Live Song",
          at: row.updated_at,
        });
      } else {
        setLiveSong(null);
        setLiveListening(false);
      }
    };

    const loadLiveSong = async () => {
      const { data, error } = await supabase
        .from("live_music")
        .select("id, title, artist, src, is_playing, updated_at")
        .eq("id", "current")
        .maybeSingle();

      if (!error && data) apply(data);
    };

    loadLiveSong();

    const ch = supabase
      .channel("live_music_ch")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "live_music",
          filter: "id=eq.current",
        },
        (payload) => apply(payload.new)
      )
      .subscribe();

    return () => {
      alive = false;
      supabase.removeChannel(ch);
    };
  }, []);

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
      publishLive(cleanUrl, titleText, true);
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
    publishLive(cleanUrl, titleText, true);
    setIsPlaying(true);
  };
  const [tab, setTab] = useState("home");
  const [feedSearch, setFeedSearch] = useState("");
  const feedTouchStart = useRef(null);
  const [posts, setPosts] = useState(INITIAL_POSTS);
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState("");
  const [storyItems, setStoryItems] = useState([]);
  const [storyFile, setStoryFile] = useState(null);
  const [storyPreview, setStoryPreview] = useState("");
  const [storyStatus, setStoryStatus] = useState("");
  const [activeStory, setActiveStory] = useState(null);

  const [user, setUser] = useState(null);
  const [following, setFollowing] = React.useState([]);
  const [showFollowingList, setShowFollowingList] = useState(false);
  const [followers, setFollowers] = useState([]);
  const [showFollowersList, setShowFollowersList] = useState(false);
  const [profilePhotoUploading, setProfilePhotoUploading] = useState(false);
  const [socialLikes, setSocialLikes] = useState([]);
  const [socialComments, setSocialComments] = useState([]);
  const [commentLikes, setCommentLikes] = useState([]);
  const [replyingTo, setReplyingTo] = useState(null);
  const [commentLikeBusy, setCommentLikeBusy] = useState(null);
  const [publicProfile, setPublicProfile] = useState(null);
  const [publicFollowers, setPublicFollowers] = useState([]);
  const [publicFollowing, setPublicFollowing] = useState([]);
  const [publicProfileLoading, setPublicProfileLoading] = useState(false);
  const [socialSaved, setSocialSaved] = useState([]);
  const [commentOpenPost, setCommentOpenPost] = useState(null);
  const [commentDraft, setCommentDraft] = useState("");

  useEffect(() => {
    const handleCommentBack = () => setCommentOpenPost(null);
    window.addEventListener("popstate", handleCommentBack);
    return () => window.removeEventListener("popstate", handleCommentBack);
  }, []);
  const [shareCounts, setShareCounts] = useState({});
  const [groups, setGroups] = useState([]);
  const [groupMemberCounts, setGroupMemberCounts] = useState({});
  const [groupSearch, setGroupSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [groupLoadDebug, setGroupLoadDebug] = useState("Groups abhi load nahi hue.");
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [groupVisibility, setGroupVisibility] = useState("public");
  const [editGroupName, setEditGroupName] = useState("");
  const [editGroupDescription, setEditGroupDescription] = useState("");
  const [editGroupVisibility, setEditGroupVisibility] = useState("public");
  const [groupDetailsSaving, setGroupDetailsSaving] = useState(false);
  const [groupLoading, setGroupLoading] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [activeGroup, setActiveGroup] = useState(null);
  const [activeGroupMember, setActiveGroupMember] = useState(null);
  const groupSwipeStart = useRef(null);

  const handleGroupTouchStart = (e) => {
    const touch = e.touches?.[0];
    groupSwipeStart.current = touch
      ? { x: touch.clientX, y: touch.clientY }
      : null;
  };

  const handleGroupTouchMove = (e) => {
    const start = groupSwipeStart.current;
    const touch = e.touches?.[0];
    if (!start || !touch || !activeGroup) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (start.x >= 24 && start.x < window.innerWidth - 24 && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      e.preventDefault();
    }
  };

  const handleGroupTouchEnd = (e) => {
    const start = groupSwipeStart.current;
    groupSwipeStart.current = null;
    const touch = e.changedTouches?.[0];
    if (!start || !touch || !activeGroup) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;

    if (start.x >= 24 && start.x < window.innerWidth - 24 && Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      setActiveGroup(null);
      setGroupInnerTab("chat");
      setGroupMembers([]);
      setShowGroupAdminPanel(false);
    }
  };

  const [groupMessages, setGroupMessages] = useState([]);
  const [groupMessageDraft, setGroupMessageDraft] = useState("");
  const [groupChatLoading, setGroupChatLoading] = useState(false);
  const [groupMessageSending, setGroupMessageSending] = useState(false);
  const [groupChatError, setGroupChatError] = useState("");
  const groupMediaInputRef = useRef(null);
  const [groupInnerTab, setGroupInnerTab] = useState("chat");
  const [groupTheme, setGroupTheme] = useState("galaxy");
  const [groupThemePrimary, setGroupThemePrimary] = useState("#9333ea");
  const [groupThemeAccent, setGroupThemeAccent] = useState("#ec4899");
  const [groupChatWallpaper, setGroupChatWallpaper] = useState("none");
  const [groupThemeSaved, setGroupThemeSaved] = useState(false);
  const [groupThemeOwnerId, setGroupThemeOwnerId] = useState(null);
  const [showGroupWelcome, setShowGroupWelcome] = useState(false);

  useEffect(() => {
    if (!activeGroup?.id) {
      setShowGroupWelcome(false);
      return;
    }

    const storageKey = "snakelive_group_welcome_seen";
    const groupId = String(activeGroup.id);
    let seen = [];

    try {
      seen = JSON.parse(localStorage.getItem(storageKey) || "[]");
    } catch {
      seen = [];
    }

    if (seen.includes(groupId)) {
      setShowGroupWelcome(false);
      return;
    }

    setShowGroupWelcome(true);

    try {
      localStorage.setItem(storageKey, JSON.stringify([...seen, groupId]));
    } catch (error) {
      console.warn("Welcome banner preference could not be saved", error);
    }

    const timer = setTimeout(() => setShowGroupWelcome(false), 6500);
    return () => clearTimeout(timer);
  }, [activeGroup?.id]);

  useEffect(() => {
    setGroupThemeOwnerId(null);
    setGroupTheme("galaxy");
    setGroupThemePrimary("#9333ea");
    setGroupThemeAccent("#ec4899");
    setGroupChatWallpaper("none");
    setGroupThemeSaved(false);

    if (!authUser?.id) return;

    try {
      const saved = JSON.parse(
        localStorage.getItem("snakelive_group_theme_" + authUser.id) || "null"
      );
      if (saved) {
        setGroupTheme(["galaxy", "obsidian-emerald", "midnight-aurora", "rose-gold-elite"].includes(saved.name) ? saved.name : "custom");
        setGroupThemePrimary(saved.primary || "#9333ea");
        setGroupThemeAccent(saved.accent || "#ec4899");
        setGroupChatWallpaper(["none", "purple-particle", "black-doodle"].includes(saved.wallpaper) ? saved.wallpaper : "none");
        setGroupThemeSaved(true);
      }
    } catch (error) {
      console.warn("Could not load personal group theme", error);
    }

    setGroupThemeOwnerId(authUser.id);
  }, [authUser?.id]);
  const [showGroupAdminPanel, setShowGroupAdminPanel] = useState(false);
  const [groupMembers, setGroupMembers] = useState([]);
  const [joinedGroupIds, setJoinedGroupIds] = useState([]);
  const [joinedPopup, setJoinedPopup] = useState("");
  const [groupMemberLoading, setGroupMemberLoading] = useState(false);





  const displayName = (
    authUser?.user_metadata?.display_name ||
    authUser?.user_metadata?.full_name ||
    authUser?.user_metadata?.name ||
    authUser?.email?.split("@")[0] ||
    "Member"
  );

  useEffect(() => {
    if (!authUser?.id) return;
    const pendingName = sessionStorage.getItem("snakelive_google_display_name");
    if (!pendingName) return;

    sessionStorage.removeItem("snakelive_google_display_name");
    supabase.auth.updateUser({
      data: { display_name: pendingName },
    }).then(({ error }) => {
      if (error) {
        setAuthError("Google login ho gaya, username save nahi hua: " + error.message);
      } else {
        setAuthMessage("Welcome, " + pendingName + "!");
      }
    });
  }, [authUser?.id]);

  useEffect(() => {
    let active = true;
    const loadPosts = async () => {
      if (!authUser) return;
      const { data, error } = await supabase
        .from("posts")
        .select("id, content, user_id, created_at, display_name, media_url, media_type, avatar_url")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Feed load error:", error.message);
        return;
      }
      if (!active || !Array.isArray(data)) return;

      const loaded = data.map((post) => ({
        id: post.id,
        user: post.display_name ||
          (post.user_id === authUser.id ? displayName : "SnakeLive Member"),
        loc: post.created_at ? new Date(post.created_at).toLocaleString() : "",
        cap: post.content,
        media_url: post.media_url || "",
        media_type: (() => {
          const type = String(post.media_type || "").toLowerCase();
          if (type === "video" || type.startsWith("video/")) return "video";
          if (type === "image" || type.startsWith("image/")) return "image";
          if (!post.media_url) return "";
          return /\\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(post.media_url) ? "video" : "image";
        })(),
        avatar_url: post.avatar_url || (post.user_id === authUser.id
          ? (authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || authUser.user_metadata?.photo_url || "")
          : ""),
        user_id: post.user_id,
        created_at: post.created_at,
        visibility: "public",
      }));
      setPosts([...loaded, ...INITIAL_POSTS]);
    };

    loadPosts();
    return () => { active = false; };
  }, [authUser?.id, displayName]);

  useEffect(() => {
    let active = true;
    const loadSocialData = async () => {
      if (!authUser?.id) {
        setSocialLikes([]);
        setSocialComments([]);
        setSocialSaved([]);
        return;
      }
      const [likesRes, commentsRes, savedRes, commentLikesRes] = await Promise.all([
        supabase.from("post_likes").select("post_id,user_id"),
        supabase.from("post_comments").select("id,post_id,user_id,display_name,comment_text,created_at,avatar_url,parent_comment_id").order("created_at", { ascending: true }),
        supabase.from("saved_posts").select("post_id,user_id").eq("user_id", authUser.id),
        supabase.from("comment_likes").select("comment_id,user_id")
      ]);
      if (!active) return;
      if (!likesRes.error) setSocialLikes(likesRes.data || []);
      if (!commentsRes.error) setSocialComments(commentsRes.data || []);
      if (!commentLikesRes.error) setCommentLikes(commentLikesRes.data || []);
      if (!savedRes.error) setSocialSaved(savedRes.data || []);
      if (likesRes.error) console.error("Likes load error:", likesRes.error.message);
      if (commentsRes.error) console.error("Comments load error:", commentsRes.error.message);
      if (savedRes.error) console.error("Saved posts load error:", savedRes.error.message);
    };
    loadSocialData();
    return () => { active = false; };
  }, [authUser?.id]);

  const togglePostLike = async (post) => {
    if (!authUser) { setStatusMsg("Like karne ke liye login karein."); return; }
    if (!post?.id || String(post.id).startsWith("init-") || String(post.id).startsWith("local-")) return;
    const liked = socialLikes.some(x => String(x.post_id) === String(post.id) && x.user_id === authUser.id);
    const result = liked
      ? await supabase.from("post_likes").delete().eq("post_id", post.id).eq("user_id", authUser.id)
      : await supabase.from("post_likes").insert([{ post_id: post.id, user_id: authUser.id }]);
    if (result.error) { setStatusMsg("Like update nahi hua: " + result.error.message); return; }
    setSocialLikes(prev => liked
      ? prev.filter(x => !(String(x.post_id) === String(post.id) && x.user_id === authUser.id))
      : [...prev, { post_id: post.id, user_id: authUser.id }]);
  };

  const togglePostSave = async (post) => {
    if (!authUser) { setStatusMsg("Save karne ke liye login karein."); return; }
    if (!post?.id || String(post.id).startsWith("init-") || String(post.id).startsWith("local-")) return;
    const saved = socialSaved.some(x => String(x.post_id) === String(post.id));
    const result = saved
      ? await supabase.from("saved_posts").delete().eq("post_id", post.id).eq("user_id", authUser.id)
      : await supabase.from("saved_posts").insert([{ post_id: post.id, user_id: authUser.id }]);
    if (result.error) { setStatusMsg("Save update nahi hua: " + result.error.message); return; }
    setSocialSaved(prev => saved
      ? prev.filter(x => String(x.post_id) !== String(post.id))
      : [...prev, { post_id: post.id, user_id: authUser.id }]);
  };

  const addPostComment = async (post) => {
    const message = commentDraft.trim();
    if (!authUser) { setStatusMsg("Comment karne ke liye login karein."); return; }
    if (!message || !post?.id || String(post.id).startsWith("init-") || String(post.id).startsWith("local-")) return;
    const avatar = authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || authUser.user_metadata?.photo_url || null;
    const { data, error } = await supabase.from("post_comments").insert([{
      post_id: post.id, user_id: authUser.id, display_name: displayName,
      comment_text: message, avatar_url: avatar, parent_comment_id: replyingTo || null
    }]).select("id,post_id,user_id,display_name,comment_text,created_at,avatar_url,parent_comment_id").single();
    if (error) { setStatusMsg("Comment save nahi hua: " + error.message); return; }
    setSocialComments(prev => [...prev, data]);
    setCommentDraft("");
    setReplyingTo(null);
  };

  const toggleCommentLike = async (comment) => {
    if (!authUser) { setStatusMsg("Like karne ke liye login karein."); return; }
    if (commentLikeBusy === comment.id) return;
    setCommentLikeBusy(comment.id);
    try {
      const existing = commentLikes.some(x => String(x.comment_id) === String(comment.id) && x.user_id === authUser.id);
      if (existing) {
        const { error } = await supabase.from("comment_likes").delete()
          .eq("comment_id", comment.id).eq("user_id", authUser.id);
        if (error) throw error;
        setCommentLikes(prev => prev.filter(x => !(String(x.comment_id) === String(comment.id) && x.user_id === authUser.id)));
      } else {
        const { data, error } = await supabase.from("comment_likes")
          .insert([{ comment_id: comment.id, user_id: authUser.id }])
          .select("comment_id,user_id").single();
        if (error) throw error;
        setCommentLikes(prev => [...prev, data]);
      }
      setStatusMsg("");
    } catch (error) {
      console.error("Comment like error:", error);
      setStatusMsg("Comment like nahi hua: " + (error.message || "Supabase error"));
    } finally {
      setCommentLikeBusy(null);
    }
  };

  const deleteOwnReply = async (reply) => {
    if (!authUser || reply.user_id !== authUser.id) return;
    if (!window.confirm("Apna reply delete karna hai?")) return;
    const { error } = await supabase.from("post_comments").delete()
      .eq("id", reply.id).eq("user_id", authUser.id);
    if (error) {
      setStatusMsg("Reply delete nahi hua: " + error.message);
      return;
    }
    setSocialComments(prev => prev.filter(x => String(x.id) !== String(reply.id)));
    setStatusMsg("Reply delete ho gaya.");
  };

  const sharePost = async (post) => {
    const url = window.location.href;
    const shareText = post?.cap || "SnakeLive post";
    try {
      if (navigator.share) await navigator.share({ title: "SnakeLive", text: shareText, url });
      else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setStatusMsg("Post link copy ho gaya.");
      }
      setShareCounts(prev => ({ ...prev, [post.id]: (prev[post.id] || 0) + 1 }));
    } catch (err) {
      if (err?.name !== "AbortError") setStatusMsg("Share nahi ho paya.");
    }
  };

  const deleteOwnPost = async (post) => {
    if (!authUser || post?.user_id !== authUser.id) return;
    if (!window.confirm("Kya aap apni ye post delete karna chahte hain?")) return;
    const { error } = await supabase.from("posts").delete().eq("id", post.id).eq("user_id", authUser.id);
    if (error) { setStatusMsg("Post delete nahi hui: " + error.message); return; }
    setPosts(prev => prev.filter(item => String(item.id) !== String(post.id)));
    setStatusMsg("Post delete ho gayi.");
  };


  const CREATOR_EMAIL = "yoovision275@gmail.com";
  const currentAuthEmail = String(authUser?.email || authUser?.user_metadata?.email || authUser?.user_metadata?.email_address || "").trim().toLowerCase();
  const isCreator = Boolean(authUser && currentAuthEmail === CREATOR_EMAIL);

  useEffect(() => {
    let active = true;
    let channel = null;

    const loadGroups = async () => {
      const { data, error } = await supabase
        .from("sl_groups")
        .select("*")
        .order("created_at", { ascending: false });

      if (!active) return;

      if (error) {
        console.error("Groups load error:", error);
        setGroupLoadDebug("DATABASE ERROR: " + error.message);
        setStatusMsg("Groups load nahi hue: " + error.message);
        return;
      }

      const rows = data || [];
      setGroups(rows);
      const approvedGroupIds = rows
        .filter(g => g.status === "approved")
        .map(g => g.id);

      if (approvedGroupIds.length) {
        const { data: memberRows, error: countError } = await supabase
          .from("sl_group_members")
          .select("group_id")
          .in("group_id", approvedGroupIds)
          .eq("status", "approved");

        if (!countError) {
          const counts = {};
          (memberRows || []).forEach(member => {
            const id = String(member.group_id);
            counts[id] = (counts[id] || 0) + 1;
          });
          setGroupMemberCounts(counts);
        } else {
          setGroupMemberCounts({});
        }
      } else {
        setGroupMemberCounts({});
      }
      if (authUser?.id) {
        const { data: mine } = await supabase.from("sl_group_members")
          .select("group_id").eq("user_id", authUser.id).eq("status", "approved");
        setJoinedGroupIds((mine || []).map(m => String(m.group_id)));
      } else setJoinedGroupIds([]);
      setGroupLoadDebug("Database se " + rows.length + " groups mile; Pending: " + rows.filter(g => g.status === "pending").length);
    };

    loadGroups();

    if (authUser?.id) {
      channel = supabase
        .channel("sl-groups-live-" + authUser.id)
        .on("postgres_changes", {
          event: "*",
          schema: "public",
          table: "sl_groups"
        }, () => loadGroups())
        .subscribe();
    }

    const refreshOnFocus = () => {
      if (document.visibilityState === "visible") loadGroups();
    };
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnFocus);

    return () => {
      active = false;
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnFocus);
      if (channel) supabase.removeChannel(channel);
    };
  }, [authUser?.id, isCreator]);

  const createGroupRequest = async (e) => {
    e.preventDefault();
    if (!authUser) {
      setStatusMsg("Group banane ke liye login karein.");
      return;
    }
    if (!groupName.trim()) {
      setStatusMsg("Group ka naam enter karein.");
      return;
    }
    setGroupLoading(true);
    const { data, error } = await supabase.rpc("sl_create_group", {
      p_name: groupName.trim(),
      p_description: groupDescription.trim(),
      p_visibility: groupVisibility
    });
    setGroupLoading(false);
    if (error) {
      alert("GROUP ERROR: " + error.message); setStatusMsg("Group request nahi hui: " + error.message);
      return;
    }
    setGroupName("");
    setGroupDescription("");
    setGroupVisibility("public");
    setShowCreateGroup(false);
    alert(data ? "GROUP SUCCESS! ID: " + data : "GROUP ERROR: No ID returned"); setStatusMsg(data ? "Group submit successful! ID: " + data : "Group create nahi hua: server ne ID nahi diya.");
    const { data: refreshed } = await supabase.from("sl_groups").select("*").order("created_at", { ascending: false });
    if (refreshed) setGroups(refreshed);
  };

  const joinGroup = async (group) => {
    if (!authUser) {
      setAuthMode("login");
      setStatusMsg("Group join karne ke liye pehle Google se login karein.");
      setTab("account");
      return;
    }
    const { data, error } = await supabase.rpc("sl_request_group_join", {
      p_group_id: group.id
    });
    if (error) {
      setStatusMsg("Join request nahi hui: " + error.message);
      return;
    }
    if (data === "joined") {
      setJoinedGroupIds(prev => [...new Set([...prev, String(group.id)])]);
      setJoinedPopup(group.name + " — Joined Successfully!");
      setTimeout(() => setJoinedPopup(""), 3000);
    }
  };

  const reviewGroup = async (group, approve) => {
    if (!isCreator) return;
    const { error } = await supabase.rpc("sl_review_group", {
      p_group_id: group.id,
      p_approve: approve
    });
    if (error) {
      setStatusMsg("Group review nahi hua: " + error.message);
      return;
    }
    setGroups(prev => prev.filter(g => String(g.id) !== String(group.id)));
    setStatusMsg(approve ? "Group approve ho gaya." : "Group reject ho gaya.");
    const { data } = await supabase.from("sl_groups").select("*").order("created_at", { ascending: false });
    if (data) setGroups(data);
  };

  const deleteGroup = async (group) => {
    const allowed = isCreator || (
      authUser?.id === group.created_by
    );
    if (!allowed) return;
    if (!window.confirm("Kya aap ye group delete karna chahte hain?")) return;
    const { error } = await supabase.rpc("sl_delete_group", {
      p_group_id: group.id
    });
    if (error) {
      setStatusMsg("Group delete nahi hua: " + error.message);
      return;
    }
    setGroups(prev => prev.filter(g => String(g.id) !== String(group.id)));
    setStatusMsg("Group delete ho gaya.");
  };



  const saveGroupDetails = async () => {
    const allowed = isCreator || authUser?.id === activeGroup?.created_by;
    if (!allowed || !activeGroup?.id) return;

    if (editGroupName.trim().length < 3) {
      setStatusMsg("Group name kam se kam 3 characters ka hona chahiye.");
      return;
    }

    setGroupDetailsSaving(true);
    const { error } = await supabase.rpc("sl_update_group_details", {
      p_group_id: activeGroup.id,
      p_name: editGroupName.trim(),
      p_description: editGroupDescription.trim(),
      p_visibility: editGroupVisibility
    });
    setGroupDetailsSaving(false);

    if (error) {
      setStatusMsg("Group details update nahi hui: " + error.message);
      return;
    }

    const updated = {
      ...activeGroup,
      name: editGroupName.trim(),
      description: editGroupDescription.trim() || null,
      visibility: editGroupVisibility
    };
    setActiveGroup(updated);
    setGroups(prev => prev.map(g =>
      String(g.id) === String(updated.id) ? { ...g, ...updated } : g
    ));
    setStatusMsg("Group details successfully update ho gayi.");
  };

  const enrichGroupMessages = async (messages) => {
    const list = messages || [];
    const ids = [...new Set(list.map(m => m.sender_id).filter(Boolean))];
    if (!ids.length) return list;

    try {
      const { data: profiles } = await supabase
        .from("user_profiles")
        .select("id,display_name,avatar_url")
        .in("id", ids);

      const profileMap = Object.fromEntries(
        (profiles || []).map(p => [p.id, p])
      );

      return list.map(msg => ({
        ...msg,
        sender_name: profileMap[msg.sender_id]?.display_name || msg.sender_name || "Member",
        sender_avatar_url: profileMap[msg.sender_id]?.avatar_url || ""
      }));
    } catch (error) {
      console.warn("Message profile lookup failed", error);
      return list;
    }
  };

  const openGroupChat = async (group) => {
    if (!authUser) {
      setStatusMsg("Chat ke liye login karein.");
      return;
    }

    setGroupChatLoading(true);
    const { data: member, error: memberError } = await supabase
      .from("sl_group_members")
      .select("role,status")
      .eq("group_id", group.id)
      .eq("user_id", authUser.id)
      .maybeSingle();

    if (!isCreator && (memberError || member?.status !== "approved")) {
      setGroupChatLoading(false);
      setStatusMsg("Chat dekhne ke liye pehle group join karein.");
      return;
    }

    setActiveGroup(group);
    setEditGroupName(group.name || "");
    setEditGroupDescription(group.description || "");
    setEditGroupVisibility(group.visibility || "public");
    setActiveGroupMember(isCreator ? { ...(member || {}), role:"admin", status:"approved" } : member);

    const { data, error } = await supabase
      .from("sl_group_messages")
      .select("*")
      .eq("group_id", group.id)
      .order("created_at", {ascending:true})
      .limit(300);

    setGroupChatLoading(false);
    if (error) {
      setStatusMsg("Messages load nahi hue: " + error.message);
      return;
    }
    setGroupMessages(await enrichGroupMessages(data || []));
  };


  const loadGroupMembers = async () => {
    if (!activeGroup?.id) return;
    setGroupMemberLoading(true);
    const { data, error } = await supabase
      .from("sl_group_members")
      .select("*")
      .eq("group_id", activeGroup.id)
      .order("created_at", { ascending: true });

    if (error) {
      setGroupMemberLoading(false);
      setStatusMsg("Members load nahi hue: " + error.message);
      return;
    }

    const memberIds = [...new Set((data || []).map(m => m.user_id).filter(Boolean))];
    let profileMap = {};

    if (memberIds.length) {
      const { data: profiles, error: profileError } = await supabase
        .from("user_profiles")
        .select("id,display_name,avatar_url")
        .in("id", memberIds);

      if (!profileError) {
        profileMap = Object.fromEntries(
          (profiles || []).map(profile => [profile.id, profile])
        );
      }
    }

    setGroupMembers((data || []).map(member => ({
      ...member,
      profile: profileMap[member.user_id] || null
    })));
    setGroupMemberLoading(false);
  };

  const reviewGroupMember = async (member, approve) => {
    const allowed = isCreator ||
      ["owner", "admin"].includes(activeGroupMember?.role);
    if (!allowed || !activeGroup) return;

    const { error } = await supabase.rpc("sl_review_group_member", {
      p_group_id: activeGroup.id,
      p_user_id: member.user_id,
      p_approve: approve
    });

    if (error) {
      setStatusMsg("Member request update nahi hui: " + error.message);
      return;
    }

    setStatusMsg(approve ? "Member approve ho gaya." : "Join request reject ho gayi.");
    await loadGroupMembers();
  };

  const changeGroupAdmin = async (member, makeAdmin) => {
    const allowed = isCreator || activeGroupMember?.role === "owner";
    if (!allowed || !activeGroup) return;

    const { error } = await supabase.rpc("sl_set_group_admin", {
      p_group_id: activeGroup.id,
      p_user_id: member.user_id,
      p_make_admin: makeAdmin
    });

    if (error) {
      setStatusMsg("Admin role update nahi hua: " + error.message);
      return;
    }

    setStatusMsg(makeAdmin ? "Member ko Admin bana diya." : "Admin role hata diya.");
    await loadGroupMembers();
  };

  const canSendGroupMessage = Boolean(
    activeGroup &&
    activeGroupMember?.status === "approved" &&
    (activeGroup.messages_enabled !== false ||
      ["owner","admin"].includes(activeGroupMember?.role) || isCreator)
  );

  const sendGroupMessage = async (e) => {
    e.preventDefault();
    const message = groupMessageDraft.trim();
    if (!message || !canSendGroupMessage || groupMessageSending) return;

    setGroupMessageSending(true);
    setGroupChatError("");

    try {
      const senderName = displayName;

      const { data, error } = await supabase.from("sl_group_messages")
        .insert({
          group_id: activeGroup.id,
          sender_id: authUser.id,
          sender_name: senderName,
          message_text: message
        }).select().single();

      if (error) {
        setGroupChatError(error.message || "Unknown database error");
        return;
      }

      const [enrichedMessage] = await enrichGroupMessages([data]);
    setGroupMessages(prev => [...prev, enrichedMessage]);
      setGroupMessageDraft("");
    } catch (error) {
      setGroupChatError(error?.message || String(error));
    } finally {
      setGroupMessageSending(false);
    }
  };

  const sendGroupMedia = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      setGroupChatError("Sirf photo ya video select karein.");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setGroupChatError("File 50 MB se chhoti honi chahiye.");
      return;
    }
    if (!canSendGroupMessage || !authUser || !activeGroup || groupMessageSending) return;

    setGroupMessageSending(true);
    setGroupChatError("");

    let mediaStage = "Storage upload";
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${authUser.id}/groups/${activeGroup.id}/${Date.now()}-${safeName}`;

      if (file.type.startsWith("video/")) {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        const accessToken = sessionData?.session?.access_token;
        if (!accessToken) throw new Error("Login session expire ho gayi. Dobara login karein.");

        await new Promise((resolve, reject) => {
          const upload = new tus.Upload(file, {
            endpoint: `${supabase.supabaseUrl}/storage/v1/upload/resumable`,
            retryDelays: [0, 1000, 3000, 5000, 10000],
            chunkSize: 6 * 1024 * 1024,
            headers: {
              authorization: `Bearer ${accessToken}`,
              apikey: supabase.supabaseKey
            },
            metadata: {
              bucketName: "post-media",
              objectName: path,
              contentType: file.type,
              cacheControl: "3600"
            },
            onError: reject,
            onSuccess: resolve
          });
          upload.start();
        });
      } else {
        const { error: uploadError } = await supabase.storage
          .from("post-media")
          .upload(path, file, { contentType: file.type });
        if (uploadError) throw uploadError;
      }

      mediaStage = "Database message save";
      const mediaUrl = supabase.storage.from("post-media").getPublicUrl(path).data.publicUrl;
      const senderName = displayName;

      const { data, error } = await supabase.from("sl_group_messages")
        .insert({
          group_id: activeGroup.id,
          sender_id: authUser.id,
          sender_name: senderName,
          message_text: file.name.slice(0, 4000),
          media_url: mediaUrl,
          media_type: file.type.startsWith("video/") ? "video" : "image"
        }).select().single();

      if (error) throw error;
      const [enrichedMessage] = await enrichGroupMessages([data]);
      setGroupMessages(prev => [...prev, enrichedMessage]);
    } catch (error) {
      console.error("Group media error:", mediaStage, error);
      setGroupChatError(mediaStage + " failed: " + (error?.message || String(error)));
    } finally {
      setGroupMessageSending(false);
    }
  };

  const toggleGroupMessages = async () => {
    if (!activeGroup) return;
    const allowed = isCreator ||
      ["owner","admin"].includes(activeGroupMember?.role);
    if (!allowed) return;

    const enabled = activeGroup.messages_enabled === false;
    const { error } = await supabase.rpc("sl_set_group_messages_enabled", {
      p_group_id: activeGroup.id,
      p_enabled: enabled
    });

    if (error) {
      setStatusMsg("Setting change nahi hui: " + error.message);
      return;
    }

    setActiveGroup(prev => ({...prev, messages_enabled:enabled}));
    setGroups(prev => prev.map(g =>
      String(g.id) === String(activeGroup.id)
        ? {...g, messages_enabled:enabled} : g
    ));
    setStatusMsg(enabled ? "Sab members message kar sakte hain." : "Ab sirf Owner aur Admin message kar sakte hain.");
  };

  useEffect(() => {
    if (!activeGroup?.id || groupInnerTab === "chat" || groupInnerTab === "settings") return;
    loadGroupMembers();
  }, [activeGroup?.id, groupInnerTab]);

  useEffect(() => {
    if (!activeGroup?.id) return;
    const channel = supabase.channel("group-chat-" + activeGroup.id)
      .on("postgres_changes", {
        event:"INSERT",
        schema:"public",
        table:"sl_group_messages",
        filter:"group_id=eq." + activeGroup.id
      }, async payload => {
        const [enrichedMessage] = await enrichGroupMessages([payload.new]);
        setGroupMessages(prev =>
          prev.some(m => String(m.id) === String(enrichedMessage.id))
            ? prev : [...prev, enrichedMessage]
        );
      }).subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [activeGroup?.id]);

  const [liveMusicState, setLiveMusicState] = useState({
    title: "",
    artist: "Snakelive Live",
    src: "",
    is_playing: false,
  });

  useEffect(() => {
    if (isCreator) return;
    const creatorLiveActive = Boolean(liveMusicState?.is_playing);
    if (!creatorLiveActive) {
      setIsPlaying(false);
      if (typeof setLiveListening === "function") {
        try { setLiveListening(false); } catch (_) {}
      }
      if (typeof setLiveSong === "function") {
        try { setLiveSong(null); } catch (_) {}
      }
      if (listenerVideoRef.current) {
        try {
          listenerVideoRef.current.pause();
          listenerVideoRef.current.currentTime = 0;
        } catch (_) {}
      }
    }
  }, [isCreator, liveMusicState?.is_playing]);
  const [listenerPlaying, setListenerPlaying] = useState(false);
  const [hideListenButton, setHideListenButton] = useState(false);
  useEffect(() => {
    if (!listenerPlaying) {
      setHideListenButton(false);
      return;
    }
    const timer = setTimeout(() => setHideListenButton(true), 5000);
    return () => clearTimeout(timer);
  }, [listenerPlaying]);
  const [listenerDismissed, setListenerDismissed] = useState(false);
  const previousLiveActive = useRef(false);
  useEffect(() => {
    const liveActive = Boolean(liveMusicState?.is_playing && liveMusicState?.src);
    if (liveActive && !previousLiveActive.current) {
      setListenerDismissed(false);
    }
    previousLiveActive.current = liveActive;
  }, [liveMusicState?.is_playing, liveMusicState?.src]);
  const [listenerError, setListenerError] = useState("");
  const listenerVideoRef = useRef(null);

    const syncLiveMusic = async (trackObj, playingFlag) => {
    if (!isCreator || !supabase) return false;

    const trackUrl = (
      trackObj?.src ||
      trackObj?.song_url ||
      trackObj?.url ||
      liveMusicState?.src ||
      ""
    ).toString().trim();

    const payload = {
      id: "current",
      title: (trackObj?.title || liveMusicState?.title || "Live Track").toString(),
      artist: (trackObj?.artist || "Snakelive Live").toString(),
      src: trackUrl,
      is_playing: Boolean(playingFlag),
      updated_at: new Date().toISOString(),
    };

    try {
      const { error } = await supabase
        .from("live_music")
        .upsert(payload, { onConflict: "id" });

      if (error) {
        console.error("Live music sync failed:", error.message);
        setCreatorMsg("Live sync failed: " + error.message);
        return false;
      }

      setLiveMusicState(payload);
      return true;
    } catch (err) {
      console.error("Live music sync failed:", err);
      setCreatorMsg("Live sync failed. Check connection.");
      return false;
    }
  };
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const loadCurrentLive = async () => {
      try {
        const { data } = await supabase
          .from("live_music")
          .select("title, artist, src, is_playing")
          .eq("id", "current")
          .maybeSingle();
        if (active && data) {
          setLiveMusicState((prev) => ({
            title: data.title || "",
            artist: data.artist || "Snakelive Live",
            src: data.src || "",
            is_playing: Boolean(data.is_playing),
          }));
          if (data.is_playing && data.src) {
          }
        }
      } catch (_) {}
    };
    loadCurrentLive();

    const channel = supabase
      .channel("snakelive-live-music")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "live_music", filter: "id=eq.current" },
        (payload) => {
          const row = payload?.new;
          if (!active || !row) return;
          setLiveMusicState({
            title: row.title || "",
            artist: row.artist || "Snakelive Live",
            src: row.src || "",
            is_playing: Boolean(row.is_playing),
          });
          if (row.is_playing && row.src) {
          } else if (!row.is_playing) {
            setListenerPlaying(false);
            if (listenerVideoRef.current) {
              try { listenerVideoRef.current.pause(); } catch (_) {}
            }
          }
        }
      )
      .subscribe();

    const pollTimer = setInterval(loadCurrentLive, 4000);

    return () => {
      active = false;
      clearInterval(pollTimer);
      try { supabase.removeChannel(channel); } catch (_) {}
    };
  }, []);

  const handleToggleListenerAudio = async () => {
    const audioEl = listenerVideoRef.current;
    if (!liveMusicState?.src) return;
    if (!listenerPlaying) {
      try {
        if (audioEl) {
          if (audioEl.src !== liveMusicState.src) {
            audioEl.src = liveMusicState.src;
            audioEl.load();
          }
          await audioEl.play();
        }
        setListenerPlaying(true);
        setListenerError("");
      } catch (err) {
        setListenerPlaying(false);
        setListenerError(err?.message || "Media play nahi ho saka (direct stream/audio URL check karein).");
      }
    } else {
      try {
        if (audioEl) audioEl.pause();
      } catch (_) {}
      setListenerPlaying(false);
    }
  };
  React.useEffect(() => {
    try {
      if (isCreator) {
        localStorage.setItem("snakelive_creator_mode", "1");
      } else {
        localStorage.removeItem("snakelive_creator_mode");
      }
    } catch (_) {}
  }, [isCreator]);
    React.useEffect(() => {
      if (!isCreator) {
        setCreatorTrack(null);
      }
    }, [isCreator]);

  const [isMusicOpen, setIsMusicOpen] = useState(false);
  const [showWebsiteSettings, setShowWebsiteSettings] = useState(false);
  const [showMyPosts, setShowMyPosts] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [editProfileName, setEditProfileName] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [showWelcome, setShowWelcome] = React.useState(true);
  const closeWelcome = () => {
    setShowWelcome(false);
  };
  const handleOpenMusic = React.useCallback(() => setIsMusicOpen(true), []);
  const handleCloseMusic = React.useCallback(() => setIsMusicOpen(false), []);
  const addPost = async (e) => {
    e.preventDefault();
    const cleanText = (typeof text === "string" ? text : "").trim();

    if (!authUser) {
      setStatusMsg("Post karne ke liye pehle Account tab se login karein.");
      return;
    }
    if (!cleanText && !mediaFile) {
      setStatusMsg("Caption likhein ya photo/video select karein.");
      return;
    }
    if (mediaFile && !mediaFile.type.startsWith("image/") && !mediaFile.type.startsWith("video/")) {
      setStatusMsg("Sirf image ya video upload kar sakte hain.");
      return;
    }
    if (mediaFile && mediaFile.size > 50 * 1024 * 1024) {
      setStatusMsg("File 50 MB se chhoti honi chahiye.");
      return;
    }

    const tempId = "local-" + Date.now();
    const newItem = {
      id: tempId,
      user: displayName,
      loc: "Just now",
      avatar_url: authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || authUser.user_metadata?.photo_url || "",
      cap: cleanText,
      media_url: "",
      media_type: "",
      visibility: "public",
      user_id: authUser.id,
      created_at: new Date().toISOString(),
    };

    setPosting(true);
    setStatusMsg("");
    setPosts((prev) => [newItem, ...(Array.isArray(prev) ? prev : [])]);

    try {
      let mediaUrl = "";
      let mediaType = "";

      if (mediaFile) {
        const safeName = mediaFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = `${authUser.id}/${Date.now()}-${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("post-media")
          .upload(storagePath, mediaFile, { contentType: mediaFile.type });

        if (uploadError) throw uploadError;

        mediaUrl = supabase.storage.from("post-media").getPublicUrl(storagePath).data.publicUrl;
        mediaType = mediaFile.type.startsWith("video/") ? "video" : "image";
      }

      const { data, error } = await supabase
        .from("posts")
        .insert([{
          content: cleanText,
          user_id: authUser.id,
          display_name: displayName,
          avatar_url: authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || authUser.user_metadata?.photo_url || null,
          media_url: mediaUrl || null,
          media_type: mediaType || null,
        }])
        .select("id, created_at, avatar_url")
        .single();

      if (error) throw error;

      setPosts((prev) => prev.map((post) =>
        post.id === tempId
          ? { ...post, id: data.id, media_url: mediaUrl, media_type: mediaType, created_at: data.created_at, avatar_url: data.avatar_url || post.avatar_url }
          : post
      ));
      setText("");
      setMediaFile(null);
      setMediaPreview("");
      setStatusMsg("Post publish ho gaya.");
    } catch (err) {
      setPosts((prev) => prev.filter((post) => post.id !== tempId));
      setStatusMsg("Post save nahi hua: " + (err?.message || "Connection check karein."));
    } finally {
      setPosting(false);
    }
  };
  useEffect(() => {
    let active = true;
    const loadStories = async () => {
      if (!authUser?.id) {
        setStoryItems([]);
        return;
      }
      const { data, error } = await supabase
        .from("stories")
        .select("id, user_id, display_name, media_url, media_type, created_at, expires_at")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });
      if (error) {
        console.error("Stories load error:", error.message);
        return;
      }
      if (active) setStoryItems(Array.isArray(data) ? data : []);
    };
    loadStories();
    return () => { active = false; };
  }, [authUser?.id]);

  const uploadStory = async () => {
    if (!authUser?.id || !storyFile) {
      setStoryStatus("Pehle login karein aur photo/video select karein.");
      return;
    }
    setStoryStatus("Story upload ho rahi hai...");
    try {
      const safeName = storyFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${authUser.id}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from("story-media")
        .upload(storagePath, storyFile, { contentType: storyFile.type });
      if (uploadError) throw uploadError;

      const mediaUrl = supabase.storage.from("story-media").getPublicUrl(storagePath).data.publicUrl;
      const { data, error } = await supabase.from("stories").insert({
        user_id: authUser.id,
        display_name: displayName,
        media_url: mediaUrl,
        media_type: storyFile.type.startsWith("video/") ? "video" : "image",
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      }).select("id, user_id, display_name, media_url, media_type, created_at, expires_at").single();

      if (error) throw error;
      setStoryItems(prev => [data, ...prev]);
      setStoryFile(null);
      setStoryPreview("");
      setStoryStatus("Story successfully upload ho gayi!");
    } catch (err) {
      setStoryStatus("Story upload nahi hui: " + (err?.message || "Dobara try karein."));
    }
  };

  const deleteStory = async (story) => {
    if (!authUser?.id || story.user_id !== authUser.id) return;
    if (!window.confirm("Apni story delete karni hai?")) return;
    try {
      const marker = "/story-media/";
      const path = story.media_url?.includes(marker) ? story.media_url.split(marker)[1].split("?")[0] : null;
      if (path) {
        const { error: storageError } = await supabase.storage.from("story-media").remove([decodeURIComponent(path)]);
        if (storageError) throw storageError;
      }
      const { error } = await supabase.from("stories").delete().eq("id", story.id).eq("user_id", authUser.id);
      if (error) throw error;
      setStoryItems(prev => prev.filter(item => item.id !== story.id));
      setActiveStory(null);
      setStoryStatus("Story delete ho gayi.");
    } catch (err) {
      setStoryStatus("Delete nahi hui: " + (err?.message || "Dobara try karein."));
    }
  };

  const toggleFollow = async (post) => {
    if (!authUser) { setStatusMsg("Follow karne ke liye pehle login karein."); return; }
    const targetId = post?.user_id;
    if (!targetId || targetId === authUser.id) return;
    const existing = following.find(item => item.following_id === targetId);
    if (existing) {
      const { error } = await supabase.from("user_follows").delete()
        .eq("follower_id", authUser.id).eq("following_id", targetId);
      if (error) { setStatusMsg("Unfollow nahi hua: " + error.message); return; }
      setFollowing(prev => prev.filter(item => item.following_id !== targetId));
      setStatusMsg("Unfollow kar diya.");
    } else {
      const { data, error } = await supabase.from("user_follows").insert([{
        follower_id: authUser.id,
        following_id: targetId,
      }]).select("following_id").single();
      if (error) { setStatusMsg("Follow nahi hua: " + error.message); return; }
      setFollowing(prev => [...prev, data || { following_id: targetId }]);
      setStatusMsg("Follow kar liya.");
    }
  };

  useEffect(() => {
    if (!authUser?.id) return;
    const metadata = authUser.user_metadata || {};
    const name = metadata.display_name || metadata.full_name || metadata.name || authUser.email?.split("@")[0] || "Member";
    const avatar = metadata.avatar_url || metadata.picture || metadata.photo_url || null;
    const now = new Date().toISOString();
    supabase.from("user_profiles").upsert({
      id: authUser.id, display_name: name, avatar_url: avatar,
      created_at: now, updated_at: now
    }, { onConflict: "id" }).then(({ error }) => {
      if (error) console.error("Profile sync error:", error.message);
    });
  }, [authUser?.id]);

  const openPublicProfile = async (targetId) => {
    if (!targetId) return;
    if (targetId === authUser?.id) {
      setPublicProfile({
        id: targetId, display_name: displayName,
        avatar_url: authUser?.user_metadata?.avatar_url || authUser?.user_metadata?.picture || authUser?.user_metadata?.photo_url || null
      });
    }
    setPublicProfileLoading(true);
    setPublicProfile(prev => prev?.id === targetId ? prev : { id: targetId, display_name: "Loading profile..." });
    try {
      const [profileRes, followersRes, followingRes] = await Promise.all([
        supabase.from("user_profiles").select("id,display_name,avatar_url").eq("id", targetId).maybeSingle(),
        supabase.from("user_follows").select("follower_id").eq("following_id", targetId),
        supabase.from("user_follows").select("following_id").eq("follower_id", targetId)
      ]);
      const followerIds = (followersRes.data || []).map(x => x.follower_id);
      const followingIds = (followingRes.data || []).map(x => x.following_id);
      const allIds = [...new Set([...followerIds, ...followingIds])];
      const peopleRes = allIds.length
        ? await supabase.from("user_profiles").select("id,display_name,avatar_url").in("id", allIds)
        : { data: [] };
      const people = peopleRes.data || [];
      const profileFromPost = posts.find(x => x.user_id === targetId);
      const own = targetId === authUser?.id;
      const profile = profileRes.data || {
        id: targetId,
        display_name: own ? displayName : (profileFromPost?.user || "SnakeLive Member"),
        avatar_url: own
          ? (authUser?.user_metadata?.avatar_url || authUser?.user_metadata?.picture || authUser?.user_metadata?.photo_url || null)
          : (profileFromPost?.avatar_url || null)
      };
      const person = id => people.find(x => x.id === id) || {
        id,
        display_name: posts.find(x => x.user_id === id)?.user || "SnakeLive Member",
        avatar_url: posts.find(x => x.user_id === id)?.avatar_url || null
      };
      setPublicProfile(profile);
      setPublicFollowers(followerIds.map(person));
      setPublicFollowing(followingIds.map(person));
    } catch (error) {
      console.error("Public profile error:", error);
      setStatusMsg("Profile load nahi hua: " + (error.message || "Try again"));
    } finally {
      setPublicProfileLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    if (!authUser?.id) { setFollowing([]); return () => { active = false; }; }
    const loadFollowing = async () => {
      const [followingRes, followersRes] = await Promise.all([
        supabase.from("user_follows").select("following_id").eq("follower_id", authUser.id),
        supabase.from("user_follows").select("follower_id").eq("following_id", authUser.id)
      ]);

      if (active && !followingRes.error) setFollowing(followingRes.data || []);
      if (active && !followersRes.error) setFollowers(followersRes.data || []);

      if (followingRes.error) console.error("Following load error:", followingRes.error.message);
      if (followersRes.error) console.error("Followers load error:", followersRes.error.message);
    };
    loadFollowing();
    return () => { active = false; };
  }, [authUser?.id]);

  const handleProfilePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !authUser) return;
    if (!file.type.startsWith("image/")) { setStatusMsg("Sirf image select karein."); return; }
    if (file.size > 5 * 1024 * 1024) { setStatusMsg("Profile photo 5 MB se chhoti honi chahiye."); return; }
    setProfilePhotoUploading(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const path = `${authUser.id}/profile-${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("post-media")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;
      const url = supabase.storage.from("post-media").getPublicUrl(path).data.publicUrl;
      const { data, error } = await supabase.auth.updateUser({ data: { avatar_url: url } });
      if (error) throw error;
      if (data?.user) setAuthUser(data.user);

      const { error: postsAvatarError } = await supabase
        .from("posts")
        .update({ avatar_url: url })
        .eq("user_id", authUser.id);

      if (postsAvatarError) {
        console.error("Posts avatar update error:", postsAvatarError.message);
        setStatusMsg("Profile photo update ho gayi, lekin purani posts update nahi hui: " + postsAvatarError.message);
        return;
      }

      setStatusMsg("Profile photo aur purani posts dono update ho gayi.");
    } catch (err) {
      setStatusMsg("Photo upload nahi hui: " + (err?.message || "Dobara try karein."));
    } finally { setProfilePhotoUploading(false); }
  };

  const handleRemoveProfilePhoto = async () => {
    const { data, error } = await supabase.auth.updateUser({ data: { avatar_url: null, picture: null, photo_url: null } });
    if (error) { setStatusMsg("Photo remove nahi hui: " + error.message); return; }
    if (data?.user) setAuthUser(data.user);
    setStatusMsg("Profile photo remove ho gayi.");
  };

  const handleLogout = async () => {
  await supabase.auth.signOut();
};

const handleSaveProfile = async () => {
    const cleanName = editProfileName.trim();
    if (!cleanName || !authUser) return;
    const { data, error } = await supabase.auth.updateUser({ data: { display_name: cleanName } });
    if (error) { setAuthError(error.message); return; }
    if (data?.user) setAuthUser(data.user);
    setEditingProfile(false);
    setAuthMessage("Profile updated successfully.");
  };

  const handleGoogleLogin = async () => {
  setAuthError("");
  setAuthMessage("");

  if (!authName.trim()) {
    setAuthError("Google se continue karne se pehle username enter karein.");
    return;
  }

  setAuthLoading(true);
  sessionStorage.setItem("snakelive_google_display_name", authName.trim());

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`,
    },
  });

  if (error) {
    sessionStorage.removeItem("snakelive_google_display_name");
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
    if (!authName.trim()) {
      setAuthError("Apna display name enter karein.");
      setAuthLoading(false);
      return;
    }
    const { error } = await supabase.auth.signUp({
      email: authEmail,
      password: authPassword,
      options: { data: { display_name: authName.trim() } },
    });
    if (error) setAuthError(error.message);
    else setAuthMessage("Account ban gaya! Email verification link check karein.");
  } else {
    const { error } = await supabase.auth.signInWithPassword({
      email: authEmail,
      password: authPassword,
    });
    if (error) {
      setAuthError(error.message);
    } else {
      const { error: profileError } = await supabase.auth.updateUser({
        data: { display_name: authName.trim() },
      });
      if (profileError) {
        setAuthError("Login ho gaya, username save nahi hua: " + profileError.message);
      } else {
        setAuthMessage("Welcome, " + authName.trim() + "!");
      }
    }
  }

  setAuthLoading(false);
};


  const feedTabs = ["home", "live", "notices", "groups", "account"];
  const handleFeedTouchStart = (e) => {
    const target = e.target;
    if (target?.closest?.(".sl-chat-room")) {
      feedTouchStart.current = null;
      return;
    }
    if (!target || !target.closest ||
        target.closest("input, textarea, button, a, label, video, audio, select, [contenteditable='true']")) {
      feedTouchStart.current = null;
      return;
    }
    let node = target;
    while (node && node !== e.currentTarget) {
      if (node instanceof HTMLElement && node.scrollWidth > node.clientWidth + 8) {
        const overflowX = window.getComputedStyle(node).overflowX;
        if (overflowX === "auto" || overflowX === "scroll") {
          feedTouchStart.current = null;
          return;
        }
      }
      node = node.parentElement;
    }
    const touch = e.touches?.[0];
    if (touch) feedTouchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleFeedTouchEnd = (e) => {
    const start = feedTouchStart.current;
    feedTouchStart.current = null;
    const touch = e.changedTouches?.[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 25 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
    const current = feedTabs.indexOf(tab);
    const next = dx < 0 ? current + 1 : current - 1;
    if (next >= 0 && next < feedTabs.length) setTab(feedTabs[next]);
  };

  return (
    <div
      style={{ touchAction: "auto" }}
      onTouchStartCapture={handleFeedTouchStart}
      onTouchEndCapture={handleFeedTouchEnd}
      onTouchCancel={() => { feedTouchStart.current = null; }}
    >
        {showWelcome && (
          <div style={{ position: "fixed", inset: 0, zIndex: 9998, background: "rgba(2,6,23,0.8)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
            <div style={{ background: "#0f172a", border: "1px solid rgba(148,163,184,0.3)", borderRadius: 14, padding: 20, maxWidth: 360, width: "100%" }}>
              <h3 style={{ margin: "0 0 8px" }}>Welcome to snakelive</h3>
              <p style={{ margin: "0 0 14px", fontSize: 14, color: "#94a3b8" }}>Music sunein ya apna favorite song suggest karein.</p>
              <button type="button" onClick={() => { closeWelcome(); setIsMusicOpen(true); }} style={{ width: "100%", padding: "10px 12px", marginBottom: 8, borderRadius: 8, border: "none", background: "#10b981", color: "#042f2e", fontWeight: 700, cursor: "pointer" }}>Play Song</button>
              <button type="button" onClick={() => { closeWelcome(); setIsMusicOpen(true); }} style={{ width: "100%", padding: "10px 12px", marginBottom: 8, borderRadius: 8, border: "1px solid #334155", background: "transparent", color: "#e2e8f0", cursor: "pointer" }}>Suggest your favorite song</button>
              <button type="button" onClick={closeWelcome} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: 13 }}>Skip</button>
            </div>
          </div>
        )}
      <header className="topbar">
        <span className="brand">snakelive</span>
  <button type="button" onClick={() => { if (isPlaying && !isCreator) { setIsPlaying(false); setListenerPlaying(false); if (listenerVideoRef.current) { try { listenerVideoRef.current.pause(); listenerVideoRef.current.currentTime = 0; } catch (_) {} } } else { setIsMusicOpen(true); } }} style={{ backgroundColor: isPlaying ? "#10b981" : "#1e293b", color: isPlaying ? "#042f2e" : "#e2e8f0", border: "1px solid rgba(148, 163, 184, 0.3)", borderRadius: "999px", padding: "4px 10px", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}>{(!isCreator ? listenerPlaying : isPlaying) ? "♪ Music On" : "♪ Music"}</button>
      </header>
        <>
      <main className="container">
        {tab === "home" && (
          <>
            <div className="space-y-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-white tracking-tight">Your feed</h1>
            <p className="text-xs text-slate-400">A little inspiration. A lot of connection.</p>
            <div className="sl-feed-search">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                value={feedSearch}
                onChange={e => setFeedSearch(e.target.value)}
                placeholder="Search posts, people or places..."
                aria-label="Search posts by username, caption or location"
              />
              {feedSearch && <button type="button" onClick={() => setFeedSearch("")} aria-label="Clear search">×</button>}
            </div>
          </div>

                      {feedSearch.trim() && !posts.some((p) => {
              const vis = p.visibility || "public";
              const visible = vis !== "personal" || Boolean(user && p.user_id && p.user_id === user.id);
              const q = feedSearch.trim().toLowerCase();
              return visible && [p.user, p.loc, p.cap, p.content].some(value =>
                String(value || "").toLowerCase().includes(q)
              );
            }) && (
              <div className="sl-empty-search" role="status">
                No results found for “{feedSearch.trim()}”. Try another search.
              </div>
            )}

            <section style={{ background: "#121824", border: "1px solid rgba(148,163,184,.14)", borderRadius: 16, padding: 12, marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, overflowX: "auto" }}>
              <label style={{ flex: "0 0 76px", textAlign: "center", cursor: "pointer", color: "#5eead4", fontSize: 12 }}>
                <span style={{ width: 54, height: 54, margin: "0 auto 6px", borderRadius: "50%", border: "2px dashed #2dd4bf", display: "grid", placeItems: "center", fontSize: 28 }}>+</span>
                Add Story
                <input type="file" accept="image/*,video/*" style={{ display: "none" }} disabled={!authUser} onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setStoryFile(file);
                    setStoryPreview(URL.createObjectURL(file));
                    setStoryStatus("");
                  }
                  e.target.value = "";
                }} />
              </label>
              {storyItems.map(story => (
                <button key={story.id} type="button" onClick={() => setActiveStory(story)} style={{ flex: "0 0 76px", border: 0, background: "none", color: "#e2e8f0", cursor: "pointer", fontSize: 11, textAlign: "center" }}>
                  <span style={{ width: 54, height: 54, margin: "0 auto 6px", padding: 2, borderRadius: "50%", display: "block", background: "linear-gradient(135deg,#2dd4bf,#10b981)" }}>
                    {story.media_type === "video"
                      ? <span style={{ width: "100%", height: "100%", borderRadius: "50%", background: "#172333", display: "grid", placeItems: "center" }}>▶</span>
                      : <img src={story.media_url} alt="" style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }} />}
                  </span>
                  <span style={{ display: "block", maxWidth: 76, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{story.display_name || "Member"}</span>
                </button>
              ))}
            </div>
            {storyPreview && (
              <div style={{ marginTop: 12 }}>
                {storyFile?.type.startsWith("video/")
                  ? <video src={storyPreview} controls style={{ width: "100%", maxHeight: 220, borderRadius: 12 }} />
                  : <img src={storyPreview} alt="Story preview" style={{ width: "100%", maxHeight: 220, objectFit: "contain", borderRadius: 12 }} />}
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button type="button" onClick={uploadStory} style={{ flex: 1, padding: 10, borderRadius: 10, background: "#10b981", color: "#052e26", fontWeight: 700 }}>Share Story</button>
                  <button type="button" onClick={() => { setStoryFile(null); setStoryPreview(""); }} style={{ padding: 10, borderRadius: 10, background: "#334155", color: "white" }}>Cancel</button>
                </div>
              </div>
            )}
            {storyStatus && <p style={{ color: "#5eead4", fontSize: 12, marginTop: 8 }}>{storyStatus}</p>}
          </section>

          {activeStory && (
            <div onClick={() => setActiveStory(null)} style={{ position: "fixed", inset: 0, zIndex: 9999, background: "#000e", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
              <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 460, background: "#111827", borderRadius: 16, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "white", marginBottom: 10 }}>
                  <strong>{activeStory.display_name || "Member"}</strong>
                  <button type="button" onClick={() => setActiveStory(null)} style={{ color: "white", background: "transparent", fontSize: 22 }}>×</button>
                </div>
                {activeStory.media_type === "video"
                  ? <video src={activeStory.media_url} controls autoPlay style={{ width: "100%", maxHeight: "70vh", borderRadius: 10 }} />
                  : <img src={activeStory.media_url} alt="Story" style={{ width: "100%", maxHeight: "70vh", objectFit: "contain", borderRadius: 10 }} />}
                {activeStory.user_id === authUser?.id && <button type="button" onClick={() => deleteStory(activeStory)} style={{ marginTop: 10, width: "100%", padding: 10, borderRadius: 10, background: "#7f1d1d", color: "white" }}>Delete My Story</button>}
              </div>
            </div>
          )}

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
                      key={person.following_id}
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
                          {String(posts.find(post => post.user_id === person.following_id)?.user || "SM").slice(0, 2).toUpperCase()}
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
                        {renderVal(posts.find(post => post.user_id === person.following_id)?.user || "SnakeLive Member")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
            <form className="form create-post-form" onSubmit={addPost}>
  <div className="create-post-heading">
    <div className="create-post-avatar">SL</div>
    <div><h2>Create a post</h2><p>Share what's on your mind...</p></div>
  </div>
  <input className="input create-post-caption" value={text}
    onChange={(e) => setText(e.target.value)}
    placeholder={user ? "Write a caption..." : "Login karke post likhein..."} />
  <div className="media-picker-grid">
    <label className="media-picker-button">
      <span className="media-picker-icon">▧</span>
      <span><strong>Add Photo</strong><small>Choose an image</small></span>
      <input className="media-file-input" type="file" accept="image/*" disabled={posting}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            if (mediaPreview) URL.revokeObjectURL(mediaPreview);
            setMediaFile(file);
            setMediaPreview(URL.createObjectURL(file));
          }
          e.target.value = "";
        }} />
    </label>
    <label className="media-picker-button">
      <span className="media-picker-icon">▶</span>
      <span><strong>Add Video</strong><small>Choose a video</small></span>
      <input className="media-file-input" type="file" accept="video/*" disabled={posting}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            if (mediaPreview) URL.revokeObjectURL(mediaPreview);
            setMediaFile(file);
            setMediaPreview(URL.createObjectURL(file));
          }
          e.target.value = "";
        }} />
    </label>
  </div>
  {mediaPreview && <div className="create-post-preview">
    {mediaFile?.type.startsWith("video/") ?
      <video src={mediaPreview} controls playsInline /> :
      <img src={mediaPreview} alt="Post preview" />}
    <button type="button" className="remove-media-button" onClick={() => {
      URL.revokeObjectURL(mediaPreview);
      setMediaFile(null);
      setMediaPreview("");
    }}>Remove media ✕</button>
  </div>}
  <button className="btn create-post-submit" type="submit" disabled={posting}>
    {posting ? "Posting..." : "➤ Share Post"}
  </button>
</form>

            {statusMsg && (
              <div className="card" style={{ marginBottom: 12 }}>
                <div className="meta">{renderVal(statusMsg)}</div>
              </div>
            )}

{publicProfile && (
  <div className="card" style={{ marginBottom: 14, padding: 16, border: "1px solid #10b98166" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <strong>Public Profile</strong>
      <button type="button" className="btn" onClick={() => setPublicProfile(null)}>✕ Close</button>
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 15 }}>
      {publicProfile.avatar_url
        ? <img src={publicProfile.avatar_url} alt="" referrerPolicy="no-referrer" style={{ width: 68, height: 68, borderRadius: "50%", objectFit: "cover" }} />
        : <div style={{ width: 68, height: 68, borderRadius: "50%", display: "grid", placeItems: "center", background: "#334155", fontSize: 24 }}>{String(publicProfile.display_name || "S").charAt(0).toUpperCase()}</div>}
      <div><strong>{publicProfile.display_name || "SnakeLive Member"}</strong><div className="meta">SnakeLive Member</div></div>
    </div>
    <div style={{ display: "flex", justifyContent: "space-around", textAlign: "center", margin: "18px 0" }}>
      <div><strong>{posts.filter(x => x.user_id === publicProfile.id).length}</strong><div className="meta">Posts</div></div>
      <div><strong>{publicFollowers.length}</strong><div className="meta">Followers</div></div>
      <div><strong>{publicFollowing.length}</strong><div className="meta">Following</div></div>
    </div>
    {publicProfile.id !== authUser?.id && <button type="button" className="sl-post-follow" onClick={() => toggleFollow({ user_id: publicProfile.id })}>{following.some(x => x.following_id === publicProfile.id) ? "Following" : "Follow"}</button>}
    {publicProfileLoading && <p className="meta">Profile loading...</p>}
    <div style={{ marginTop: 14 }}>
      <strong>Followers</strong>
      {publicFollowers.length === 0 ? <p className="meta">No followers yet.</p> : publicFollowers.map(person => (
        <div key={person.id} onClick={() => openPublicProfile(person.id)} style={{ display: "flex", alignItems: "center", gap: 9, padding: "8px 0", cursor: "pointer", borderTop: "1px solid #64748b33" }}>
          {person.avatar_url ? <img src={person.avatar_url} alt="" style={{ width: 34, height: 34, borderRadius: "50%", objectFit: "cover" }} /> : <span>👤</span>}
          <span>{person.display_name || "SnakeLive Member"}</span>
        </div>
      ))}
    </div>
    <div style={{ marginTop: 12 }}>
      <strong>Following</strong>
      {publicFollowing.length === 0 ? <p className="meta">Not following anyone yet.</p> : publicFollowing.map(person => (
        <div key={person.id} onClick={() => openPublicProfile(person.id)} style={{ display: "flex", alignItems: "center", gap: 9, padding: "8px 0", cursor: "pointer", borderTop: "1px solid #64748b33" }}>
          {person.avatar_url ? <img src={person.avatar_url} alt="" style={{ width: 34, height: 34, borderRadius: "50%", objectFit: "cover" }} /> : <span>👤</span>}
          <span>{person.display_name || "SnakeLive Member"}</span>
        </div>
      ))}
    </div>
    <div style={{ marginTop: 14 }}><strong>Posts</strong>
      {posts.filter(x => x.user_id === publicProfile.id).length === 0
        ? <p className="meta">No posts yet.</p>
        : posts.filter(x => x.user_id === publicProfile.id).map(post => (
          <div key={post.id} className="card" style={{ marginTop: 9 }}>
            {post.media_url && (post.media_type === "video" ? <video src={post.media_url} controls style={{ width: "100%", borderRadius: 8 }} /> : <img src={post.media_url} alt="User post" style={{ width: "100%", borderRadius: 8 }} />)}
            <div>{renderVal(post.cap || post.content || "")}</div>
          </div>
        ))}
    </div>
  </div>
)}

{posts.filter((p) => {
              const vis = p.visibility || "public";
              const visible = vis !== "personal" || Boolean(user && p.user_id && p.user_id === user.id);
              if (!visible) return false;
              const q = feedSearch.trim().toLowerCase();
              if (!q) return true;
              return [p.user, p.loc, p.cap, p.content].some(value =>
                String(value || "").toLowerCase().includes(q)
              );
            })
            .map((p) => (
              <div className="card" key={p.id}>
                <div className="sl-post-head">
                {p.avatar_url ? <img onClick={() => openPublicProfile(p.user_id)} src={p.avatar_url} alt="" referrerPolicy="no-referrer" style={{ width: 34, height: 34, borderRadius: "50%", objectFit: "cover", flexShrink: 0, cursor: "pointer" }} /> : <div onClick={() => openPublicProfile(p.user_id)} style={{ width: 34, height: 34, borderRadius: "50%", display: "grid", placeItems: "center", background: "#334155", color: "#fff", fontWeight: 700, flexShrink: 0, cursor: "pointer" }}>{String(p.user || "S").charAt(0).toUpperCase()}</div>}
                <div className="meta" onClick={() => openPublicProfile(p.user_id)} style={{ cursor: "pointer" }}>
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

                </div>
                {p.user && !(authUser?.id && p.user_id === authUser.id) && (
                  <button
                    type="button"
                    className="sl-post-follow"
                    onClick={() => {
                      if (!authUser) { setStatusMsg("Follow karne ke liye pehle login karein."); return; }
                      toggleFollow(p);
                    }}
                  >
                    {following.some(item => item.following_id === p.user_id) ? "Following" : "Follow"}
                  </button>
                )}
                <details className="sl-post-menu">
                  <summary aria-label="Post menu">•••</summary>
                  <div className="sl-post-menu-panel">
                    {Boolean(authUser?.id && p.user_id && p.user_id === authUser.id) ? (
                      <button type="button" className="sl-menu-danger" onClick={() => deleteOwnPost(p)}>🗑️ Delete Post</button>
                    ) : (
                      <>
                        <button type="button" onClick={() => togglePostSave(p)} disabled={!authUser || String(p.id).startsWith("init-") || String(p.id).startsWith("local-")}>
                          {socialSaved.some(x => String(x.post_id) === String(p.id)) ? "🔖 Remove from favorites" : "🔖 Add to favorites"}
                        </button>
                        {p.user && <button type="button" onClick={() => {
                          if (!authUser) { setStatusMsg("Unfollow karne ke liye pehle login karein."); return; }
                          toggleFollow(p);
                        }}>Unfollow</button>}
                        <button type="button" onClick={() => setStatusMsg("Report feature abhi available nahi hai; report backend setup baaki hai.")}>🚩 Report</button>
                        <button type="button" onClick={async () => {
                          const link = window.location.origin + window.location.pathname + "#post-" + encodeURIComponent(p.id);
                          try {
                            await navigator.clipboard.writeText(link);
                            setStatusMsg("Post link copy ho gaya.");
                          } catch {
                            setStatusMsg("Link copy nahi ho paya; browser clipboard permission check karein.");
                          }
                        }}>🔗 Copy link</button>
                        <button type="button" onClick={() => sharePost(p)}>↗ Share to...</button>
                        <button type="button" onClick={() => setStatusMsg("Account: " + (p.user || "Unknown") + " · Profile details abhi available nahi hain.")}>ⓘ About this account</button>
                      </>
                    )}
                  </div>
                </details>                </div>
                {p.cap && <div style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>{renderVal(p.cap)}</div>}
                {p.media_url && p.media_type === "image" && (
                  <img src={p.media_url} alt="Post" loading="lazy" style={{ width: "100%", maxHeight: 520, objectFit: "contain", borderRadius: 12, marginTop: 10, background: "#080d16" }} />
                )}
                {p.media_url && p.media_type === "video" && (
                  <video src={p.media_url} controls playsInline preload="metadata" style={{ width: "100%", maxHeight: 520, borderRadius: 12, marginTop: 10, background: "#080d16" }} />
                )}
                <div className="sl-social-row">
                  <button type="button" className={socialLikes.some(x => String(x.post_id) === String(p.id) && x.user_id === authUser?.id) ? "sl-social-active" : ""} onClick={() => togglePostLike(p)} disabled={!authUser || String(p.id).startsWith("init-") || String(p.id).startsWith("local-")}>
                    <Heart size={18} strokeWidth={1.8} fill={socialLikes.some(x => String(x.post_id) === String(p.id) && x.user_id === authUser?.id) ? "currentColor" : "none"} /> <span>{socialLikes.filter(x => String(x.post_id) === String(p.id)).length}</span>
                  </button>
                  <button type="button" onClick={() => {
                    if (commentOpenPost === p.id) {
                      setCommentOpenPost(null);
                      if (window.history.state?.snakeLiveComments) window.history.back();
                    } else {
                      if (commentOpenPost === null) {
                        window.history.pushState(
                          { ...(window.history.state || {}), snakeLiveComments: true },
                          ""
                        );
                      }
                      setCommentOpenPost(p.id);
                    }
                  }}>
                    <MessageCircle size={18} strokeWidth={1.8} /> <span>{socialComments.filter(x => String(x.post_id) === String(p.id)).length}</span>
                  </button>
                  <button type="button" onClick={() => sharePost(p)}>
                    <Share2 size={18} strokeWidth={1.8} /> <span>{shareCounts[p.id] || 0}</span>
                  </button>
                  <button type="button" className={socialSaved.some(x => String(x.post_id) === String(p.id)) ? "sl-social-active" : ""} onClick={() => togglePostSave(p)} disabled={!authUser || String(p.id).startsWith("init-") || String(p.id).startsWith("local-")}>
                    <Bookmark size={18} strokeWidth={1.8} fill={socialSaved.some(x => String(x.post_id) === String(p.id)) ? "currentColor" : "none"} /> <span>{socialSaved.some(x => String(x.post_id) === String(p.id)) ? 1 : 0}</span>
                  </button>
                </div>
                {commentOpenPost === p.id && (
                  <div className="sl-comment-panel">
                    {socialComments.filter(x => String(x.post_id) === String(p.id) && !x.parent_comment_id).map(comment => {
                      const replies = socialComments.filter(x => String(x.parent_comment_id) === String(comment.id));
                      const liked = commentLikes.some(x => String(x.comment_id) === String(comment.id) && x.user_id === authUser?.id);
                      const count = commentLikes.filter(x => String(x.comment_id) === String(comment.id)).length;
                      return (
                        <div className="sl-comment" key={comment.id}>
                          <div className="sl-comment-main">
                            {comment.avatar_url ? <img className="sl-comment-avatar" src={comment.avatar_url} alt="" /> : <span className="sl-comment-avatar sl-comment-avatar-empty">👤</span>}
                            <div className="sl-comment-content">
                              <div><strong onClick={() => openPublicProfile(comment.user_id)} style={{ cursor: "pointer" }}>{comment.display_name || "Member"}</strong> {comment.comment_text}</div>
                              <div className="sl-comment-actions">
                                <button type="button" disabled={commentLikeBusy === comment.id} onClick={() => toggleCommentLike(comment)}>{liked ? "♥" : "♡"} {count}</button>
                                <button type="button" onClick={() => { setReplyingTo(comment.id); setCommentDraft(""); }}>Reply</button>
                                <span>{replies.length} {replies.length === 1 ? "reply" : "replies"}</span>
                              </div>
                              {replies.map(reply => (
                                <div className="sl-comment-reply" key={reply.id}>
                                  {reply.avatar_url ? <img className="sl-comment-avatar" src={reply.avatar_url} alt="" /> : <span className="sl-comment-avatar sl-comment-avatar-empty">👤</span>}
                                  <div style={{ flex: 1, minWidth: 0 }}><strong onClick={() => openPublicProfile(reply.user_id)} style={{ cursor: "pointer" }}>{reply.display_name || "Member"}</strong> {reply.comment_text}
                                    {authUser?.id === reply.user_id && <button type="button" onClick={() => deleteOwnReply(reply)} style={{ display: "block", border: 0, background: "transparent", color: "#f87171", padding: "5px 0", fontSize: 11, cursor: "pointer" }}>Delete</button>}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {replyingTo && <div className="sl-replying-label">Replying to comment <button type="button" onClick={() => setReplyingTo(null)}>Cancel</button></div>}
                    <div className="sl-comment-form">
                      <input value={commentDraft} onChange={e => setCommentDraft(e.target.value)} placeholder={replyingTo ? "Reply likhein..." : "Comment likhein..."} />
                      <button type="button" onClick={() => addPostComment(p)}>➤</button>
                    </div>
                  </div>
                )}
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
          <section className={"sl-groups-page " + (activeGroup ? "has-active-group" : "")}>
            <h1>Groups</h1>
            <p className="meta">Discover communities, create groups and connect with members.</p>

            <div className="card sl-groups-toolbar">
              <div>
                <strong>SnakeLive Communities</strong>
                <div className="meta">Public and private groups</div>
              </div>
              <button type="button" onClick={() => setShowCreateGroup(v => !v)}>
                {showCreateGroup ? "Close" : "+ Create Group"}
              </button>
            </div>

            {showCreateGroup && (
              <form className="card sl-create-group" onSubmit={createGroupRequest}>
                <h3>Create a Group</h3>
                <label>Group name</label>
                <input value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="Enter group name" maxLength={60} required />
                <label>Description</label>
                <textarea value={groupDescription} onChange={e => setGroupDescription(e.target.value)} placeholder="What is this group about?" rows={3} maxLength={500} />
                <label>Group privacy</label>
                <select value={groupVisibility} onChange={e => setGroupVisibility(e.target.value)}>
                  <option value="public">Public — anyone can join</option>
                  <option value="private">Private — admin approval required</option>
                </select>
                <button type="submit" disabled={groupLoading}>
                  {groupLoading ? "Submitting..." : "Submit for Creator Approval"}
                </button>
              </form>
            )}

            {!authUser && <div className="card">Groups dekhne aur join karne ke liye login karein.</div>}

            {isCreator && (
              <section className="card sl-creator-approval">
                <div className="sl-creator-approval-heading">
                  <div>
                    <h3>👑 Creator Approval</h3>
                    <p>Pending group requests — approve or reject</p>
                    <p style={{fontSize:"12px",wordBreak:"break-word"}}>{groupLoadDebug}</p>
                    <p style={{fontSize:"11px",wordBreak:"break-all",opacity:.8}}>
                      Login: {currentAuthEmail || "No email"} | User ID: {authUser?.id || "No ID"}
                    </p>
                  </div>
                  <span className="sl-pending-count">{groups.filter(g => g.status === "pending").length}</span>
                </div>
                {groups.filter(g => g.status === "pending").map(group => (
                  <div className="sl-group-card sl-pending-group-card" key={group.id}>
                    <strong>{group.name}</strong>
                    <p>{group.description}</p>
                    <div className="meta">{group.visibility} · Pending approval</div>
                    <div className="sl-group-actions">
                      <button type="button" onClick={() => reviewGroup(group, true)}>Approve</button>
                      <button type="button" onClick={() => reviewGroup(group, false)}>Reject</button>

                    </div>
                  </div>
                ))}
              </section>
            )}


            {activeGroup && (
              <div
                className={"sl-chat-room sl-theme-" + groupTheme + (groupThemeOwnerId === authUser?.id && groupChatWallpaper !== "none" ? " sl-wallpaper-" + groupChatWallpaper : "")}
                style={{
                  "--group-theme-primary": groupThemeOwnerId === authUser?.id ? groupThemePrimary : "#9333ea",
                  "--group-theme-accent": groupThemeOwnerId === authUser?.id ? groupThemeAccent : "#ec4899"
                }}
                onTouchStart={handleGroupTouchStart}
                onTouchMove={handleGroupTouchMove}
                onTouchEnd={handleGroupTouchEnd}
              >
                <div className="sl-chat-header">
                  <button type="button" aria-label="Back to groups" onClick={() => {
                    setActiveGroup(null);
                    setGroupInnerTab("chat");
                    setGroupMembers([]);
                  }}>←</button>
                  <div className="sl-chat-group-identity">
                    <strong>{activeGroup.name}</strong>
                    <div className="meta">
                      {activeGroup.visibility === "private" ? "Private Group" : "Public Group"}
                    </div>
                  </div>
                  <div className="sl-group-header-actions">
                    {[
                      ["chat", "💬", "Chat"],
                      ["members", "👥", "Members"],
                      ["requests", "📩", "Requests"],
                      ["settings", "⚙️", "Settings"]
                    ].map(([key, icon, label]) => (
                      <button
                        type="button"
                        key={key}
                        title={label}
                        aria-label={label}
                        className={groupInnerTab === key ? "active" : ""}
                        onClick={() => setGroupInnerTab(key)}
                      >{icon}</button>
                    ))}
                  </div>
                  <span className="meta sl-chat-permission">
                    {activeGroup.messages_enabled === false ? "Admin Only" : "Everyone"}
                  </span>
                </div>

                {groupInnerTab === "chat" && (
                  <>
                    {showGroupWelcome && (
                      <div className="sl-chat-welcome">
                        <span className="sl-chat-welcome-icon">✦</span>
                        <div className="sl-chat-welcome-copy">
                          <strong>Welcome to {activeGroup.name}</strong>
                          <p>Yahan group ki baatein, photos aur videos share karein.</p>
                          <div className="sl-chat-welcome-decor" aria-hidden="true">
                            <span>✧</span><span>♡</span><span>▧</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="sl-chat-welcome-close"
                          onClick={() => setShowGroupWelcome(false)}
                          aria-label="Close welcome banner"
                        >×</button>
                      </div>
                    )}
                    <div className="sl-chat-messages">
                      {groupChatLoading && <p>Loading messages...</p>}
                      {!groupChatLoading && groupMessages.length === 0 &&
                        <p className="meta">Abhi koi message nahi hai.</p>}
                      {groupMessages.map((msg, index) => (
                          <React.Fragment key={msg.id}>
                            {msg.created_at && (!index || !groupMessages[index - 1].created_at || new Date(msg.created_at).toDateString() !== new Date(groupMessages[index - 1].created_at).toDateString()) && (
                              <div className="sl-chat-date-separator">{new Date(msg.created_at).toLocaleDateString("en-US", { month: "long", day: "numeric" })}</div>
                            )}
                        <div className={"sl-chat-message " + (msg.sender_id === authUser?.id ? "mine" : "")}>
                          <div className="sl-chat-author">
                            <button
                              type="button"
                              className="sl-chat-author-avatar"
                              onClick={() => msg.sender_id && openPublicProfile(msg.sender_id)}
                              aria-label={"View " + (msg.sender_name || "Member") + " profile"}
                            >
                              {msg.sender_avatar_url
                                ? <img src={msg.sender_avatar_url} alt="" referrerPolicy="no-referrer" />
                                : String(msg.sender_name || "M").trim().charAt(0).toUpperCase()}
                            </button>
                            <strong>{msg.sender_name || "Member"}</strong>
                          </div>
                          {msg.media_url && msg.media_type === "image" && (
                            <img
                              src={msg.media_url}
                              alt={msg.message_text || "Group photo"}
                              className="sl-chat-media"
                              loading="lazy"
                            />
                          )}
                          {msg.media_url && msg.media_type === "video" && (
                            <video
                              src={msg.media_url}
                              className="sl-chat-media"
                              controls
                              playsInline
                              preload="metadata"
                            />
                          )}
                          <div>{msg.message_text}</div>
                          {msg.created_at && <small className="sl-chat-message-time">{new Date(msg.created_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</small>}
                        </div>
                          </React.Fragment>
                      ))}
                    </div>
                    {groupChatError && (
                      <div className="sl-chat-error">Message send nahi hua: {groupChatError}</div>
                    )}
                    {canSendGroupMessage ? (
                      <>
                        <input
                          ref={groupMediaInputRef}
                          type="file"
                          accept="image/*,video/*"
                          onChange={sendGroupMedia}
                          style={{display:"none"}}
                        />
                        <form className="sl-chat-compose" onSubmit={sendGroupMessage}>
                          <button
                            type="button"
                            className="sl-chat-plus"
                            title="Photo ya video bhejein"
                            disabled={groupMessageSending}
                            onClick={() => groupMediaInputRef.current?.click()}
                          >+</button>
                          <input
                            value={groupMessageDraft}
                            onChange={e => setGroupMessageDraft(e.target.value)}
                            placeholder="Write a message..."
                            maxLength={4000}
                          />
                          <button disabled={!groupMessageDraft.trim() || groupMessageSending}>
                            {groupMessageSending ? "Sending..." : "Send"}
                          </button>
                        </form>
                      </>
                    ) : (
                      <div className="sl-chat-locked">
                        Messages OFF hain. Sirf Owner aur Admin message bhej sakte hain.
                      </div>
                    )}
                  </>
                )}

                {groupInnerTab === "members" && (
                  <div className="sl-group-panel">
                    <h3>Group Members</h3>
                    {groupMemberLoading && <p>Members load ho rahe hain...</p>}
                    {!groupMemberLoading && groupMembers.filter(m => m.status === "approved").length === 0 &&
                      <p className="meta">Abhi approved members nahi hain.</p>}
                    {groupMembers.filter(m => m.status === "approved").map(member => (
                      <div className="sl-group-person" key={member.id}>
                        <div className="sl-group-person-profile">
                          {member.profile?.avatar_url
                            ? <img src={member.profile.avatar_url} alt="" referrerPolicy="no-referrer" onClick={() => openPublicProfile(member.user_id)} />
                            : <span className="sl-group-avatar" onClick={() => openPublicProfile(member.user_id)}>{String(member.profile?.display_name || "S").charAt(0).toUpperCase()}</span>}
                          <div>
                            <strong onClick={() => openPublicProfile(member.user_id)} style={{cursor:"pointer"}}>
                              {member.profile?.display_name || "SnakeLive Member"}
                            </strong>
                            <div className="meta">{member.role === "owner" ? "👑 Owner" : member.role === "admin" ? "🛡️ Admin" : "👤 Member"}</div>
                          </div>
                        </div>
                        {(isCreator || activeGroupMember?.role === "owner") &&
                          member.role !== "owner" && member.user_id !== authUser?.id && (
                            <button type="button" onClick={() =>
                              changeGroupAdmin(member, member.role !== "admin")
                            }>
                              {member.role === "admin" ? "Remove Admin" : "Make Admin"}
                            </button>
                          )}
                      </div>
                    ))}
                  {(isCreator || ["owner", "admin"].includes(activeGroupMember?.role)) && (
              <div className="sl-admin-control-card">
                <button type="button" className="sl-admin-control-btn" onClick={() => setShowGroupAdminPanel(v => !v)}>
                  {showGroupAdminPanel ? "Close Admin Control Panel" : "⚙ Admin Control Panel"}
                </button>
                {showGroupAdminPanel && (
                  <div className="sl-admin-control-content">
                    <h3>Admin Control Panel</h3>
                    <div className="sl-admin-control-grid">
                      <button type="button" onClick={() => { setGroupInnerTab("members"); setShowGroupAdminPanel(false); }}>Manage Members</button>
                      <button type="button" onClick={() => { setGroupInnerTab("requests"); setShowGroupAdminPanel(false); }}>Join Requests</button>
                      <button type="button" onClick={toggleGroupMessages}>Message Permissions: {activeGroup.messages_enabled === false ? "Admin Only" : "Everyone"}</button>
                      <button type="button" disabled>Voice Call — Coming Soon</button>
                      <button type="button" disabled>Video Call — Coming Soon</button>
                    </div>
                    {(isCreator || authUser?.id === activeGroup?.created_by) && (
                      <button type="button" className="sl-admin-delete-btn" onClick={() => deleteGroup(activeGroup)}>Delete Group</button>
                    )}
                  </div>
                )}
              </div>
            )}
            </div>
                )}

                {groupInnerTab === "requests" && (
                  <div className="sl-group-panel">
                    <h3>Join Requests</h3>
                    {!groupMemberLoading && groupMembers.filter(m => m.status === "pending").length === 0 &&
                      <p className="meta">Koi pending join request nahi hai.</p>}
                    {groupMembers.filter(m => m.status === "pending").map(member => (
                      <div className="sl-group-person" key={member.id}>
                        <div className="sl-group-person-profile">
                          {member.profile?.avatar_url
                            ? <img src={member.profile.avatar_url} alt="" referrerPolicy="no-referrer" onClick={() => openPublicProfile(member.user_id)} />
                            : <span className="sl-group-avatar" onClick={() => openPublicProfile(member.user_id)}>{String(member.profile?.display_name || "S").charAt(0).toUpperCase()}</span>}
                          <div>
                            <strong onClick={() => openPublicProfile(member.user_id)} style={{cursor:"pointer"}}>
                              {member.profile?.display_name || "SnakeLive Member"}
                            </strong>
                            <div className="meta">📩 Join request pending</div>
                          </div>
                        </div>
                        {(isCreator || ["owner", "admin"].includes(activeGroupMember?.role)) && (
                          <div className="sl-group-person-actions">
                            <button type="button" onClick={() => reviewGroupMember(member, true)}>Approve</button>
                            <button type="button" onClick={() => reviewGroupMember(member, false)}>Reject</button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {groupInnerTab === "settings" && (
                  <div className="sl-group-panel">
                    <section className="sl-personal-theme">
                      <h3>🎨 Personal Group Theme</h3>
                      <p className="meta">Ye theme sirf aapko dikhegi. Doosre members ka design change nahi hoga.</p>

                      <div className="sl-theme-presets">
                        {[
                          
                          ["galaxy", "Galaxy", "#9333ea", "#ec4899"],
                          ["obsidian-emerald", "Obsidian Emerald", "#10b981", "#84cc16"],
                          ["midnight-aurora", "Midnight Aurora", "#2563eb", "#a855f7"],
                          ["rose-gold-elite", "Rose Gold Elite", "#d6a85f", "#e8798f"]
                        ].map(([id, name, primary, accent]) => (
                          <button
                            type="button"
                            key={id}
                            className={"sl-theme-preset " + (groupTheme === id ? "selected" : "")}
                            style={{background: `linear-gradient(135deg, ${primary}, ${accent})`}}
                            onClick={() => {
                              setGroupTheme(id);
                              setGroupThemePrimary(primary);
                              setGroupThemeAccent(accent);
                              setGroupThemeSaved(false);
                            }}
                          >
                            {name}
                            {groupTheme === id && <span>✓</span>}
                          </button>
                        ))}
                      </div>

                      <div className="sl-custom-theme">
                        <h4>🌈 Custom Theme</h4>
                        <div className="sl-theme-color-row">
                          <label>Primary Color
                            <input type="color" value={groupThemePrimary} onChange={e => {
                              setGroupTheme("custom");
                              setGroupThemePrimary(e.target.value);
                              setGroupThemeSaved(false);
                            }} />
                          </label>
                          <label>Accent Color
                            <input type="color" value={groupThemeAccent} onChange={e => {
                              setGroupTheme("custom");
                              setGroupThemeAccent(e.target.value);
                              setGroupThemeSaved(false);
                            }} />
                          </label>
                        </div>
                      </div>

                      <div className="sl-wallpaper-section">
                        <h4>🖼️ Group Chat Wallpaper</h4>
                        <p className="sl-wallpaper-hint">Choose a background for your own group chat.</p>
                        <div className="sl-wallpaper-options">
                          <button
                            type="button"
                            className={"sl-wallpaper-option sl-wallpaper-purple " + (groupChatWallpaper === "purple-particle" ? "selected" : "")}
                            onClick={() => {
                              setGroupChatWallpaper("purple-particle");
                              setGroupThemeSaved(false);
                            }}
                          >
                            <span className="sl-wallpaper-swatch sl-wallpaper-swatch-purple" />
                            <span>Purple Particle Wave</span>
                            {groupChatWallpaper === "purple-particle" && <b>✓</b>}
                          </button>
                          <button
                            type="button"
                            className={"sl-wallpaper-option sl-wallpaper-doodle " + (groupChatWallpaper === "black-doodle" ? "selected" : "")}
                            onClick={() => {
                              setGroupChatWallpaper("black-doodle");
                              setGroupThemeSaved(false);
                            }}
                          >
                            <span className="sl-wallpaper-swatch sl-wallpaper-swatch-doodle">♫</span>
                            <span>Black Music & Chat Doodle</span>
                            {groupChatWallpaper === "black-doodle" && <b>✓</b>}
                          </button>
                        </div>
                      </div>

                      <div className="sl-theme-preview" style={{
                        background: `linear-gradient(135deg, ${groupThemePrimary}33, ${groupThemeAccent}55, #080f1c)`,
                        borderColor: groupThemePrimary
                      }}>
                        <strong>Live Preview · SnakeLive</strong>
                        <div className="sl-theme-preview-message" style={{background: groupThemePrimary}}>
                          Your group theme looks great!
                        </div>
                        <div className="sl-theme-preview-message mine" style={{background: groupThemeAccent}}>
                          This is your message.
                        </div>
                      </div>

                      <button
                        type="button"
                        className="sl-save-personal-theme"
                        onClick={() => {
                          if (!authUser?.id) return;
                          try {
                            localStorage.setItem(
                              "snakelive_group_theme_" + authUser.id,
                              JSON.stringify({
                                name: groupTheme,
                                primary: groupThemePrimary,
                                accent: groupThemeAccent,
                                wallpaper: groupChatWallpaper
                              })
                            );
                            setGroupThemeSaved(true);
                          } catch (error) {
                            console.error("Could not save personal theme", error);
                            setGroupThemeSaved(false);
                          }
                        }}
                      >
                        {groupThemeSaved ? "✓ Theme Saved" : "Save Theme"}
                      </button>
                    </section>

                    <h3>Group Settings</h3>
                    <p><strong>Your role:</strong> {isCreator ? "Creator" : (activeGroupMember?.role || "Member")}</p>

                    {(isCreator || authUser?.id === activeGroup?.created_by) ? (
                      <div className="sl-group-edit-details">
                        <label>Group Name</label>
                        <input
                          type="text"
                          value={editGroupName}
                          maxLength={60}
                          onChange={e => setEditGroupName(e.target.value)}
                          placeholder="Enter group name"
                        />
                        <label>Group Description</label>
                        <textarea
                          value={editGroupDescription}
                          onChange={e => setEditGroupDescription(e.target.value)}
                          placeholder="Describe your group"
                          rows={3}
                        />
                        <label>Group Privacy</label>
                        <select
                          value={editGroupVisibility}
                          onChange={e => setEditGroupVisibility(e.target.value)}
                        >
                          <option value="public">Public — Anyone can join</option>
                          <option value="private">Private — Join request required</option>
                        </select>
                        <button
                          type="button"
                          disabled={groupDetailsSaving}
                          onClick={saveGroupDetails}
                        >
                          {groupDetailsSaving ? "Saving..." : "Save Group Details"}
                        </button>
                      </div>
                    ) : (
                      <>
                        <p><strong>Group:</strong> {activeGroup.name}</p>
                        <p><strong>Description:</strong> {activeGroup.description || "No description"}</p>
                        <p><strong>Privacy:</strong> {activeGroup.visibility}</p>
                        <p className="meta">Group details sirf Owner aur Creator edit kar sakte hain.</p>
                      </>
                    )}

                    <div className="sl-group-setting-row">
                      <div>
                        <strong>Who can send messages?</strong>
                        <div className="meta">
                          {activeGroup.messages_enabled === false
                            ? "Only Owner and Admins"
                            : "All approved members"}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!(isCreator || ["owner", "admin"].includes(activeGroupMember?.role))}
                        onClick={toggleGroupMessages}
                      >
                        {activeGroup.messages_enabled === false ? "Enable Everyone" : "Admin Only"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="sl-groups-list">
              {activeGroup && (
                <div className="sl-sidebar-heading">
                  <div>
                    <strong>SnakeLive Groups</strong>
                    <div className="meta">Your communities</div>
                  </div>
                  <button type="button" onClick={() => {
                    setActiveGroup(null);
                    setGroupInnerTab("chat");
                    setGroupMembers([]);
                    setShowCreateGroup(true);
                  }}>+ Create Group</button>
                </div>
              )}
              <div className="sl-group-discovery">
                <input
                  type="search"
                  value={groupSearch}
                  onChange={e => setGroupSearch(e.target.value)}
                  placeholder="Search groups..."
                  aria-label="Search groups"
                />
                <div className="sl-group-filter-row">
                  {[
                    ["all", "All Groups"],
                    ["public", "🌐 Public"],
                    ["private", "🔒 Private"]
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={groupFilter === value ? "active" : ""}
                      aria-pressed={groupFilter === value}
                      onClick={() => setGroupFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {groups.filter(g =>
                g.status === "approved" &&
                (authUser || g.visibility === "public") &&
                (groupFilter === "all" || g.visibility === groupFilter) &&
                String(g.name || "").toLowerCase().includes(groupSearch.trim().toLowerCase())
              ).sort((a,b) => { const creatorId = "834579b6-1d26-4a23-8096-0c485fe90385"; const priority = Number(b.created_by === creatorId) - Number(a.created_by === creatorId); return priority || new Date(b.created_at) - new Date(a.created_at); }).map(group => (
                <article className={"card sl-group-card " + (String(activeGroup?.id) === String(group.id) ? "is-selected" : "")} key={group.id}
            onClick={(event) => {
              if (event.target.closest("button, a, input, select, textarea")) return;
              if (authUser && (joinedGroupIds.includes(String(group.id)) || isCreator || authUser.id === group.created_by)) {
                openGroupChat(group);
              }
            }}>
                  <div className="sl-group-card-top sl-group-card-premium-top">
                    <div className="sl-group-avatar" aria-hidden="true">
                      {String(group.name || "G").trim().charAt(0).toUpperCase()}
                    </div>
                    <div className="sl-group-card-heading">
                      <strong>{group.name}</strong>
                      <div className="sl-group-card-meta">
                        <span className={"sl-group-privacy " + (group.visibility === "private" ? "private" : "public")}>
                          {group.visibility === "private" ? "🔒 Private" : "🌐 Public"}
                        </span>
                        {groupMemberCounts[String(group.id)] !== undefined && (
                          <span className="sl-group-member-count">
                            <span aria-hidden="true">👥</span> {groupMemberCounts[String(group.id)]} members
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <p className="sl-group-card-description">{group.description || "Welcome to this SnakeLive community."}</p>
                  {joinedPopup && joinedGroupIds.includes(String(group.id)) && (
                    <div className="sl-group-joined-popup">{joinedPopup}</div>
                  )}
                  {(joinedGroupIds.includes(String(group.id)) || isCreator || authUser?.id === group.created_by) && (
                    <button type="button" onClick={() => openGroupChat(group)}>Open Group Chat</button>
                  )}
                  {!joinedGroupIds.includes(String(group.id)) && authUser?.id !== group.created_by && !isCreator && (
                    <button type="button" onClick={() => joinGroup(group)}>Join Group</button>
                  )}
                  {!authUser && <button type="button" onClick={() => joinGroup(group)}>Login to Join</button>}
                </article>
              ))}
              {groups.filter(g =>
                g.status === "approved" &&
                (authUser || g.visibility === "public") &&
                (groupFilter === "all" || g.visibility === groupFilter) &&
                String(g.name || "").toLowerCase().includes(groupSearch.trim().toLowerCase())
              ).length === 0 && (
                <div className="card meta">Abhi koi approved group nahi hai. Pehla group create karein!</div>
              )}
            </div>
          </section>
        )}

        {tab === "account" && (
            <div className="account-page" style={{ marginTop: "12px" }}>
          <section className={"card account-dashboard " + (isCreator ? "creator-dashboard" : "member-dashboard")}>
              <h3 style={{ margin: "0 0 8px 0" }}>{isCreator ? "✨ Creator Studio" : "👤 My Account"}</h3>
              {isCreator && (
                <div className="creator-dashboard-banner">
                  <div className="creator-dashboard-icon">♪</div>
                  <div><strong>Welcome to Creator Studio</strong><div>Manage your profile, posts and live music</div></div>
                  <span className="creator-dashboard-badge">CREATOR</span>
                </div>
              )}
              <div className="website-settings">
                <h3>🎨 Theme</h3>
                <p>Choose your preferred appearance</p>
                <div className="theme-options">
                  <button type="button" onClick={() => { setPreviewTheme(""); setSiteTheme("dark"); }} aria-pressed={siteTheme === "dark"} className={"theme-choice " + (siteTheme === "dark" ? "selected" : "")}>🌙 Dark Mode</button>
                  <button type="button" onClick={() => { setPreviewTheme(""); setSiteTheme("light"); }} aria-pressed={siteTheme === "light"} className={"theme-choice " + (siteTheme === "light" ? "selected" : "")}>☀️ Normal Mode</button>
                  <button type="button" onClick={() => {
                    setPendingTheme(["dark", "light"].includes(siteTheme) ? "aurora" : siteTheme);
                    setPreviewTheme("");
                    setCustomThemesOpen(true);
                  }} aria-expanded={customThemesOpen} className={"theme-choice custom-theme-trigger " + (!["dark", "light"].includes(siteTheme) ? "selected" : "")}>✨ Custom Theme</button>
                </div>
              </div>

              {customThemesOpen && (
                <div className="custom-theme-overlay" onClick={() => { setCustomThemesOpen(false); setPreviewTheme(""); }}>
                  <div className="custom-theme-modal" role="dialog" aria-modal="true" aria-label="Choose custom theme" onClick={e => e.stopPropagation()}>
                    <div className="custom-theme-heading">
                      <div>
                        <h2>⭐ Custom Themes</h2>
                        <p>Choose your favourite SnakeLive appearance</p>
                      </div>
                      <button type="button" className="custom-theme-close" onClick={() => { setCustomThemesOpen(false); setPreviewTheme(""); }}>✕</button>
                    </div>

                    <div className="custom-theme-grid">
                      {[
                        {id:"ocean",name:"Ocean Dream",icon:"🌊",image:"https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=600"},
                        {id:"cyber",name:"Cyber Black",icon:"⚫",image:"/cyberpunk-city.gif"},
                        {id:"aurora",name:"Aurora",icon:"🌌",image:"https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=600"},
                        {id:"purple",name:"Purple Neon",icon:"💜",image:"https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600"},
                        {id:"blue",name:"Blue Glow",icon:"💙",image:"https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=600"},
                        {id:"green",name:"Green Matrix",icon:"💚",image:"https://images.unsplash.com/photo-1518770660439-4636190af475?w=600"},
                        {id:"sunset",name:"Sunset Glow",icon:"🌅",image:"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=600"},
                        {id:"galaxy",name:"SnakeLive Galaxy",icon:"🌌",image:"https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=600"},
                        {id:"midnight",name:"Midnight Discord",icon:"🌙",image:"https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=600"},
                        {id:"neonspace",name:"Neon Space",icon:"💜",image:"https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?w=600"},
                        {id:"rose",name:"Rose Pink",icon:"💗",image:"https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=600"}
                      ].map(theme => (
                        <button type="button" key={theme.id}
                          className={"custom-theme-card theme-preview-" + theme.id + (pendingTheme === theme.id ? " selected" : "")}
                          onClick={() => { setPendingTheme(theme.id); setPreviewTheme(""); }}
                          aria-pressed={pendingTheme === theme.id}>
                          <span className="theme-preview-art" style={{backgroundImage: `linear-gradient(180deg, rgba(2,6,23,.08), rgba(2,6,23,.38)), url("${theme.image}")`}}><span>{theme.icon}</span></span>
                          {["ocean","cyber","aurora"].includes(theme.id) && <span className="theme-best-badge">★ BEST</span>}
                          <span className="custom-theme-name">{theme.icon} {theme.name}</span>
                          {pendingTheme === theme.id && <span className="custom-theme-check">✓</span>}
                        </button>
                      ))}
                    </div>

                    <div className="custom-theme-actions">
                      <button type="button" className="custom-theme-preview-btn" onClick={() => setPreviewTheme(pendingTheme)}>◉ Preview Theme</button>
                      <button type="button" className="custom-theme-apply-btn" onClick={() => {
                        setSiteTheme(pendingTheme);
                        setPreviewTheme("");
                        setCustomThemesOpen(false);
                      }}>✓ Apply Theme</button>
                    </div>
                  </div>
                </div>
              )}
              </section>
              <section className="card account-user-dashboard">
              {authUser ? (
                <div>
                  <div style={{ marginTop: 18, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <div>
                      <strong style={{ display: "block" }}>Hello, {renderVal(displayName)}!</strong>
                      <div className="meta">{renderVal(authUser.email || authUser.user_metadata?.email || "Google User")}</div>
                    </div>

                  </div>


                  <div className="account-profile-card" style={{ marginTop: 22, padding: 14, borderRadius: 12, background: "rgba(148,163,184,0.08)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ position: "relative", width: 72, height: 72, flexShrink: 0 }}>
                      {(authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || authUser.user_metadata?.photo_url) ? (
                        <img src={authUser.user_metadata.avatar_url || authUser.user_metadata.picture || authUser.user_metadata.photo_url} alt="Profile" referrerPolicy="no-referrer" style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover", border: "2px solid #10b981" }} />
                      ) : (
                        <div style={{ width: 72, height: 72, borderRadius: "50%", display: "grid", placeItems: "center", background: isCreator ? "#78350f" : "#334155", color: "#fff", fontSize: 23, fontWeight: 700, border: isCreator ? "2px solid #fbbf24" : "2px solid #10b981" }}>{(displayName || "S").charAt(0).toUpperCase()}</div>
                      )}
                      <details style={{ position: "absolute", right: -2, bottom: -2, zIndex: 20 }}>
                        <summary title="Profile photo options" aria-label="Profile photo options" style={{ width: 29, height: 29, borderRadius: "50%", background: "#10b981", border: "2px solid #0f172a", display: "grid", placeItems: "center", cursor: "pointer", fontSize: 14, listStyle: "none" }}>📷</summary>
                        <div style={{ position: "absolute", right: 0, bottom: 35, width: 155, padding: 7, borderRadius: 10, background: "#0f172a", border: "1px solid rgba(148,163,184,0.35)", boxShadow: "0 8px 24px rgba(0,0,0,0.4)", display: "flex", flexDirection: "column", gap: 5 }}>
                          <label style={{ padding: "9px 10px", borderRadius: 7, cursor: profilePhotoUploading ? "wait" : "pointer", background: "rgba(16,185,129,0.13)", color: "#6ee7b7", fontSize: 13, fontWeight: 600, opacity: profilePhotoUploading ? 0.6 : 1 }}>
                            {profilePhotoUploading ? "Uploading..." : "📤 Upload Photo"}
                            <input type="file" accept="image/*" onChange={handleProfilePhoto} disabled={profilePhotoUploading} style={{ display: "none" }} />
                          </label>
                          {(authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || authUser.user_metadata?.photo_url) && (
                            <button type="button" onClick={(e) => { handleRemoveProfilePhoto(); e.currentTarget.closest("details")?.removeAttribute("open"); }} style={{ padding: "9px 10px", border: 0, borderRadius: 7, cursor: "pointer", textAlign: "left", background: "rgba(239,68,68,0.12)", color: "#fca5a5", fontSize: 13 }}>🗑️ Remove Photo</button>
                          )}
                        </div>
                      </details>
                    </div>
                      <div><strong>{renderVal(displayName)}</strong><div className="meta">{renderVal(authUser.email || "Member")}</div></div>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-around", textAlign: "center", margin: "16px 0" }}>
                      <div><strong>{posts.filter(p => p.user_id === authUser.id).length}</strong><div className="meta">Posts</div></div>
                      <button type="button" onClick={() => setShowFollowersList(v => !v)} aria-expanded={showFollowersList} style={{ border: 0, background: "transparent", color: "inherit", cursor: "pointer", textAlign: "center", padding: 4 }}>
                      <strong>{followers.length}</strong><div className="meta">Followers</div>
                    </button>
                      <button type="button" onClick={() => setShowFollowingList(v => !v)} aria-expanded={showFollowingList} style={{ border: 0, background: "transparent", color: "inherit", cursor: "pointer", textAlign: "center", padding: 4 }}>
                      <strong>{following.length}</strong><div className="meta">Following</div>
                    </button>
                    </div>
                    {showFollowersList && (
                      <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: "rgba(148,163,184,0.08)" }}>
                        <strong style={{ display: "block", marginBottom: 10 }}>Your Followers</strong>
                        {followers.length === 0 ? (
                          <p className="meta">Abhi aapko kisi ne follow nahi kiya.</p>
                        ) : followers.map(item => {
                          const followerId = item.follower_id;
                          const followerPost = posts.find(post => post.user_id === followerId);
                          const followerName = followerPost?.user || "SnakeLive Member";
                          const alreadyFollowing = following.some(person => person.following_id === followerId);
                          return (
                            <div key={followerId} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderTop: "1px solid rgba(148,163,184,0.15)" }}>
                              {followerPost?.avatar_url
                                ? <img src={followerPost.avatar_url} alt="" style={{ width: 36, height: 36, borderRadius: "50%", objectFit: "cover" }} />
                                : <div style={{ width: 36, height: 36, borderRadius: "50%", display: "grid", placeItems: "center", background: "#334155", color: "white" }}>{followerName.charAt(0).toUpperCase()}</div>}
                              <span style={{ flex: 1, minWidth: 0 }}>{renderVal(followerName)}</span>
                              <button type="button" className="sl-post-follow" onClick={() => toggleFollow({ user_id: followerId })}>
                                {alreadyFollowing ? "Following" : "Follow Back"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {showFollowingList && (
                      <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: "rgba(148,163,184,0.08)" }}>
                        <strong style={{ display: "block", marginBottom: 10 }}>People you follow</strong>
                        {following.length === 0 ? (
                          <p className="meta">Aap abhi kisi ko follow nahi kar rahe.</p>
                        ) : following.map(item => {
                          const followedPost = posts.find(post => post.user_id === item.following_id);
                          const followedName = followedPost?.user || "SnakeLive Member";
                          return (
                            <div key={item.following_id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderTop: "1px solid rgba(148,163,184,0.15)" }}>
                              {followedPost?.avatar_url
                                ? <img src={followedPost.avatar_url} alt="" style={{ width: 36, height: 36, borderRadius: "50%", objectFit: "cover" }} />
                                : <div style={{ width: 36, height: 36, borderRadius: "50%", display: "grid", placeItems: "center", background: "#334155", color: "white" }}>{followedName.charAt(0).toUpperCase()}</div>}
                              <span style={{ flex: 1, minWidth: 0 }}>{renderVal(followedName)}</span>
                              <button type="button" className="sl-post-follow" onClick={() => toggleFollow({ user_id: item.following_id })}>Following</button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <button className="btn" type="button" onClick={() => { setEditProfileName(displayName || ""); setEditingProfile(v => !v); }}>{editingProfile ? "Cancel" : "✏️ Edit Profile"}</button>
                    {editingProfile && <div style={{ display: "flex", gap: 8, marginTop: 10 }}><input value={editProfileName} onChange={e => setEditProfileName(e.target.value)} placeholder="Display name" style={{ minWidth: 0, flex: 1, padding: 10, borderRadius: 8 }} /><button className="btn" type="button" onClick={handleSaveProfile}>Save</button></div>}
                    <button className="btn" type="button" onClick={() => setShowMyPosts(v => !v)} style={{ marginTop: 10, width: "100%" }}>{showMyPosts ? "Hide Your Posts" : "📝 Your Posts"}</button>
                    {showMyPosts && <div style={{ marginTop: 10 }}>{posts.filter(p => p.user_id === authUser.id).length === 0 ? <p className="meta">Abhi aapki koi post nahi hai.</p> : posts.filter(p => p.user_id === authUser.id).map(post => <div key={post.id} className="card" style={{ marginTop: 8 }}>{post.media_url && (post.media_type === "video" ? <video src={post.media_url} controls style={{ width: "100%", borderRadius: 8 }} /> : <img src={post.media_url} alt="Your post" style={{ width: "100%", borderRadius: 8 }} />)}<div>{renderVal(post.cap || post.content || "")}</div></div>)}</div>}
                  </div>

                  {isCreator && (
                  <div
                    className="creator-song-card"
                    style={{
                      marginTop: "22px",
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
                  )}
                </div>
              ) : (
                <div>
                  <p className="meta" style={{ marginTop: 0 }}>
                    Google se sign in karke account aur music controls use karein.
                  </p>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
                    <label style={{ fontSize: 13, color: "#cbd5e1", fontWeight: 500 }}>Google account username</label>
                    <input
                      type="text"
                      placeholder="Google ke liye apna username likhein"
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      style={{ width: "100%", padding: "11px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.16)", background: "#0d1017", color: "#fff", fontSize: 14, boxSizing: "border-box" }}
                    />
                  </div>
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
              <section className="card account-settings-dashboard">
              <div style={{ marginTop: 14, border: "1px solid rgba(148,163,184,0.25)", borderRadius: 12, overflow: "hidden" }}>
                <button type="button" onClick={() => setShowWebsiteSettings(v => !v)} aria-expanded={showWebsiteSettings} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 14, textAlign: "left", background: "transparent", color: "inherit", border: "none", cursor: "pointer" }}>
                  <span><strong style={{ display: "block", fontSize: 16 }}>⚙️ Settings</strong><span className="meta" style={{ display: "block", marginTop: 4 }}>More website options and preferences</span></span>
                  <span style={{ fontSize: 22 }}>{showWebsiteSettings ? "⌄" : "›"}</span>
                </button>
                {showWebsiteSettings && <div style={{ padding: "0 14px 14px", color: "#94a3b8", fontSize: 13 }}>More settings coming soon.</div>}
              </div>
              </section>
</div>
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




{isCreator && creatorTrack?.ytEmbedUrl && (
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
                    <label style={{ fontSize: "13px", color: "#cbd5e1", fontWeight: 500 }}>Username / Display name</label>
                    <input
                      type="text"
                      placeholder="Apna pasand ka naam likhein"
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      required
                      style={{ width: "100%", padding: "11px 12px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.16)", background: "#0d1017", color: "#fff", fontSize: "14px", boxSizing: "border-box" }}
                    />
                  </div>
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

  <MusicModal onLiveSync={syncLiveMusic} creatorTrack={!isCreator && liveSong?.url ? { id: "live-song", title: liveSong.title || "Live Song", artist: "Snakelive Live", src: liveSong.url, song_url: liveSong.url } : creatorTrack} liveMusicSrc={(liveSong?.url || liveMusicState?.src || liveMusicState?.song_url || liveMusicState?.url || "").trim()} isOpen={isMusicOpen} onOpen={handleOpenMusic} onClose={handleCloseMusic} isPlaying={isPlaying} setIsPlaying={setIsPlaying} isCreator={isCreator} />

      {!isCreator && liveMusicState?.is_playing && liveMusicState?.src && !listenerDismissed && (
        <div
          style={{
            position: "fixed",
            bottom: "16px",
            left: "16px",
            right: "16px",
            zIndex: 9999,
            background: "#141824",
            color: "#ffffff",
            border: "1px solid rgba(255,255,255,0.16)",
            borderRadius: "14px",
            padding: "10px 14px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            boxShadow: "0 10px 28px rgba(0,0,0,0.45)",
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: "11px", opacity: 0.75 }}>LIVE MUSIC</div>
            {listenerError && <div style={{ fontSize: "11px", color: "#fca5a5" }}>{listenerError}</div>}
            <div style={{ fontSize: "14px", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {liveMusicState.title || "Live Song"} {liveMusicState.artist ? `• ${liveMusicState.artist}` : ""}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const ytId = extractYouTubeId(liveMusicState?.src || "");
              if (ytId) {
                setListenerError("");
                setListenerPlaying(value => !value);
              } else {
                handleToggleListenerAudio();
              }
            }}
            style={{
              background: "#22c55e",
              color: "#07110a",
              border: "none",
              borderRadius: "999px",
              padding: "8px 14px",
              fontWeight: 700,
              cursor: "pointer",
              flexShrink: 0,

              display: hideListenButton ? "none" : "inline-flex",}}
          >
            {listenerPlaying ? "⏸ Pause" : "▶ Listen Live"}
          </button>
          <button
            type="button"
            onClick={() => {
              setListenerPlaying(false);
              setListenerDismissed(true);
              if (listenerVideoRef.current) {
                try { listenerVideoRef.current.pause(); } catch (_) {}
              }
            }}
            aria-label="Close live music bar"
            style={{
              background: "transparent",
              color: "#ffffff",
              border: "none",
              fontSize: "16px",
              cursor: "pointer",
              padding: "4px 6px",
            }}
          >
            ✕
          </button>
          <video
            ref={listenerVideoRef}
            src={extractYouTubeId(liveMusicState?.src || "") ? undefined : (liveMusicState?.src || "")}
            playsInline
            preload="auto"
            style={{ width: "1px", height: "1px", opacity: 0, position: "fixed", pointerEvents: "none" }}
          />
          {listenerPlaying && extractYouTubeId(liveMusicState?.src || "") && (
            <iframe
              title="Background live music"
              src={"https://www.youtube.com/embed/" + extractYouTubeId(liveMusicState?.src || "") + "?autoplay=1&playsinline=1"}
              allow="autoplay; encrypted-media"
              style={{ width: 200, height: 200, opacity: 0, position: "fixed", left: -220, bottom: 0, pointerEvents: "none" }}
            />
          )}
        </div>
      )}

    </div>);
}
