"use client";

import {
  ArrowRight,
  Check,
  ChevronRight,
  CircleHelp,
  Code2,
  Download,
  Flame,
  GraduationCap,
  Heart,
  Globe2,
  Home,
  LockKeyhole,
  LogOut,
  Mail,
  Pencil,
  Star,
  Timer,
  Trophy,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { HEART_INTERVAL_MS } from "@/lib/account";
import { lessonFor, lessons } from "@/lib/lessons";

type Tab = "learn" | "league" | "profile";
type Outcome = "success" | "wrong" | null;
type AuthMode = "register" | "login";
type RecoverySource = "VIDEO" | "INSTAGRAM" | "PREMIUM";
type Account = { id: string; username: string; email: string };
type Progress = {
  xp: number;
  streak: number;
  hearts: number;
  heartCap: number;
  completedLessons: number[];
  lastStudyDay: string | null;
  lastHeartAt: number | null;
  serverNow: number;
};
type LeaderboardEntry = { userId: string; username: string; xp: number; lessonsCompleted: number };
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

type SessionStatus = "checking" | "signed-out" | "signed-in" | "unavailable";

const emptyProgress: Progress = {
  xp: 0,
  streak: 0,
  hearts: 5,
  heartCap: 5,
  completedLessons: [],
  lastStudyDay: null,
  lastHeartAt: null,
  serverNow: 0,
};

export default function HomePage() {
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>("checking");
  const [sessionError, setSessionError] = useState("");
  const [account, setAccount] = useState<Account | null>(null);
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [tab, setTab] = useState<Tab>("learn");
  const [authMode, setAuthMode] = useState<AuthMode>("register");
  const [showAuthScreen, setShowAuthScreen] = useState(false);
  const [activeLessonId, setActiveLessonId] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [selectedBlocks, setSelectedBlocks] = useState<string[]>([]);
  const [earnedXP, setEarnedXP] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [exerciseError, setExerciseError] = useState("");
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const [recoveryMessage, setRecoveryMessage] = useState("");
  const [recoveringSource, setRecoveringSource] = useState<RecoverySource | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const [serverOffset, setServerOffset] = useState(0);
  const lastDueRefreshRef = useRef(0);
  const [installAvailable, setInstallAvailable] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardState, setLeaderboardState] = useState<"loading" | "ready" | "error">("loading");
  const [isSigningOut, setIsSigningOut] = useState(false);
  const deferredInstall = useRef<InstallPrompt | null>(null);

  function applyProgress(nextProgress: Progress) {
    setProgress(nextProgress);
    if (nextProgress.serverNow > 0) setServerOffset(nextProgress.serverNow - Date.now());
  }

  async function loadSession() {
    setSessionStatus("checking");
    setSessionError("");
    try {
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      if (response.status === 401) {
        setAccount(null);
        setShowRecoveryModal(false);
        setShowAuthScreen(false);
        setSessionStatus("signed-out");
        return;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Sesi belum dapat dimuat.");
      setAccount(result.user as Account);
      applyProgress(result.progress as Progress);
      setShowRecoveryModal((result.progress as Progress).hearts <= 0);
      setSessionStatus("signed-in");
    } catch (error) {
      setSessionError(error instanceof Error ? error.message : "Database belum dapat dihubungi.");
      setSessionStatus("unavailable");
    }
  }

  useEffect(() => {
    void loadSession();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const handleInstall = (event: Event) => {
      event.preventDefault();
      deferredInstall.current = event as InstallPrompt;
      setInstallAvailable(true);
    };
    window.addEventListener("beforeinstallprompt", handleInstall);
    return () => window.removeEventListener("beforeinstallprompt", handleInstall);
  }, []);

  useEffect(() => {
    if (sessionStatus !== "signed-in" || (tab !== "league" && tab !== "profile")) return;
    let cancelled = false;
    setLeaderboardState("loading");
    fetch("/api/leaderboard", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Papan peringkat belum dapat dimuat.");
        if (!cancelled) {
          setLeaderboard(result.entries as LeaderboardEntry[]);
          setLeaderboardState("ready");
        }
      })
      .catch(() => { if (!cancelled) setLeaderboardState("error"); });
    return () => { cancelled = true; };
  }, [sessionStatus, tab]);

  useEffect(() => {
    if (sessionStatus !== "signed-in") return;
    const refreshProgress = () => {
      fetch("/api/progress", { cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) return;
          const nextProgress = await response.json() as Progress;
          applyProgress(nextProgress);
          if (nextProgress.hearts <= 0) setShowRecoveryModal(true);
        })
        .catch(() => undefined);
    };
    const timer = window.setInterval(refreshProgress, 60_000);
    window.addEventListener("focus", refreshProgress);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshProgress);
    };
  }, [sessionStatus]);

  useEffect(() => {
    if (sessionStatus !== "signed-in" || progress.hearts >= progress.heartCap || progress.lastHeartAt === null) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [sessionStatus, progress.hearts, progress.heartCap, progress.lastHeartAt]);

  useEffect(() => {
    if (sessionStatus !== "signed-in" || progress.hearts >= progress.heartCap || progress.lastHeartAt === null) return;
    const serverClock = clock + serverOffset;
    if (serverClock < progress.lastHeartAt + HEART_INTERVAL_MS || clock - lastDueRefreshRef.current < 15_000) return;
    lastDueRefreshRef.current = clock;
    fetch("/api/progress", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const nextProgress = await response.json() as Progress;
        applyProgress(nextProgress);
        if (nextProgress.hearts <= 0) setShowRecoveryModal(true);
      })
      .catch(() => undefined);
  }, [clock, serverOffset, sessionStatus, progress.hearts, progress.heartCap, progress.lastHeartAt]);

  const activeLesson = activeLessonId ? lessonFor(activeLessonId) : undefined;
  const firstIncomplete = lessons.find((lesson) => !progress.completedLessons.includes(lesson.id));
  const unlockedThrough = firstIncomplete?.id ?? lessons.length;

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSessionError("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const username = String(form.get("username") ?? "").trim();
    try {
      const response = await fetch(`/api/auth/${authMode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, ...(authMode === "register" ? { username } : {}) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Akun belum dapat diproses.");
      await loadSession();
    } catch (error) {
      setSessionError(error instanceof Error ? error.message : "Periksa koneksi lalu coba lagi.");
    }
  }

  async function signOut() {
    setSessionError("");
    setIsSigningOut(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      setAccount(null);
      setProgress(emptyProgress);
      setServerOffset(0);
      setShowRecoveryModal(false);
      setShowAuthScreen(false);
      setActiveLessonId(null);
      setSessionStatus("signed-out");
      setAuthMode("login");
    } catch {
      setSessionError("Belum dapat keluar. Periksa koneksi lalu coba lagi.");
    } finally {
      setIsSigningOut(false);
    }
  }

  function openLesson(id: number) {
    if (progress.hearts <= 0) {
      setRecoveryError("");
      setRecoveryMessage("");
      setShowRecoveryModal(true);
      return;
    }
    if (id > unlockedThrough) return;
    setActiveLessonId(id);
    setOutcome(null);
    setSelectedAnswer(null);
    setSelectedBlocks([]);
    setExerciseError("");
    setEarnedXP(0);
  }

  async function submitAnswer() {
    if (!activeLesson || outcome || progress.hearts <= 0 || isChecking) return;
    const answer: string | string[] = activeLesson.kind === "blocks" ? selectedBlocks : selectedAnswer ?? "";
    setIsChecking(true);
    setExerciseError("");
    try {
      const response = await fetch(`/api/lessons/${activeLesson.id}/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 403) {
          const refreshed = await fetch("/api/progress", { cache: "no-store" });
          if (refreshed.ok) {
            const nextProgress = await refreshed.json() as Progress;
            applyProgress(nextProgress);
            if (nextProgress.hearts <= 0) setShowRecoveryModal(true);
          }
        }
        throw new Error(result.error ?? "Jawaban belum dapat diperiksa.");
      }
      applyProgress(result.progress as Progress);
      setEarnedXP(Number(result.earnedXP) || 0);
      setOutcome(result.correct ? "success" : "wrong");
      if (result.progress.hearts <= 0) {
        setRecoveryError("");
        setRecoveryMessage("");
        setShowRecoveryModal(true);
      }
    } catch (error) {
      setExerciseError(error instanceof Error ? error.message : "Koneksi terputus. Jawaban belum tersimpan.");
    } finally {
      setIsChecking(false);
    }
  }

  async function recoverHearts(source: RecoverySource) {
    setRecoveryError("");
    setRecoveryMessage("");
    let pendingWindow: Window | null = null;
    let popupBlocked = false;
    const target = source === "VIDEO"
      ? "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
      : source === "INSTAGRAM"
        ? "https://www.instagram.com/mnh.nhadi37/"
        : null;
    if (target) {
      pendingWindow = window.open("about:blank", "_blank");
      if (pendingWindow) {
        pendingWindow.opener = null;
        const referrerPolicy = pendingWindow.document.createElement("meta");
        referrerPolicy.name = "referrer";
        referrerPolicy.content = "no-referrer";
        pendingWindow.document.head.append(referrerPolicy);
      } else popupBlocked = true;
    }

    setRecoveringSource(source);
    try {
      const response = await fetch("/api/hearts/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source }),
      });
      const result = await response.json();
      if (!response.ok) {
        const refreshed = await fetch("/api/progress", { cache: "no-store" });
        if (refreshed.ok) applyProgress(await refreshed.json() as Progress);
        throw new Error(result.error ?? "Nyawa belum dapat dipulihkan.");
      }
      applyProgress(result.progress as Progress);
      if (pendingWindow && target) {
        try {
          pendingWindow.location.replace(target);
        } catch {
          popupBlocked = true;
          pendingWindow.close();
        }
      }
      const blockedMessage = target && popupBlocked
        ? " Browser memblokir tab baru; izinkan popup untuk membuka tautan."
        : "";
      if (source === "VIDEO") setRecoveryMessage(`1 nyawa dipulihkan. Ini video Rickroll, bukan iklan sungguhan.${blockedMessage}`);
      else if (source === "INSTAGRAM") setRecoveryMessage(`1 nyawa dipulihkan. Misi kunjungan dicatat saat tautan dibuka; follow tidak diverifikasi.${blockedMessage}`);
      else setRecoveryMessage("Demo Premium tersimpan berstatus PENDING. Nyawa diisi penuh; permintaan sedang divalidasi admin. Tidak ada pembayaran sungguhan.");
    } catch (error) {
      pendingWindow?.close();
      setRecoveryError(error instanceof Error ? error.message : "Nyawa belum dapat dipulihkan. Periksa koneksi lalu coba lagi.");
    } finally {
      setRecoveringSource(null);
    }
  }

  function showRecovery() {
    setRecoveryError("");
    setRecoveryMessage("");
    setShowRecoveryModal(true);
  }

  function retryLesson() {
    setOutcome(null);
    setSelectedAnswer(null);
    setSelectedBlocks([]);
    setExerciseError("");
  }

  function continueLearning() {
    const nextId = (activeLesson?.id ?? lessons.length) + 1;
    if (lessonFor(nextId)) openLesson(nextId);
    else {
      setActiveLessonId(null);
      setTab("learn");
    }
  }

  async function installApp() {
    if (!deferredInstall.current) return;
    await deferredInstall.current.prompt();
    await deferredInstall.current.userChoice;
    deferredInstall.current = null;
    setInstallAvailable(false);
  }

  function changeTab(next: Tab) {
    setActiveLessonId(null);
    setOutcome(null);
    setTab(next);
  }

  if (sessionStatus === "checking") return <main className="app-frame"><StateScreen title="Menyiapkan KodeKuy" detail="Memeriksa sesi akun dan progres belajarmu…" busy /></main>;
  if (sessionStatus === "unavailable") return <main className="app-frame"><StateScreen title="Belum bisa terhubung" detail={sessionError} action="Coba lagi" onAction={() => void loadSession()} /></main>;
  if (sessionStatus === "signed-out") {
    if (!showAuthScreen) {
      return <LandingScreen
        onPlay={() => { setAuthMode("login"); setSessionError(""); setShowAuthScreen(true); }}
        onLogin={() => { setAuthMode("login"); setSessionError(""); setShowAuthScreen(true); }}
        onRegister={() => { setAuthMode("register"); setSessionError(""); setShowAuthScreen(true); }}
      />;
    }
    return <main className="app-frame"><AuthScreen mode={authMode} error={sessionError} onSubmit={submitAuth} onBack={() => setShowAuthScreen(false)} onModeChange={(mode) => { setAuthMode(mode); setSessionError(""); }} /></main>;
  }
  if (!account) return <main className="app-frame"><StateScreen title="Sesi akun tidak tersedia" detail="Masuk kembali untuk melanjutkan belajar." action="Masuk" onAction={() => { setShowAuthScreen(true); setAuthMode("login"); setSessionStatus("signed-out"); }} /></main>;

  const countdown = formatHeartCountdown(progress, clock + serverOffset);

  return (
    <>
    <main className="app-frame">
      {activeLessonId && activeLesson ? (
        outcome === "success" ? (
          <SuccessScreen lesson={activeLesson} progress={progress} earnedXP={earnedXP} onContinue={continueLearning} />
        ) : outcome === "wrong" ? (
          <WrongScreen lesson={activeLesson} progress={progress} onRetry={retryLesson} onExit={() => changeTab("learn")} />
        ) : (
          <ExerciseScreen
            lesson={activeLesson}
            progress={progress}
            selectedAnswer={selectedAnswer}
            selectedBlocks={selectedBlocks}
            onSelectAnswer={setSelectedAnswer}
            onSelectBlocks={setSelectedBlocks}
            onSubmit={() => void submitAnswer()}
            isChecking={isChecking}
            error={exerciseError}
            onExit={() => changeTab("learn")}
          />
        )
      ) : (
        <>
          <AppHeader progress={progress} />
          <section className="app-content" key={tab}>
            {tab === "learn" && <LearnScreen progress={progress} unlockedThrough={unlockedThrough} onOpenLesson={openLesson} />}
            {tab === "league" && <LeagueScreen entries={leaderboard} state={leaderboardState} currentUserId={account.id} />}
            {tab === "profile" && <ProfileScreen account={account} progress={progress} entries={leaderboard} error={sessionError} countdown={countdown} onRecover={showRecovery} onUsernameChange={(username) => { setAccount((current) => current ? { ...current, username } : current); setLeaderboard((current) => current.map((entry) => entry.userId === account.id ? { ...entry, username } : entry)); }} onInstall={() => void installApp()} installAvailable={installAvailable} onSignOut={() => void signOut()} isSigningOut={isSigningOut} />}
          </section>
          <BottomNav active={tab} onChange={changeTab} />
        </>
      )}
    </main>
    {showRecoveryModal && <RecoveryModal
      progress={progress}
      countdown={countdown}
      error={recoveryError}
      message={recoveryMessage}
      recoveringSource={recoveringSource}
      onClose={() => setShowRecoveryModal(false)}
      onRecover={(source) => void recoverHearts(source)}
    />}
    </>
  );
}

function formatHeartCountdown(progress: Progress, now: number) {
  if (progress.hearts >= progress.heartCap) return "Nyawa penuh";
  if (progress.lastHeartAt === null) return "Menghitung waktu pemulihan…";
  const secondsLeft = Math.max(0, Math.ceil((progress.lastHeartAt + HEART_INTERVAL_MS - now) / 1_000));
  const minutes = Math.floor(secondsLeft / 60).toString().padStart(2, "0");
  const seconds = (secondsLeft % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function LandingScreen({ onPlay, onLogin, onRegister }: { onPlay: () => void; onLogin: () => void; onRegister: () => void }) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return <main className="landing-shell" id="beranda">
    <div className="landing-grid-texture" aria-hidden="true" />
    <div className="landing-wrap">
      <header className="landing-nav">
        <a className="landing-brand" href="#beranda" aria-label="KodeKuy, kembali ke atas"><img src="/logo-kodekuy.svg" alt="KodeKuy" width="145" height="38" /></a>
        <nav className="landing-links" aria-label="Navigasi landing page">
          <a href="#fitur">Fitur</a><a href="#cara-main">Cara main</a><a href="#tentang">Tentang</a>
        </nav>
        <div className="landing-nav-actions"><button className="landing-login" type="button" onClick={onLogin}>Masuk</button><button className="landing-nav-play" type="button" onClick={onPlay}>Mainkan <ArrowRight size={15} /></button></div>
      </header>

      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-hero-copy">
          <span className="landing-kicker"><span className="pixel-heart" aria-hidden="true">♥</span> GAME BELAJAR CODING BUAT PEMULA</span>
          <h1 id="landing-title">Belajar coding.<br /><span>Naik level bareng Bito.</span></h1>
          <p>KodeKuy bikin belajar HTML jadi ringan, interaktif, dan seru. Satu level kecil setiap hari, langsung dari browser HP kamu.</p>
          <div className="landing-hero-actions"><button className="landing-main-cta" type="button" onClick={onPlay}>Mainkan sekarang <ArrowRight size={17} /></button><button className="landing-text-cta" type="button" onClick={onRegister}>Belum punya akun? Daftar</button></div>
          <div className="landing-social-proof"><span className="landing-proof-hearts" aria-label="Lima nyawa"><Heart size={15} fill="currentColor" /><Heart size={15} fill="currentColor" /><Heart size={15} fill="currentColor" /><Heart size={15} fill="currentColor" /><Heart size={15} fill="currentColor" /></span><span>Mulai dari nol, lanjut selangkah demi selangkah</span></div>
        </div>

        <div className="landing-playfield" aria-label="Bito menyambutmu di dunia KodeKuy">
          <span className="pixel-cloud cloud-left" aria-hidden="true" /><span className="pixel-cloud cloud-right" aria-hidden="true" />
          <span className="pixel-sparkle sparkle-one" aria-hidden="true">✦</span><span className="pixel-sparkle sparkle-two" aria-hidden="true">✧</span><span className="pixel-sparkle sparkle-three" aria-hidden="true">✦</span>
          <div className="landing-level-tag"><Code2 size={14} /> LEVEL 1 <span>•</span> HTML DASAR</div>
          <div className="bito-stage"><span className="bito-shadow" /><img src="/bito.svg" alt="Bito, maskot KodeKuy" /><span className="bito-spark bito-spark-left">✦</span><span className="bito-spark bito-spark-right">✦</span></div>
          <div className="bito-speech"><span className="speech-heart">♥</span> Hai! Siap belajar?</div>
          <div className="pixel-hill hill-left" aria-hidden="true"><i /><b /></div><div className="pixel-hill hill-right" aria-hidden="true"><i /><b /></div>
          <div className="pixel-ground" aria-hidden="true"><span /><span /><span /></div>
          <div className="landing-progress-chip"><span className="progress-chip-icon"><Star size={15} fill="currentColor" /></span><span><strong>+10 XP</strong><small>Setiap level selesai</small></span></div>
          <div className="landing-streak-chip"><Flame size={18} fill="currentColor" /><span><strong>Streak</strong><small>Belajar rutin yuk!</small></span></div>
        </div>
      </section>

      <div className="landing-scroll-cue"><span /> GULIR UNTUK KENALAN</div>

      <section className="landing-about" id="tentang" aria-labelledby="about-title">
        <div className="section-overline">KENALAN DULU, YUK</div><h2 id="about-title">Apa itu <span>KodeKuy?</span></h2>
        <p>KodeKuy adalah game belajar coding berbahasa Indonesia untuk pemula. Materi HTML dipecah jadi level-level kecil, lalu kamu belajar lewat kuis, susun blok kode, dan tantangan singkat—tanpa perlu laptop atau compiler.</p>
        <div className="about-facts"><span><Code2 size={17} /> HTML dari dasar</span><span><Heart size={17} /> Belajar pakai nyawa</span><span><Trophy size={17} /> XP & streak harian</span></div>
      </section>

      <section className="landing-features" id="fitur" aria-labelledby="features-title">
        <div className="landing-section-heading"><div><div className="section-overline">FITUR UTAMA</div><h2 id="features-title">Belajar terasa seperti <span>main.</span></h2></div><p>Potongan kecil, tantangan seru, progres yang kelihatan.</p></div>
        <div className="landing-feature-grid">
          <article className="landing-feature-card feature-mint"><span className="feature-pixel-icon"><Code2 size={25} /></span><span className="feature-card-number">01 / BELAJAR</span><h3>Materi mini, mudah dicerna</h3><p>Kenali tag dan struktur HTML satu konsep dalam satu level. Santai aja, Bito temani.</p><a href="#cara-main">Lihat cara main <ArrowRight size={14} /></a></article>
          <article className="landing-feature-card feature-leaf"><span className="feature-pixel-icon"><Check size={25} /></span><span className="feature-card-number">02 / LATIHAN</span><h3>Ikut tantangan interaktif</h3><p>Pilih jawaban, susun blok kode, atau lengkapi bagian yang kosong. Langsung praktik!</p><a href="#cara-main">Lihat cara main <ArrowRight size={14} /></a></article>
          <article className="landing-feature-card feature-green"><span className="feature-pixel-icon"><Flame size={25} /></span><span className="feature-card-number">03 / NAIK LEVEL</span><h3>Kumpulkan XP dan streak</h3><p>Selesaikan level, jaga kebiasaan belajar, dan lihat progresmu bertumbuh.</p><a href="#cara-main">Lihat cara main <ArrowRight size={14} /></a></article>
        </div>
      </section>

      <section className="landing-how" id="cara-main" aria-labelledby="how-title">
        <div className="how-mascot"><img src="/bito.svg" alt="" /><span className="how-mascot-tag">Psst… gampang kok!</span></div>
        <div className="how-copy"><div className="section-overline">MULAI PETUALANGANMU</div><h2 id="how-title">Tiga langkah buat <span>mulai ngoding.</span></h2>
          <ol className="how-steps"><li><span>1</span><div><strong>Masuk atau buat akun</strong><p>Progres belajarmu tersimpan di akun.</p></div></li><li><span>2</span><div><strong>Pilih level HTML</strong><p>Mulai dari dasar, lanjut sedikit demi sedikit.</p></div></li><li><span>3</span><div><strong>Jawab, kumpulkan XP</strong><p>Latihan singkat dan lihat hasil belajarmu.</p></div></li></ol>
          <button className="landing-main-cta" type="button" onClick={onPlay}>Yuk, mulai main <ArrowRight size={17} /></button>
        </div>
      </section>

      <section className="landing-final-cta" aria-labelledby="final-title"><span className="final-pixel-star" aria-hidden="true">✦</span><div className="section-overline">LEVEL PERTAMAMU SUDAH MENUNGGU</div><h2 id="final-title">Siap belajar bareng Bito?</h2><p>Buka KodeKuy, pilih level pertamamu, dan mulai petualangan coding hari ini.</p><button className="landing-main-cta" type="button" onClick={onPlay}>Mainkan KodeKuy <ArrowRight size={17} /></button><span className="final-pixel-heart" aria-hidden="true">♥</span></section>
    </div>
    <footer className="landing-footer"><a href="#beranda"><img src="/logo-kodekuy.svg" alt="KodeKuy" width="110" height="30" /></a><span>Belajar coding, satu level setiap hari. <span>© KodeKuy</span></span></footer>
  </main>;
}

function AuthScreen({ mode, error, onSubmit, onBack, onModeChange }: { mode: AuthMode; error: string; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onBack: () => void; onModeChange: (mode: AuthMode) => void }) {
  const registering = mode === "register";
  return (
    <section className="auth-screen">
      <button className="auth-back-button" type="button" onClick={onBack}>← Kembali ke beranda</button>
      <a className="auth-brand" href="/" aria-label="KodeKuy beranda"><img src="/logo-kodekuy.svg" alt="KodeKuy" width="154" height="40" /></a>
      <div className="auth-bito"><img src="/bito.svg" alt="Bito, maskot KodeKuy" /></div>
      <span className="eyebrow">TEMAN BELAJAR HTML HARIAN</span>
      <h1>{registering ? "Mulai belajar bareng Bito!" : "Hai, lanjut belajar yuk!"}</h1>
      <p className="auth-intro">{registering ? "Buat akun sederhana, lalu mulai dari level pertama." : "Masuk untuk melanjutkan progres belajar HTML-mu."}</p>
      <form className="auth-form" onSubmit={onSubmit}>
        {registering && <><label htmlFor="account-username">Username</label><div className="auth-input-wrap"><UserRound size={18} aria-hidden="true" /><input id="account-username" name="username" type="text" autoComplete="username" autoCapitalize="none" minLength={3} maxLength={20} pattern="[A-Za-z0-9_]{3,20}" placeholder="contoh: bito_belajar" required /></div><span className="auth-helper">3–20 karakter: huruf, angka, atau garis bawah. Username tampil di profil dan liga.</span></>}
        <label htmlFor="account-email">Email</label>
        <div className="auth-input-wrap"><Mail size={18} aria-hidden="true" /><input id="account-email" name="email" type="email" autoComplete="email" maxLength={320} placeholder="nama@email.com" required /></div>
        <label htmlFor="account-password">Kata sandi</label>
        <div className="auth-input-wrap"><LockKeyhole size={18} aria-hidden="true" /><input id="account-password" name="password" type="password" autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 8 : undefined} maxLength={72} placeholder={registering ? "Minimal 8 karakter" : "Kata sandi akunmu"} required /></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary-button auth-submit" type="submit">{registering ? "BUAT AKUN" : "MASUK"}<ArrowRight size={17} /></button>
      </form>
      <p className="auth-switch">{registering ? "Sudah punya akun?" : "Belum punya akun?"} <button type="button" onClick={() => onModeChange(registering ? "login" : "register")}>{registering ? "Masuk" : "Daftar"}</button></p>
      <p className="auth-footnote">Email tidak diverifikasi dan tidak perlu akun Google. Pemulihan kata sandi belum tersedia, jadi simpan kata sandimu baik-baik.</p>
    </section>
  );
}

function StateScreen({ title, detail, action, onAction, busy = false }: { title: string; detail: string; action?: string; onAction?: () => void; busy?: boolean }) {
  return <section className="state-screen"><div className={`state-icon ${busy ? "is-busy" : ""}`}>{busy ? <Code2 size={26} /> : <CircleHelp size={26} />}</div><h1>{title}</h1><p>{detail}</p>{action && onAction && <button className="primary-button" onClick={onAction}>{action}</button>}</section>;
}

function AppHeader({ progress }: { progress: Progress }) {
  return <header className="topbar"><a className="brand" href="#belajar" aria-label="KodeKuy beranda"><img src="/logo-kodekuy.svg" alt="KodeKuy" width="124" height="32" /></a><div className="top-stats"><span className="top-stat"><Flame size={16} strokeWidth={2.8} /> {progress.streak} hari</span><span className="top-stat xp-stat"><Star size={16} fill="currentColor" /> {progress.xp} XP</span><span className="top-stat hearts-stat"><Heart size={16} fill={progress.hearts ? "currentColor" : "none"} /> {progress.hearts}/{progress.heartCap}</span></div></header>;
}

function BottomNav({ active, onChange }: { active: Tab; onChange: (tab: Tab) => void }) {
  const items: { id: Tab; label: string; Icon: typeof Home }[] = [
    { id: "learn", label: "Belajar", Icon: Home },
    { id: "league", label: "Liga", Icon: Trophy },
    { id: "profile", label: "Profil", Icon: UserRound },
  ];
  return <nav className="bottom-nav" aria-label="Navigasi utama">{items.map(({ id, label, Icon }) => <button key={id} className={`nav-item ${active === id ? "active" : ""}`} onClick={() => onChange(id)} aria-current={active === id ? "page" : undefined}><Icon size={18} strokeWidth={2.6} /><span>{label}</span></button>)}</nav>;
}

function LearnScreen({ progress, unlockedThrough, onOpenLesson }: { progress: Progress; unlockedThrough: number; onOpenLesson: (id: number) => void }) {
  const completed = progress.completedLessons.length;
  const percent = Math.round(completed / lessons.length * 100);
  const nextLesson = lessons.find((lesson) => !progress.completedLessons.includes(lesson.id));
  const [showNextLevel, setShowNextLevel] = useState(false);

  useEffect(() => {
    if (!showNextLevel) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowNextLevel(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showNextLevel]);
  return <div className="learn-screen"><section className="unit-banner"><p>UNIT 1 • HTML DASAR</p><div className="unit-title-row"><h1>Struktur halaman web</h1><span className="unit-progress">{completed}/{lessons.length}</span></div><div className="unit-track"><span style={{ width: `${percent}%` }} /></div></section>
    <section className="bito-message"><Bito size="large" /><div className="message-card"><p><strong>Bito:</strong> “Yuk lanjut belajar!”</p><span>Progres tersimpan di akunmu • {progress.hearts} dari {progress.heartCap} nyawa</span></div></section>
    {nextLesson && <button className="continue-learning-button" onClick={() => onOpenLesson(nextLesson.id)}><span><small>{completed ? "LANJUT BELAJAR" : "MULAI BELAJAR"}</small><strong>{completed ? `Lanjut ke Level ${nextLesson.id}` : `Mulai Level ${nextLesson.id}`}</strong><em>{nextLesson.title}</em></span><ChevronRight size={22} /></button>}
    <div className="path-heading"><div><span className="eyebrow">JALUR BELAJAR</span><h2>10 level HTML</h2></div><span className="unit-badge"><Code2 size={14} /> Pemula</span></div>
    <div className="lesson-path">{lessons.map((lesson, index) => {
      const isComplete = progress.completedLessons.includes(lesson.id);
      const locked = lesson.id > unlockedThrough;
      const isCurrent = !locked && !isComplete;
      return <div className={`path-row ${isComplete ? "is-complete" : ""} ${isCurrent ? "is-current" : ""} ${locked ? "is-locked" : ""}`} key={lesson.id}>
        <button className="path-node" onClick={() => onOpenLesson(lesson.id)} disabled={locked} aria-label={`${locked ? "Terkunci" : "Buka"} level ${lesson.id}`}>{isComplete ? <Check size={19} strokeWidth={3} /> : locked ? <LockKeyhole size={18} /> : isCurrent ? <Star size={20} /> : <span>{index + 1}</span>}</button>
        <button className="lesson-card" onClick={() => onOpenLesson(lesson.id)} disabled={locked}><span className="lesson-title">[Level {lesson.id}] {lesson.title}</span><span className={`lesson-status ${isComplete ? "done" : isCurrent ? "start" : "locked"}`}>{isComplete ? "Selesai • +10 XP" : isCurrent ? `MULAI • ${lesson.kind === "blocks" ? "Susun blok" : lesson.kind === "fill" ? "Lengkapi kode" : "Kuis singkat"}` : "Selesaikan level sebelumnya"}</span></button>
      </div>;
    })}</div><section className="end-of-path"><Bito size="small" /><span>Belajar sedikit demi sedikit, nanti jago juga!</span></section>
    <button className="next-course-card" type="button" aria-haspopup="dialog" onClick={() => setShowNextLevel(true)}><span className="next-course-icon"><Code2 size={20} /></span><span className="next-course-copy"><span className="eyebrow">JALUR BERIKUTNYA</span><strong>JavaScript Dasar</strong><span className="next-course-description">Lanjut Ke Materi Selanjutnya</span></span><span className="version-badge">VERSI 2</span><ChevronRight size={18} /></button>
    {showNextLevel && <div className="course-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowNextLevel(false); }}><section className="course-modal" role="dialog" aria-modal="true" aria-labelledby="next-level-title"><button className="icon-button course-modal-close" autoFocus onClick={() => setShowNextLevel(false)} aria-label="Tutup popup"><X size={20} /></button><div className="course-modal-icon"><Code2 size={24} /></div><span className="eyebrow">LEVEL 2 • JALUR BERIKUTNYA</span><h2 id="next-level-title">JavaScript Dasar</h2><p>Materi JavaScript belum tersedia saat ini. Tunggu di Versi 2, ya!</p><button className="primary-button" onClick={() => setShowNextLevel(false)}>MENGERTI</button></section></div>}
  </div>;
}

function ExerciseScreen({ lesson, progress, selectedAnswer, selectedBlocks, onSelectAnswer, onSelectBlocks, onSubmit, isChecking, error, onExit }: {
  lesson: (typeof lessons)[number]; progress: Progress; selectedAnswer: string | null; selectedBlocks: string[];
  onSelectAnswer: (answer: string | null) => void; onSelectBlocks: (blocks: string[]) => void; onSubmit: () => void;
  isChecking: boolean; error: string; onExit: () => void;
}) {
  const canSubmit = lesson.kind === "blocks" ? selectedBlocks.length > 0 : selectedAnswer !== null;
  return <div className="exercise-screen"><header className="exercise-topbar"><button className="icon-button" onClick={onExit} aria-label="Keluar dari latihan"><X size={22} /></button><div className="exercise-progress"><span style={{ width: `${Math.min(100, lesson.id * 10)}%` }} /></div><span className="exercise-hearts"><Heart size={19} /> {progress.hearts}/{progress.heartCap}</span></header>
    <div className="exercise-body"><p className="exercise-kicker">LEVEL {lesson.id}: {lesson.title.toUpperCase()}</p><h1>{lesson.instruction}</h1>
      <div className="learning-note"><strong>Materi singkat</strong><p>{lesson.learningNote}</p></div>
      <div className="bito-message exercise-bito"><Bito size="medium" /><div className="message-card"><strong>{lesson.question}</strong><span>{lesson.unit.toLowerCase()} • baca materi, lalu pilih jawabanmu.</span></div></div>
      {lesson.kind === "blocks" ? <><label className="section-label">Area susun kode (ketuk blok di bawah):</label><div className={`code-workspace ${selectedBlocks.length ? "has-blocks" : ""}`} aria-label="Area menyusun kode">{selectedBlocks.length ? selectedBlocks.map((block, index) => <button key={`${block}-${index}`} className="code-block selected" disabled={progress.hearts <= 0} onClick={() => onSelectBlocks(selectedBlocks.filter((_, at) => at !== index))}>{block}</button>) : <span className="workspace-placeholder">Letakkan blok kode di sini</span>}</div><label className="section-label">Pilihan blok kode:</label><div className="block-options">{lesson.options.map((option, index) => { const used = selectedBlocks.filter((block) => block === option).length; const available = lesson.options.filter((item) => item === option).length; const selected = used >= available; return <button key={`${option}-${index}`} className={`code-block ${selected ? "used" : ""}`} disabled={selected || progress.hearts <= 0} onClick={() => onSelectBlocks([...selectedBlocks, option])}>{option}</button>; })}</div></> : <><label className="section-label">{lesson.kind === "fill" ? "Pilih token untuk melengkapi kode:" : "Pilih jawaban yang paling tepat:"}</label><div className="answer-options" role="group" aria-label="Pilihan jawaban">{lesson.options.map((option) => <button key={option} className={`answer-option ${selectedAnswer === option ? "selected" : ""}`} onClick={() => onSelectAnswer(option)} aria-pressed={selectedAnswer === option} disabled={progress.hearts <= 0}>{lesson.kind === "fill" ? <code>{option}</code> : option}{selectedAnswer === option && <Check size={17} />}</button>)}</div>{lesson.kind === "fill" && <div className="fill-code"><span>{lesson.fillBefore}</span><strong>{selectedAnswer ?? "_____"}</strong><span>{lesson.fillAfter}</span></div>}</>}
      <div className="exercise-tip"><CircleHelp size={15} /><span>Kesalahan adalah bagian dari belajar. Bito akan menjelaskan jawabannya.</span></div>
      {error && <p className="exercise-error" role="alert">{error}</p>}
    </div><footer className="exercise-footer"><button className="primary-button" onClick={onSubmit} disabled={!canSubmit || progress.hearts === 0 || isChecking}>{isChecking ? "MEMERIKSA…" : "PERIKSA JAWABAN"}</button></footer>
  </div>;
}

function SuccessScreen({ lesson, progress, earnedXP, onContinue }: { lesson: (typeof lessons)[number]; progress: Progress; earnedXP: number; onContinue: () => void }) {
  const preview = `<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font-family:Arial,sans-serif;color:#17233b;padding:16px;margin:0}h1{font-size:28px;margin:12px 0}p{color:#576477;line-height:1.5}a{color:#049a6d}main{display:block}img{max-width:100%;height:auto}</style></head><body>${lesson.previewCode}</body></html>`;
  return <div className="result-screen success-result"><header className="exercise-topbar"><button className="icon-button" onClick={onContinue} aria-label="Kembali"><X size={22} /></button><div className="exercise-progress"><span style={{ width: "100%" }} /></div><span className="exercise-hearts"><Heart size={19} /> {progress.hearts}/{progress.heartCap}</span></header>
    <div className="result-content"><p className="exercise-kicker">PRATINJAU HASIL</p><h1>Berhasil! Kodenya tampil.</h1><div className="preview-window"><div className="browser-bar"><span className="browser-dots"><i /><i /><i /></span><strong>Pratinjau Browser — index.html</strong></div><iframe title={`Pratinjau ${lesson.title}`} sandbox="" srcDoc={preview} /><div className="preview-code">Kode: {lesson.previewCode}</div></div>
      <div className="bito-message result-bito"><Bito size="medium" /><div className="message-card"><strong>Keren, kode kamu berhasil!</strong><span>{lesson.previewText}</span></div></div><div className="reward-grid"><div className="reward-card"><span>POIN BARU</span><strong>+{earnedXP} XP</strong></div><div className="reward-card"><span>STREAK</span><strong><Flame size={17} /> {progress.streak} Hari</strong></div></div>
    </div><footer className="result-footer success-footer"><p><Check size={18} /> Jawaban benar! {earnedXP > 0 ? `(+${earnedXP} XP)` : "Level ini sudah pernah diselesaikan."}</p><button className="primary-button" onClick={onContinue}>{lesson.id < lessons.length ? "LANJUT KE LEVEL BERIKUTNYA" : "KEMBALI KE JALUR BELAJAR"}</button></footer>
  </div>;
}

function WrongScreen({ lesson, progress, onRetry, onExit }: { lesson: (typeof lessons)[number]; progress: Progress; onRetry: () => void; onExit: () => void }) {
  const correct = lesson.kind === "blocks" ? lesson.answer.split("|").join("  ") : lesson.answer;
  return <div className="result-screen wrong-result"><header className="exercise-topbar"><button className="icon-button" onClick={onExit} aria-label="Kembali"><X size={22} /></button><div className="exercise-progress"><span style={{ width: `${lesson.id * 10}%` }} /></div><span className="exercise-hearts"><Heart size={19} /> {progress.hearts}/{progress.heartCap}</span></header>
    <div className="wrong-content"><p className="exercise-kicker danger">JAWABAN BELUM TEPAT</p><h1>Coba pahami petunjuk Bito.</h1><div className="heart-loss"><div><Heart size={20} /><strong>Nyawa berkurang 1</strong></div><span>Sisa nyawa: {progress.hearts} dari {progress.heartCap}</span></div><div className="bito-message"><Bito size="medium" /><div className="message-card"><strong>Kenapa begitu?</strong><span>{lesson.explanation}</span></div></div><div className="correct-answer"><span>JAWABAN YANG TEPAT:</span><code>{correct}</code></div></div>
    <footer className="result-footer wrong-footer"><p><X size={18} /> Belum tepat • Nyawa −1</p>{progress.hearts > 0 ? <button className="primary-button" onClick={onRetry}>COBA LAGI</button> : <button className="primary-button" onClick={onExit}>NYAWA HABIS • KEMBALI</button>}</footer>
  </div>;
}

function LeagueScreen({ entries, state, currentUserId }: { entries: LeaderboardEntry[]; state: "loading" | "ready" | "error"; currentUserId: string }) {
  if (state === "loading") return <div className="standard-screen"><StateScreen title="Memuat papan peringkat" detail="Mengambil XP yang benar-benar diperoleh minggu ini…" busy /></div>;
  if (state === "error") return <div className="standard-screen"><StateScreen title="Papan peringkat belum tersedia" detail="Coba buka tab Liga lagi sebentar lagi." /></div>;
  return <div className="standard-screen league-screen"><section className="league-banner"><Trophy size={28} /><h1>Peringkat minggu ini</h1><p>Urutan berdasarkan XP dari level yang benar-benar selesai.</p></section>
    {entries.length ? <div className="league-list">{entries.map((user, index) => <div key={user.userId} className={`league-row ${user.userId === currentUserId ? "current-user" : ""}`}><span className="rank-number">{index + 1}.</span><strong>@{user.username}{user.userId === currentUserId ? " (Kamu)" : ""}</strong><b>{user.xp} XP</b></div>)}</div> : <section className="empty-state"><Trophy size={26} /><h2>Belum ada XP minggu ini</h2><p>Papan peringkat akan muncul setelah pemain menyelesaikan level. Belum ada skor yang ditambahkan sebagai contoh.</p></section>}
    <section className="league-note"><Star size={19} /><span>XP hanya bertambah satu kali untuk setiap level yang berhasil diselesaikan.</span></section>
  </div>;
}

function RecoveryModal({ progress, countdown, error, message, recoveringSource, onClose, onRecover }: {
  progress: Progress; countdown: string; error: string; message: string; recoveringSource: RecoverySource | null;
  onClose: () => void; onRecover: (source: RecoverySource) => void;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const heartsFull = progress.hearts >= progress.heartCap;

  useEffect(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], [tabindex]:not([tabindex='-1'])");
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocus.current?.focus();
    };
  }, []);

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="app-modal recovery-modal" role="dialog" aria-modal="true" aria-labelledby="recovery-title" aria-describedby="recovery-description" ref={dialogRef}>
      <button className="icon-button modal-close" type="button" onClick={onClose} aria-label="Tutup popup pemulihan nyawa" ref={closeRef}><X size={20} /></button>
      <div className="modal-icon"><Heart size={23} fill="currentColor" /></div>
      <h2 id="recovery-title">{progress.hearts === 0 ? "Nyawa kamu habis" : "Pulihkan nyawa"}</h2>
      <p className="modal-copy" id="recovery-description">Nyawa saat ini {progress.hearts}/{progress.heartCap}. Satu nyawa pulih setiap satu jam menurut waktu server.</p>
      <div className="recovery-wait" role="status"><Timer size={18} /><span>{heartsFull ? "Nyawa penuh" : `Tunggu • nyawa berikutnya dalam ${countdown}`}</span></div>
      {error && <p className="form-error recovery-feedback" role="alert">{error}</p>}
      {message && <p className="profile-success recovery-feedback" role="status">{message}</p>}
      <div className="recovery-options">
        <button className="recovery-option" type="button" onClick={() => onRecover("VIDEO")} disabled={heartsFull || recoveringSource !== null}>
          <span className="recovery-option-icon"><PlayIcon /></span><span><strong>{recoveringSource === "VIDEO" ? "MEMPROSES…" : "Video Rickroll"}</strong><small>+1 nyawa saat tombol ditekan; bukan iklan</small></span><ArrowRight size={17} />
        </button>
        <button className="recovery-option" type="button" onClick={() => onRecover("INSTAGRAM")} disabled={heartsFull || recoveringSource !== null}>
          <span className="recovery-option-icon"><Globe2 size={19} /></span><span><strong>{recoveringSource === "INSTAGRAM" ? "MEMPROSES…" : "Misi kunjungan Instagram"}</strong><small>+1 nyawa; kunjungan saja, follow tidak diverifikasi</small></span><ArrowRight size={17} />
        </button>
        <button className="recovery-option premium-option" type="button" onClick={() => onRecover("PREMIUM")} disabled={heartsFull || recoveringSource !== null}>
          <span className="recovery-option-icon"><Star size={19} /></span><span><strong>{recoveringSource === "PREMIUM" ? "MEMPROSES…" : "Premium demo"}</strong><small>Simulasi: isi nyawa sampai penuh, tanpa pembayaran</small></span><ArrowRight size={17} />
        </button>
      </div>
      <p className="recovery-limit-note">Setiap pilihan reward dapat diklaim sekali per hari. Premium hanya demo; tidak ada transaksi atau pembayaran.</p>
    </section>
  </div>;
}

function PlayIcon() {
  return <span aria-hidden="true" className="play-icon">▶</span>;
}

function ProfileScreen({ account, progress, entries, error, countdown, onRecover, onUsernameChange, onInstall, installAvailable, onSignOut, isSigningOut }: { account: Account; progress: Progress; entries: LeaderboardEntry[]; error: string; countdown: string; onRecover: () => void; onUsernameChange: (username: string) => void; onInstall: () => void; installAvailable: boolean; onSignOut: () => void; isSigningOut: boolean }) {
  const rankIndex = entries.findIndex((entry) => entry.userId === account.id);
  const rank = rankIndex >= 0 ? `#${rankIndex + 1}` : "—";
  const [isEditing, setIsEditing] = useState(false);
  const [username, setUsername] = useState(account.username);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [certificateLocked, setCertificateLocked] = useState(false);
  const allLessonsComplete = lessons.every((lesson) => progress.completedLessons.includes(lesson.id));

  useEffect(() => {
    if (!certificateLocked) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCertificateLocked(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [certificateLocked]);


  async function saveUsername(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setProfileError("");
    setProfileMessage("");
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Username belum dapat diubah.");
      const savedUsername = result.user.username as string;
      setUsername(savedUsername);
      onUsernameChange(savedUsername);
      setIsEditing(false);
      setProfileMessage("Username berhasil diperbarui.");
    } catch (requestError) {
      setProfileError(requestError instanceof Error ? requestError.message : "Periksa koneksi lalu coba lagi.");
    } finally {
      setIsSaving(false);
    }
  }

  return <div className="standard-screen profile-screen"><div className="profile-top"><div className="brand-mark"><Code2 size={21} strokeWidth={2.5} /></div><button className="profile-edit-button" onClick={() => { setUsername(account.username); setProfileError(""); setProfileMessage(""); setIsEditing((editing) => !editing); }} aria-expanded={isEditing}><Pencil size={15} />{isEditing ? "Batal" : "Edit profil"}</button></div>
    <section className="profile-identity"><div className="avatar"><UserRound size={29} /></div><div><h1>@{account.username}</h1><p>{account.email}</p></div></section>
    {isEditing && <form className="profile-edit-form" onSubmit={saveUsername}><label htmlFor="profile-username">Username</label><div className="auth-input-wrap"><UserRound size={18} aria-hidden="true" /><input id="profile-username" name="username" type="text" value={username} onChange={(event) => setUsername(event.target.value.toLowerCase())} autoComplete="username" autoCapitalize="none" minLength={3} maxLength={20} pattern="[A-Za-z0-9_]{3,20}" required /></div><span className="auth-helper">3–20 karakter: huruf, angka, atau garis bawah.</span>{profileError && <p className="form-error" role="alert">{profileError}</p>}<button className="primary-button" type="submit" disabled={isSaving}>{isSaving ? "MENYIMPAN…" : "SIMPAN PERUBAHAN"}</button></form>}
    {error && <p className="form-error" role="alert">{error}</p>}{profileMessage && <p className="profile-success" role="status">{profileMessage}</p>}
    <section className="profile-section"><h2>Statistik Belajar</h2><div className="stats-grid"><StatCard icon={<Flame />} title={`${progress.streak} Hari`} label="Streak harian" /><StatCard icon={<Star />} title={`${progress.xp} XP`} label="Total poin" /><StatCard icon={<Trophy />} title={rank} label="Peringkat minggu ini" /><StatCard icon={<Check />} title={`${progress.completedLessons.length}/${lessons.length}`} label="Level selesai" /></div></section>
    <section className="profile-section heart-profile-section"><div><h2>Nyawa</h2><p><Heart size={16} fill="currentColor" /> {progress.hearts}/{progress.heartCap} nyawa <span>{progress.hearts < progress.heartCap ? `• berikutnya dalam ${countdown}` : "• penuh"}</span></p></div><button className="primary-button" type="button" onClick={onRecover} disabled={progress.hearts >= progress.heartCap} aria-haspopup="dialog">{progress.hearts >= progress.heartCap ? "NYAWA PENUH" : "PULIHKAN NYAWA"}</button></section>
    <button className="certificate-button" onClick={() => setCertificateLocked(true)}><GraduationCap size={19} /><span>Unduh Sertifikat Pemahaman Struktur Web</span><Download size={17} /></button>
    {certificateLocked && <div className="course-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCertificateLocked(false); }}><section className="course-modal" role="dialog" aria-modal="true" aria-labelledby="certificate-modal-title"><button className="icon-button course-modal-close" autoFocus onClick={() => setCertificateLocked(false)} aria-label="Tutup popup"><X size={20} /></button><div className="course-modal-icon"><GraduationCap size={24} /></div><span className="eyebrow">{allLessonsComplete ? "MATERI SELESAI" : "SERTIFIKAT TERKUNCI"}</span><h2 id="certificate-modal-title">{allLessonsComplete ? "Sertifikat belum tersedia" : "Harap selesaikan seluruh materi"}</h2><p>{allLessonsComplete ? "Kamu sudah menyelesaikan materi Pemahaman Struktur Web. Fitur unduh sertifikat belum tersedia." : `Harap selesaikan seluruh materi Pemahaman Struktur Web terlebih dahulu. Progres kamu saat ini ${progress.completedLessons.length}/${lessons.length} level.`}</p><button className="primary-button" onClick={() => setCertificateLocked(false)}>MENGERTI</button></section></div>}
    {installAvailable && <button className="install-button" onClick={onInstall}><Download size={17} /> Pasang KodeKuy<ChevronRight size={17} /></button>}
    <button className="signout-button" onClick={onSignOut} disabled={isSigningOut}><LogOut size={17} />{isSigningOut ? "Keluar…" : "Keluar dari akun"}</button>
  </div>;
}

function StatCard({ icon, title, label }: { icon: React.ReactNode; title: string; label: string }) {
  return <div className="stat-card"><span className="stat-card-title">{icon}{title}</span><span>{label}</span></div>;
}

function Bito({ size }: { size: "small" | "medium" | "large" }) {
  return <div className={`bito-avatar bito-${size}`}><img src="/bito.svg" alt="Bito, maskot KodeKuy" /></div>;
}
