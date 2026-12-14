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
  Home,
  LockKeyhole,
  LogOut,
  Mail,
  Pencil,
  Star,
  Trophy,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { lessonFor, lessons } from "@/lib/lessons";

type Tab = "learn" | "league" | "profile";
type Outcome = "success" | "wrong" | null;
type AuthMode = "register" | "login";
type Account = { id: string; username: string; email: string };
type Progress = {
  xp: number;
  streak: number;
  hearts: number;
  heartCap: number;
  completedLessons: number[];
  lastStudyDay: string | null;
  lastHeartAt: number | null;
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
};

export default function HomePage() {
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>("checking");
  const [sessionError, setSessionError] = useState("");
  const [account, setAccount] = useState<Account | null>(null);
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [tab, setTab] = useState<Tab>("learn");
  const [authMode, setAuthMode] = useState<AuthMode>("register");
  const [activeLessonId, setActiveLessonId] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [selectedBlocks, setSelectedBlocks] = useState<string[]>([]);
  const [earnedXP, setEarnedXP] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [exerciseError, setExerciseError] = useState("");
  const [installAvailable, setInstallAvailable] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardState, setLeaderboardState] = useState<"loading" | "ready" | "error">("loading");
  const [isSigningOut, setIsSigningOut] = useState(false);
  const deferredInstall = useRef<InstallPrompt | null>(null);

  async function loadSession() {
    setSessionStatus("checking");
    setSessionError("");
    try {
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      if (response.status === 401) {
        setAccount(null);
        setSessionStatus("signed-out");
        return;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Sesi belum dapat dimuat.");
      setAccount(result.user as Account);
      setProgress(result.progress as Progress);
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
        .then(async (response) => { if (response.ok) setProgress(await response.json() as Progress); })
        .catch(() => undefined);
    };
    const timer = window.setInterval(refreshProgress, 60_000);
    window.addEventListener("focus", refreshProgress);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshProgress);
    };
  }, [sessionStatus]);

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
      if (!response.ok) throw new Error(result.error ?? "Jawaban belum dapat diperiksa.");
      setProgress(result.progress as Progress);
      setEarnedXP(Number(result.earnedXP) || 0);
      setOutcome(result.correct ? "success" : "wrong");
    } catch (error) {
      setExerciseError(error instanceof Error ? error.message : "Koneksi terputus. Jawaban belum tersimpan.");
    } finally {
      setIsChecking(false);
    }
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
    return <main className="app-frame"><AuthScreen mode={authMode} error={sessionError} onSubmit={submitAuth} onModeChange={(mode) => { setAuthMode(mode); setSessionError(""); }} /></main>;
  }
  if (!account) return <main className="app-frame"><StateScreen title="Sesi akun tidak tersedia" detail="Masuk kembali untuk melanjutkan belajar." action="Masuk" onAction={() => setSessionStatus("signed-out")} /></main>;

  return (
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
            {tab === "profile" && <ProfileScreen account={account} progress={progress} entries={leaderboard} error={sessionError} onUsernameChange={(username) => { setAccount((current) => current ? { ...current, username } : current); setLeaderboard((current) => current.map((entry) => entry.userId === account.id ? { ...entry, username } : entry)); }} onInstall={() => void installApp()} installAvailable={installAvailable} onSignOut={() => void signOut()} isSigningOut={isSigningOut} />}
          </section>
          <BottomNav active={tab} onChange={changeTab} />
        </>
      )}
    </main>
  );
}

function AuthScreen({ mode, error, onSubmit, onModeChange }: { mode: AuthMode; error: string; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onModeChange: (mode: AuthMode) => void }) {
  const registering = mode === "register";
  return (
    <section className="auth-screen">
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
      {lesson.kind === "blocks" ? <><label className="section-label">Area susun kode (ketuk blok di bawah):</label><div className={`code-workspace ${selectedBlocks.length ? "has-blocks" : ""}`} aria-label="Area menyusun kode">{selectedBlocks.length ? selectedBlocks.map((block, index) => <button key={`${block}-${index}`} className="code-block selected" onClick={() => onSelectBlocks(selectedBlocks.filter((_, at) => at !== index))}>{block}</button>) : <span className="workspace-placeholder">Letakkan blok kode di sini</span>}</div><label className="section-label">Pilihan blok kode:</label><div className="block-options">{lesson.options.map((option, index) => { const used = selectedBlocks.filter((block) => block === option).length; const available = lesson.options.filter((item) => item === option).length; const selected = used >= available; return <button key={`${option}-${index}`} className={`code-block ${selected ? "used" : ""}`} disabled={selected} onClick={() => onSelectBlocks([...selectedBlocks, option])}>{option}</button>; })}</div></> : <><label className="section-label">{lesson.kind === "fill" ? "Pilih token untuk melengkapi kode:" : "Pilih jawaban yang paling tepat:"}</label><div className="answer-options" role="group" aria-label="Pilihan jawaban">{lesson.options.map((option) => <button key={option} className={`answer-option ${selectedAnswer === option ? "selected" : ""}`} onClick={() => onSelectAnswer(option)} aria-pressed={selectedAnswer === option}>{lesson.kind === "fill" ? <code>{option}</code> : option}{selectedAnswer === option && <Check size={17} />}</button>)}</div>{lesson.kind === "fill" && <div className="fill-code"><span>{lesson.fillBefore}</span><strong>{selectedAnswer ?? "_____"}</strong><span>{lesson.fillAfter}</span></div>}</>}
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

function ProfileScreen({ account, progress, entries, error, onUsernameChange, onInstall, installAvailable, onSignOut, isSigningOut }: { account: Account; progress: Progress; entries: LeaderboardEntry[]; error: string; onUsernameChange: (username: string) => void; onInstall: () => void; installAvailable: boolean; onSignOut: () => void; isSigningOut: boolean }) {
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
