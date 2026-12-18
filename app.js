import { registerSW } from "virtual:pwa-register";
import { LESSON_SUMMARIES } from "./summaries.js";
import {
  deleteDownloadedAudio,
  formatFileSizeArabic,
  getDownloadedAudioBlob,
  getDownloadedMetaMap,
  isIndexedDBSupported,
  saveDownloadedAudio,
} from "./audio-db.js";

const AUDIO_BASE = "https://seerah-worker.1dark2006darkaoui.workers.dev/";
const PROGRESS_STORAGE_KEY = "asseerah_audio_progress";
const DURATION_STORAGE_KEY = "asseerah_audio_durations";
const COMPLETED_STORAGE_KEY = "asseerah_completed_tracks";
const FAVORITES_STORAGE_KEY = "asseerah_favorites";
const VOLUME_STORAGE_KEY = "asseerah_volume";
const LAST_TRACK_STORAGE_KEY = "asseerah_last_track";
const PWA_INSTALLED_STORAGE_KEY = "asseerah_pwa_installed_v2";

const WAVEFORM_BAR_COUNT = 58;
const RING_RADIUS = 16;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const audios = [
  "001 - العالم قبل الإسلام.mp3",
  "002 - مولد النبي وبداية شبابه.mp3",
  "003 - 01 - وصف النبي صلي الله عليه وسلم وزواجه من السيدة خديجة.mp3",
  "003 - 02 - وصف النبي صلي الله عليه وسلم وزواجه من السيدة خديجة.mp3",
  "004 - نزول الوحي علي النبي والدعوة السرية بمكة.mp3",
  "005 - بداية الجهر بالدعوة.mp3",
  "006 - بداية فترة استضعاف المسلمين في مكة والهجرة إلي الحبشة.mp3",
  "007 - إسلام عمر بن الخطاب ووفاة أبو طالب عم النبي.mp3",
  "008 - عام الحزن ورحلة النبي إلي الطائف.mp3",
  "009 - رحلة الإسراء والمعراج.mp3",
  "010 - الطواف علي القبائل وبيعة العقبة الأولي.mp3",
  "011 - أحداث الهجرة إلي المدينة.mp3",
  "012 - بداية العهد المدني وتأسيس مدينة للمسلمين.mp3",
  "013 - مجتمع المدينة ومفهوم الجهاد في سبيل الله.mp3",
  "014 - غزوة بدر.mp3",
  "015 - أحداث ما بين بدر وأحد.mp3",
  "016 - غزوة أحد.mp3",
  "017 - حادثة الإفك.mp3",
  "018 - غزوة الخندق.mp3",
  "019 - صلح الحديبية.mp3",
  "020 - غزوة خيبر.mp3",
  "021 - أحداث ما قبل فتح مكة.mp3",
  "022 - فتح مكة.mp3",
  "023 - غزوة حنين وحصار الطائف.mp3",
  "024 - غزوة تبوك.mp3",
  "025 - وفاة النبي.mp3",
];

const tracks = audios.map((filename) => {
  const name = filename.replace(/\.mp3$/i, "");
  const match = name.match(/^(\d+)/);
  const number = match ? Number(match[1]) : 0;
  return {
    filename,
    number,
    title: name.replace(/^\d+\s*-\s*/, ""),
  };
});

const trackIndexByFilename = new Map(tracks.map((track, idx) => [track.filename, idx]));

const list = document.querySelector("#track-list");
const search = document.querySelector("#search");
const audio = document.querySelector("#audio");
const player = document.querySelector(".player");
const playButton = document.querySelector("#play");
const waveform = document.querySelector("#waveform");
const currentTimeLabel = document.querySelector("#current-time");
const durationLabel = document.querySelector("#duration");
const playerResetButton = document.querySelector("#player-reset");
const playerTrackNumber = document.querySelector("#player-track-number");
const playerTitle = document.querySelector("#player-title");
const playerCollection = document.querySelector("#player-collection");
const playerFavorite = document.querySelector("#player-favorite");
const seekFeedback = document.querySelector("#seek-feedback");
const seekFeedbackText = document.querySelector("#seek-feedback-text");
const message = document.querySelector("#player-message");
const volumeInput = document.querySelector("#volume");
const listenNav = document.querySelector("#listen-nav");
const favoritesNav = document.querySelector("#favorites-nav");
let downloadsNav = document.querySelector("#downloads-nav");
const breadcrumbView = document.querySelector("#breadcrumb-view");
const playlistHeadingText = document.querySelector("#playlist-heading-text");
const emptyState = document.querySelector("#empty-state");
const topbar = document.querySelector(".topbar");
const topbarRight = document.querySelector(".topbar-right");
const avatarButton = document.querySelector(".avatar");
const installAppBtn = document.querySelector("#install-app-btn");
const installModal = document.querySelector("#install-modal");
const installModalTitle = document.querySelector("#install-modal-title");
const installModalDescription = document.querySelector("#install-modal-description");
const installModalSteps = document.querySelector("#install-modal-steps");
const installModalClose = document.querySelector("#install-modal-close");
const shareAppBtn = document.querySelector("#share-app-btn");
const shareModal = document.querySelector("#share-modal");
const shareModalX = document.querySelector("#share-modal-x");
const shareModalClose = document.querySelector("#share-modal-close");
const shareLinkInput = document.querySelector("#share-link-input");
const shareCopyBtn = document.querySelector("#share-copy-btn");
const shareCopyLabel = document.querySelector("#share-copy-label");
const shareWhatsappLink = document.querySelector("#share-whatsapp-link");
const shareTelegramLink = document.querySelector("#share-telegram-link");
const shareCopyMessageBtn = document.querySelector("#share-copy-message-btn");
const shareCopyMessageLabel = document.querySelector("#share-copy-message-label");
const quietCheckModal = document.querySelector("#quiet-check-modal");
const quietModalActions = document.querySelector("#quiet-modal-actions");
const quietConfirmBtn = document.querySelector("#quiet-confirm-btn");
const quietCountdown = document.querySelector("#quiet-countdown");
const quietExitBtn = document.querySelector("#quiet-exit-btn");
const quietExitedState = document.querySelector("#quiet-exited-state");
const quietReturnBtn = document.querySelector("#quiet-return-btn");
const offlineBanner = document.querySelector("#offline-banner");
const batchModeBtn = document.querySelector("#batch-mode-btn");
const batchDownloadBar = document.querySelector("#batch-download-bar");
const batchSelectAllBtn = document.querySelector("#batch-select-all-btn");
const batchSelectionInfo = document.querySelector("#batch-selection-info");
const batchDownloadBtn = document.querySelector("#batch-download-btn");
const batchDownloadBtnLabel = document.querySelector("#batch-download-btn-label");
const batchCancelDownloadsBtn = document.querySelector("#batch-cancel-downloads-btn");
const batchDeleteBtn = document.querySelector("#batch-delete-btn");
const batchCloseBtn = document.querySelector("#batch-close-btn");

function ensureDownloadsNavElement() {
  if (downloadsNav) return downloadsNav;
  const nav = document.querySelector(".navigation");
  if (!nav) return null;

  const link = document.createElement("a");
  link.className = "nav-link";
  link.href = "#playlist";
  link.id = "downloads-nav";
  link.innerHTML = `
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0 4-4m-4 4-4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></svg>
    <span>التنزيلات</span>
    <span class="nav-count" id="downloads-count">0</span>`;
  nav.appendChild(link);
  downloadsNav = link;
  return downloadsNav;
}

ensureDownloadsNavElement();

function updateNavCountsUI() {
  const favCountEl = document.querySelector("#favorites-count");
  if (favCountEl) favCountEl.textContent = String(favorites.size);
  const dlCountEl = document.querySelector("#downloads-count");
  if (dlCountEl) dlCountEl.textContent = String(downloadedMeta.size);
}

function readStorageJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable or quota exceeded; silently ignore.
  }
}

function readStorageString(key, fallback = null) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorageString(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage unavailable; silently ignore.
  }
}

function loadProgressMap() {
  const raw = readStorageJSON(PROGRESS_STORAGE_KEY, {});
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const normalized = {};
  let migrated = false;

  for (const [key, val] of Object.entries(raw)) {
    const seconds = Number(val);
    if (!Number.isFinite(seconds) || seconds <= 0) continue;

    if (trackIndexByFilename.has(key)) {
      normalized[key] = seconds;
    } else if (/^\d+$/.test(key)) {
      const idx = Number(key);
      if (tracks[idx]) {
        normalized[tracks[idx].filename] = seconds;
        migrated = true;
      }
    }
  }

  if (migrated) {
    writeStorageJSON(PROGRESS_STORAGE_KEY, normalized);
  }
  return normalized;
}

function loadDurationMap() {
  const raw = readStorageJSON(DURATION_STORAGE_KEY, {});
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const normalized = {};
  for (const [key, val] of Object.entries(raw)) {
    const seconds = Number(val);
    if (trackIndexByFilename.has(key) && Number.isFinite(seconds) && seconds > 0) {
      normalized[key] = seconds;
    }
  }
  return normalized;
}

function loadFilenameSet(key) {
  const raw = readStorageJSON(key, []);
  if (!Array.isArray(raw)) return new Set();
  const valid = raw.filter((item) => typeof item === "string" && trackIndexByFilename.has(item));
  return new Set(valid);
}

function loadVolume() {
  const raw = readStorageString(VOLUME_STORAGE_KEY, "0.8");
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return 0.8;
  return Math.min(1, Math.max(0, parsed));
}

const progressMap = loadProgressMap();
const durationMap = loadDurationMap();
const completedTracks = loadFilenameSet(COMPLETED_STORAGE_KEY);
const favorites = loadFilenameSet(FAVORITES_STORAGE_KEY);
const expandedTracks = new Set();
const selectedTracks = new Set();
const activeDownloads = new Map();
const queuedDownloads = new Set();
const BATCH_CONCURRENCY = 2;
let downloadedMeta = new Map();

let currentTrackIndex = -1;
let activeView = "listen";
let isSelectionMode = false;
let batchQueue = [];
let activeBatchWorkers = 0;
let batchSucceededCount = 0;
let batchFailedCount = 0;
let batchCanceled = false;
let isPlaying = false;
let isTransitioningTrack = false;
let isRestoringSeek = false;
let isScrubbingWaveform = false;
let restoreSeekTimer = null;
let pendingRestoreTime = null;
let lastPersistedAt = 0;
let messageTimeout = null;
let waveformBars = [];
let deferredInstallPrompt = null;
let activeAudioObjectUrl = null;
let trackLoadToken = 0;

function getTrackProgress(filename) {
  const seconds = progressMap[filename];
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
}

function getTrackDuration(filename) {
  const seconds = durationMap[filename];
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
}

function saveTrackProgress(filename, currentTime) {
  if (!filename || !Number.isFinite(currentTime)) return;
  if (currentTime <= 0.5) {
    if (progressMap[filename] !== undefined) {
      delete progressMap[filename];
      writeStorageJSON(PROGRESS_STORAGE_KEY, progressMap);
    }
    return;
  }
  if (completedTracks.has(filename)) {
    completedTracks.delete(filename);
    writeStorageJSON(COMPLETED_STORAGE_KEY, [...completedTracks]);
  }
  progressMap[filename] = currentTime;
  writeStorageJSON(PROGRESS_STORAGE_KEY, progressMap);
}

function clearTrackProgress(filename, clearCompleted = false) {
  if (!filename) return;
  if (progressMap[filename] !== undefined) {
    delete progressMap[filename];
    writeStorageJSON(PROGRESS_STORAGE_KEY, progressMap);
  }
  if (clearCompleted && completedTracks.has(filename)) {
    completedTracks.delete(filename);
    writeStorageJSON(COMPLETED_STORAGE_KEY, [...completedTracks]);
  }
}

function markTrackCompleted(filename) {
  if (!filename) return;
  if (progressMap[filename] !== undefined) {
    delete progressMap[filename];
    writeStorageJSON(PROGRESS_STORAGE_KEY, progressMap);
  }
  completedTracks.add(filename);
  writeStorageJSON(COMPLETED_STORAGE_KEY, [...completedTracks]);
}

function saveTrackDuration(filename, duration) {
  if (!filename || !Number.isFinite(duration) || duration <= 0) return;
  if (durationMap[filename] !== duration) {
    durationMap[filename] = duration;
    writeStorageJSON(DURATION_STORAGE_KEY, durationMap);
  }
}

function commitCurrentTrackProgress() {
  if (currentTrackIndex < 0) return;
  const track = tracks[currentTrackIndex];
  if (!track) return;

  const timeToSave = pendingRestoreTime != null ? pendingRestoreTime : audio.currentTime;
  if (Number.isFinite(timeToSave) && timeToSave > 0.5) {
    saveTrackProgress(track.filename, timeToSave);
  }
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainingSeconds = String(totalSeconds % 60).padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${remainingSeconds}`;
  }
  return `${minutes}:${remainingSeconds}`;
}

function setRangeFill(input, percent) {
  const clamped = Math.min(100, Math.max(0, percent));
  input.style.background = `linear-gradient(to right, #df9148 ${clamped}%, #3b2517 ${clamped}%)`;
}

function generateWaveformHeights(seedText) {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const heights = [];
  for (let i = 0; i < WAVEFORM_BAR_COUNT; i += 1) {
    hash ^= (hash << 13);
    hash ^= (hash >>> 17);
    hash ^= (hash << 5);
    const pseudo = ((hash >>> 0) % 1000) / 1000;
    const envelope = Math.sin(((i + 1) / (WAVEFORM_BAR_COUNT + 1)) * Math.PI);
    const wave = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.42 + pseudo * 1.9));
    const percentHeight = Math.round(24 + (pseudo * 46 + wave * 30) * (0.55 + envelope * 0.45));
    heights.push(Math.min(100, Math.max(22, percentHeight)));
  }
  return heights;
}

function buildWaveformBars(seedText = "asseerah-default") {
  const heights = generateWaveformHeights(seedText);
  waveformBars = heights.map((height) => {
    const bar = document.createElement("span");
    bar.className = "waveform-bar";
    bar.style.height = `${height}%`;
    return bar;
  });
  waveform.replaceChildren(...waveformBars);
}

function updatePlayerResetVisibility() {
  if (currentTrackIndex < 0) {
    playerResetButton.hidden = true;
    return;
  }
  const track = tracks[currentTrackIndex];
  if (!track) {
    playerResetButton.hidden = true;
    return;
  }
  const hasSaved = getTrackProgress(track.filename) > 0;
  const isCompleted = completedTracks.has(track.filename);
  const liveTime = !isTransitioningTrack && audio.currentTime > 0.5;
  playerResetButton.hidden = !(hasSaved || isCompleted || liveTime);
}

function updateTimelineUI(currentSeconds, durationSeconds) {
  const safeCurrent = Number.isFinite(currentSeconds) && currentSeconds >= 0 ? currentSeconds : 0;
  const safeDuration = Number.isFinite(durationSeconds) && durationSeconds > 0 ? durationSeconds : 0;
  const percent = safeDuration > 0 ? Math.min(100, (safeCurrent / safeDuration) * 100) : 0;

  waveform.setAttribute("aria-valuenow", String(Math.round(percent)));
  waveform.setAttribute("aria-valuetext", `${formatTime(safeCurrent)} من ${formatTime(safeDuration)}`);

  const totalBars = waveformBars.length;
  for (let i = 0; i < totalBars; i += 1) {
    const barCenterPercent = ((i + 0.5) / totalBars) * 100;
    waveformBars[i].classList.toggle("is-played", percent > 0 && barCenterPercent <= percent);
  }

  currentTimeLabel.textContent = formatTime(safeCurrent);
  durationLabel.textContent = formatTime(safeDuration);
  updatePlayerResetVisibility();
}

function getTrackRingPercent(filename) {
  if (completedTracks.has(filename)) return 100;
  const savedSeconds = getTrackProgress(filename);
  if (savedSeconds <= 0) return 0;
  const totalSeconds = getTrackDuration(filename);
  if (totalSeconds <= 0) return 15;
  return Math.min(99, Math.max(1, Math.round((savedSeconds / totalSeconds) * 100)));
}

function formatProgressLabel(savedSeconds, totalSeconds, isCompleted) {
  if (isCompleted) return "مكتمل";
  if (savedSeconds <= 0) return "";
  if (totalSeconds > 0) {
    return `${formatTime(savedSeconds)} من ${formatTime(totalSeconds)}`;
  }
  return `استئناف عند ${formatTime(savedSeconds)}`;
}

function formatTrackSubMeta(filename, savedSeconds, totalSeconds, isCompleted) {
  const activeDl = activeDownloads.get(filename);
  if (activeDl) {
    return activeDl.percent != null ? `جارٍ التنزيل ${activeDl.percent}%` : "جارٍ التنزيل...";
  }
  if (queuedDownloads.has(filename)) {
    return "في قائمة انتظار التنزيل...";
  }

  const progressText = formatProgressLabel(savedSeconds, totalSeconds, isCompleted);
  const meta = downloadedMeta.get(filename);
  if (!meta) return progressText;

  const sizeText = formatFileSizeArabic(meta.size);
  const offlineText = sizeText ? `محفوظ دون إنترنت · ${sizeText}` : "محفوظ دون إنترنت";
  return progressText ? `${progressText} · ${offlineText}` : offlineText;
}

function updateTrackDownloadUI(index) {
  const track = tracks[index];
  if (!track) return;
  const row = list.querySelector(`.track-row[data-track-index="${index}"]`);
  if (!row) return;

  const isDownloaded = downloadedMeta.has(track.filename);
  const activeDl = activeDownloads.get(track.filename);
  const isDownloading = Boolean(activeDl);
  const isQueued = !isDownloading && queuedDownloads.has(track.filename);

  row.classList.toggle("is-downloaded", isDownloaded);
  row.classList.toggle("is-downloading", isDownloading);
  row.classList.toggle("is-queued", isQueued);

  const btn = row.querySelector("button[data-action='download']");
  if (btn) {
    btn.classList.toggle("is-downloaded", isDownloaded);
    btn.classList.toggle("is-downloading", isDownloading);
    btn.classList.toggle("is-queued", isQueued);
    if (isDownloading) {
      const pctText = activeDl.percent != null ? `${activeDl.percent}%` : "...";
      btn.setAttribute("aria-label", `إلغاء تنزيل ${track.title} (${pctText})`);
      btn.title = "إلغاء التنزيل";
      const labelEl = btn.querySelector("[data-download-label]");
      if (labelEl) labelEl.textContent = pctText;
    } else if (isQueued) {
      btn.setAttribute("aria-label", `إزالة ${track.title} من قائمة التنزيل`);
      btn.title = "في الانتظار — اضغط للإلغاء";
      const labelEl = btn.querySelector("[data-download-label]");
      if (labelEl) labelEl.textContent = "انتظار";
    } else if (isDownloaded) {
      btn.setAttribute("aria-label", `حذف ${track.title} من التنزيلات`);
      btn.title = "محفوظ دون إنترنت — اضغط للحذف";
    } else {
      btn.setAttribute("aria-label", `تنزيل ${track.title} للاستماع دون إنترنت`);
      btn.title = "تنزيل للاستماع دون إنترنت";
    }
  }

  const savedSeconds = getTrackProgress(track.filename);
  const totalSeconds = getTrackDuration(track.filename);
  const isCompleted = completedTracks.has(track.filename);
  const metaEl = row.querySelector("[data-progress-meta]");
  if (metaEl) {
    metaEl.textContent = formatTrackSubMeta(track.filename, savedSeconds, totalSeconds, isCompleted);
  }
}

function updateTrackRowProgressUI(index) {
  const track = tracks[index];
  if (!track) return;
  const row = list.querySelector(`.track-row[data-track-index="${index}"]`);
  if (!row) return;

  const savedSeconds = getTrackProgress(track.filename);
  const totalSeconds = getTrackDuration(track.filename);
  const isCompleted = completedTracks.has(track.filename);
  const hasProgress = savedSeconds > 0;
  const percent = getTrackRingPercent(track.filename);
  const offset = RING_CIRCUMFERENCE * (1 - percent / 100);

  row.classList.toggle("has-progress", hasProgress);
  row.classList.toggle("is-completed", isCompleted);

  const metaEl = row.querySelector("[data-progress-meta]");
  if (metaEl) {
    metaEl.textContent = formatTrackSubMeta(track.filename, savedSeconds, totalSeconds, isCompleted);
  }

  const ringFill = row.querySelector("[data-ring-fill]");
  if (ringFill) {
    ringFill.style.strokeDashoffset = String(offset);
  }

  const ringLabel = row.querySelector("[data-ring-label]");
  if (ringLabel) {
    ringLabel.textContent = `${percent}%`;
  }

  if (index === currentTrackIndex) {
    updatePlayerResetVisibility();
  }
}

function setMessage(text, durationMs = 5000) {
  message.textContent = text;
  window.clearTimeout(messageTimeout);
  if (text) {
    messageTimeout = window.setTimeout(() => {
      message.textContent = "";
    }, durationMs);
  }
}

function setPlaybackState(playing) {
  isPlaying = playing;
  player.classList.toggle("is-playing", playing);
  playButton.setAttribute("aria-label", playing ? "إيقاف مؤقت" : "تشغيل");
  playButton.title = playing ? "إيقاف مؤقت" : "تشغيل";

  list.querySelectorAll(".row-play").forEach((button) => {
    const row = button.closest(".track-row");
    if (!row) return;
    const index = Number(row.dataset.trackIndex);
    const isCurrentTrackPlaying = index === currentTrackIndex && playing;
    const title = tracks[index]?.title ?? "الدرس";
    button.classList.toggle("is-playing", isCurrentTrackPlaying);
    button.setAttribute("aria-label", `${isCurrentTrackPlaying ? "إيقاف مؤقت لـ" : "تشغيل"} ${title}`);
    button.title = isCurrentTrackPlaying ? "إيقاف مؤقت للدرس" : "تشغيل الدرس";
  });
}

function handlePlaybackError() {
  setPlaybackState(false);
  const currentTrack = currentTrackIndex >= 0 ? tracks[currentTrackIndex] : null;
  if (!navigator.onLine && currentTrack && !downloadedMeta.has(currentTrack.filename)) {
    setMessage("هذا الدرس غير منزّل. يمكنك تشغيل الدروس الموجودة في «التنزيلات» دون إنترنت.", 7000);
    return;
  }
  const errorCode = audio.error?.code;
  const errorMessages = {
    1: "تمت مقاطعة تشغيل الصوت.",
    2: "تعذر الوصول إلى خادم الصوت. تحقّق من اتصالك وحاول مرة أخرى.",
    3: "تعذر فك تشفير هذا الملف الصوتي.",
    4: "هذا الدرس غير متاح عبر رابط الصوت الحالي.",
  };
  setMessage(errorMessages[errorCode] ?? "تعذر بدء تشغيل الصوت. يرجى المحاولة مرة أخرى.");
}

function updatePlayerFavorite() {
  const track = tracks[currentTrackIndex];
  const isFavorite = track ? favorites.has(track.filename) : false;
  playerFavorite.classList.toggle("is-favorite", isFavorite);
  playerFavorite.setAttribute("aria-label", isFavorite ? "إزالة من المفضلة" : "إضافة إلى المفضلة");
  playerFavorite.title = isFavorite ? "إزالة من المفضلة" : "إضافة إلى المفضلة";
}

function escapeHTML(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildSummaryHTML(track) {
  const summary = LESSON_SUMMARIES[track.filename];
  if (!summary) {
    return `
      <div class="summary-header">
        <div class="summary-kicker">عن الدرس</div>
        <h3 class="summary-full-title">${escapeHTML(track.title)}</h3>
      </div>`;
  }

  const sectionsHTML = (summary.sections ?? [])
    .map((section) => {
      const itemsHTML = (section.items ?? [])
        .map((item) => {
          const subitemsHTML = item.subitems?.length
            ? `<ul class="summary-subpoints">${item.subitems
                .map((sub) => `<li>${escapeHTML(sub)}</li>`)
                .join("")}</ul>`
            : "";
          return `
            <li>
              <span class="summary-point-label">${escapeHTML(item.label)}:</span>
              <span>${escapeHTML(item.text)}</span>
              ${subitemsHTML}
            </li>`;
        })
        .join("");

      return `
        <div class="summary-section">
          <h4 class="summary-section-title">${escapeHTML(section.title)}</h4>
          <ul class="summary-points">${itemsHTML}</ul>
        </div>`;
    })
    .join("");

  const closingHTML = summary.closing
    ? `<p class="summary-closing">${escapeHTML(summary.closing)}</p>`
    : "";

  return `
    <div class="summary-header">
      <div class="summary-kicker">عن الدرس <span aria-hidden="true">·</span> ${escapeHTML(summary.lessonLabel)}</div>
      <h3 class="summary-full-title">${escapeHTML(summary.fullTitle)}</h3>
    </div>
    <p class="summary-intro">${escapeHTML(summary.intro)}</p>
    <div class="summary-sections">${sectionsHTML}</div>
    ${closingHTML}`;
}

function toggleLessonSummary(index) {
  const track = tracks[index];
  if (!track) return;

  const isExpanding = !expandedTracks.has(track.filename);
  if (isExpanding) expandedTracks.add(track.filename);
  else expandedTracks.delete(track.filename);

  const row = list.querySelector(`.track-row[data-track-index="${index}"]`);
  if (!row) return;

  row.classList.toggle("is-expanded", isExpanding);
  const toggleBtn = row.querySelector("button[data-action='summary']");
  if (toggleBtn) {
    toggleBtn.setAttribute("aria-expanded", String(isExpanding));
  }
  const panel = row.querySelector(".lesson-summary-panel");
  if (panel) {
    panel.hidden = !isExpanding;
  }
}

function formatTrackCountArabic(count) {
  if (count === 0) return "0 دروس";
  if (count === 1) return "درس واحد";
  if (count === 2) return "درسان";
  if (count <= 10) return `${count} دروس`;
  return `${count} درساً`;
}

function getVisibleTracks() {
  const query = search.value.trim().toLowerCase();
  return tracks
    .map((track, index) => ({ ...track, index }))
    .filter(({ title, number, filename }) => {
      const summary = LESSON_SUMMARIES[filename];
      const searchable = `${number} ${title} ${summary?.fullTitle ?? ""}`.toLowerCase();
      if (!searchable.includes(query)) return false;
      if (activeView === "favorites") return favorites.has(filename);
      if (activeView === "downloads") {
        return downloadedMeta.has(filename) || activeDownloads.has(filename) || queuedDownloads.has(filename);
      }
      return true;
    });
}

function updateBatchBarUI() {
  const ongoingCount = activeDownloads.size + queuedDownloads.size;
  const hasOngoing = ongoingCount > 0;
  const visibleTracks = getVisibleTracks();

  if (batchModeBtn) {
    batchModeBtn.classList.toggle("is-active", isSelectionMode);
    batchModeBtn.setAttribute("aria-expanded", String(isSelectionMode));
  }
  list?.classList.toggle("is-selection-mode", isSelectionMode);

  if (!batchDownloadBar) return;
  const shouldShowBar = isSelectionMode || hasOngoing;
  batchDownloadBar.hidden = !shouldShowBar;
  if (!shouldShowBar) return;

  const selectedFilenames = [...selectedTracks];
  const downloadableCount = selectedFilenames.filter(
    (filename) => !downloadedMeta.has(filename) && !activeDownloads.has(filename) && !queuedDownloads.has(filename)
  ).length;
  const selectedDownloadedCount = selectedFilenames.filter((filename) => downloadedMeta.has(filename)).length;
  const allVisibleSelected = visibleTracks.length > 0 && visibleTracks.every((track) => selectedTracks.has(track.filename));

  if (batchSelectAllBtn) {
    batchSelectAllBtn.hidden = !isSelectionMode || visibleTracks.length === 0;
    batchSelectAllBtn.textContent = allVisibleSelected ? "إلغاء تحديد الكل" : "تحديد الكل";
  }

  if (batchDownloadBtn) {
    batchDownloadBtn.hidden = !isSelectionMode;
    batchDownloadBtn.disabled = downloadableCount === 0;
  }
  if (batchDownloadBtnLabel) {
    batchDownloadBtnLabel.textContent = downloadableCount > 0 ? `تنزيل المحدد (${downloadableCount})` : "تنزيل المحدد";
  }

  if (batchDeleteBtn) {
    batchDeleteBtn.hidden = !isSelectionMode || selectedDownloadedCount === 0;
    batchDeleteBtn.textContent = `حذف المحدد (${selectedDownloadedCount})`;
  }

  if (batchCancelDownloadsBtn) {
    batchCancelDownloadsBtn.hidden = !hasOngoing;
  }

  if (batchCloseBtn) {
    batchCloseBtn.hidden = !isSelectionMode;
  }

  if (batchSelectionInfo) {
    if (!isSelectionMode && hasOngoing) {
      batchSelectionInfo.textContent = `جارٍ تنزيل ${formatTrackCountArabic(ongoingCount)} متبقية...`;
    } else if (selectedTracks.size === 0) {
      batchSelectionInfo.textContent = hasOngoing
        ? `جارٍ تنزيل ${formatTrackCountArabic(ongoingCount)} · اختر دروساً إضافية`
        : "اختر الدروس التي تريد تنزيلها أو اضغط تحديد الكل";
    } else {
      const baseText = `تم تحديد ${formatTrackCountArabic(selectedTracks.size)}`;
      const parts = [baseText];
      if (selectedDownloadedCount > 0) {
        parts.push(`${selectedDownloadedCount} منزّل مسبقاً`);
      }
      if (hasOngoing) {
        parts.push(`جارٍ تنزيل ${ongoingCount}`);
      }
      batchSelectionInfo.textContent = parts.join(" · ");
    }
  }
}

function toggleTrackSelection(index) {
  const track = tracks[index];
  if (!track) return;

  const isSelected = !selectedTracks.has(track.filename);
  if (isSelected) selectedTracks.add(track.filename);
  else selectedTracks.delete(track.filename);

  const row = list.querySelector(`.track-row[data-track-index="${index}"]`);
  if (row) {
    row.classList.toggle("is-selected", isSelected);
    const selectBtn = row.querySelector("button[data-action='select']");
    if (selectBtn) {
      selectBtn.setAttribute("aria-checked", String(isSelected));
    }
  }
  updateBatchBarUI();
}

function setSelectionMode(enabled) {
  isSelectionMode = enabled;
  if (!enabled) {
    selectedTracks.clear();
  }
  renderTracks();
}

function renderTracks() {
  const query = search.value.trim().toLowerCase();
  const visibleTracks = getVisibleTracks();

  list.classList.toggle("is-selection-mode", isSelectionMode);

  list.replaceChildren(
    ...visibleTracks.map((track) => {
      const row = document.createElement("li");
      const savedSeconds = getTrackProgress(track.filename);
      const totalSeconds = getTrackDuration(track.filename);
      const isCompleted = completedTracks.has(track.filename);
      const hasProgress = savedSeconds > 0;
      const percent = getTrackRingPercent(track.filename);
      const offset = RING_CIRCUMFERENCE * (1 - percent / 100);
      const isFav = favorites.has(track.filename);
      const isDownloaded = downloadedMeta.has(track.filename);
      const activeDl = activeDownloads.get(track.filename);
      const isDownloading = Boolean(activeDl);
      const isQueued = !isDownloading && queuedDownloads.has(track.filename);
      const isSelected = isSelectionMode && selectedTracks.has(track.filename);
      const downloadPercentText = isDownloading
        ? activeDl.percent != null
          ? `${activeDl.percent}%`
          : "..."
        : isQueued
          ? "انتظار"
          : "";
      const downloadAriaLabel = isDownloading
        ? `إلغاء تنزيل ${track.title} (${downloadPercentText})`
        : isQueued
          ? `إزالة ${track.title} من قائمة التنزيل`
          : isDownloaded
            ? `حذف ${track.title} من التنزيلات`
            : `تنزيل ${track.title} للاستماع دون إنترنت`;
      const downloadTitle = isDownloading
        ? "إلغاء التنزيل"
        : isQueued
          ? "في الانتظار — اضغط للإلغاء"
          : isDownloaded
            ? "محفوظ دون إنترنت — اضغط للحذف"
            : "تنزيل للاستماع دون إنترنت";
      const isExpanded = expandedTracks.has(track.filename);
      const trackIsPlaying = track.index === currentTrackIndex && isPlaying;
      const summaryId = `lesson-summary-${track.index}`;

      row.className = `track-row${track.index === currentTrackIndex ? " current" : ""}${hasProgress ? " has-progress" : ""}${isCompleted ? " is-completed" : ""}${isDownloaded ? " is-downloaded" : ""}${isDownloading ? " is-downloading" : ""}${isQueued ? " is-queued" : ""}${isSelected ? " is-selected" : ""}${isExpanded ? " is-expanded" : ""}`;
      row.tabIndex = 0;
      row.setAttribute("aria-label", isSelectionMode ? `تحديد ${track.title}` : `تشغيل ${track.title}`);
      row.dataset.trackIndex = String(track.index);

      row.innerHTML = `
        <div class="track-row-main">
          <div class="track-dune-bg" aria-hidden="true">
            <svg viewBox="0 0 240 80" preserveAspectRatio="none">
              <path class="track-dune-shape" d="M74 0 C 52 16, 86 30, 62 50 C 44 65, 68 74, 56 80 L 240 80 L 240 0 Z" />
              <path class="track-dune-ridge" d="M116 0 C 98 20, 134 36, 108 58 C 94 70, 114 76, 106 80 L 122 80 C 132 72, 112 64, 128 48 C 148 28, 118 14, 132 0 Z" />
            </svg>
          </div>
          <div class="track-name-cell">
            <button
              class="row-select-btn"
              type="button"
              role="checkbox"
              data-action="select"
              aria-checked="${isSelected}"
              aria-label="تحديد ${escapeHTML(track.title)}"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 13 4 4L19 7" /></svg>
            </button>
            <div class="cover-art" aria-hidden="true"><span>${track.number}</span></div>
            <div class="track-title-group">
              <div class="track-title" dir="auto">${escapeHTML(track.title)}</div>
              <div class="track-progress-row">
                <span class="track-progress-meta" data-progress-meta>${escapeHTML(formatTrackSubMeta(track.filename, savedSeconds, totalSeconds, isCompleted))}</span>
                <button class="row-reset" type="button" data-action="reset" aria-label="إعادة تعيين تقدم ${escapeHTML(track.title)}" title="إعادة التعيين إلى 0%">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
                </button>
              </div>
            </div>
          </div>
          <span class="track-actions">
            <button
              class="lesson-toggle"
              type="button"
              data-action="summary"
              aria-expanded="${isExpanded}"
              aria-controls="${summaryId}"
              title="عن الدرس"
            >
              <span dir="rtl" lang="ar">عن الدرس</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
            <button
              class="row-download${isDownloaded ? " is-downloaded" : ""}${isDownloading ? " is-downloading" : ""}${isQueued ? " is-queued" : ""}"
              type="button"
              data-action="download"
              aria-label="${escapeHTML(downloadAriaLabel)}"
              title="${escapeHTML(downloadTitle)}"
            >
              <svg class="download-arrow-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0 4-4m-4 4-4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></svg>
              <svg class="download-check-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 13 4 4L19 7" /></svg>
              <span class="download-percent-label" data-download-label>${escapeHTML(downloadPercentText)}</span>
            </button>
            <button class="icon-button${isFav ? " is-favorite" : ""}" type="button" data-action="favorite" aria-label="${isFav ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}" title="${isFav ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.1-8.8 10-8.8 10s-8.8-4.9-8.8-10a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z" /></svg>
            </button>
            <div class="progress-ring" aria-label="تم الاستماع إلى ${percent}%">
              <svg viewBox="0 0 40 40" aria-hidden="true">
                <circle class="progress-ring-bg" cx="20" cy="20" r="${RING_RADIUS}" />
                <circle
                  class="progress-ring-fill"
                  data-ring-fill
                  cx="20"
                  cy="20"
                  r="${RING_RADIUS}"
                  stroke-dasharray="${RING_CIRCUMFERENCE}"
                  stroke-dashoffset="${offset}"
                />
              </svg>
              <span class="progress-ring-label" data-ring-label>${percent}%</span>
            </div>
            <button class="row-play${trackIsPlaying ? " is-playing" : ""}" type="button" data-action="play" aria-label="${trackIsPlaying ? "إيقاف مؤقت لـ" : "تشغيل"} ${escapeHTML(track.title)}" title="${trackIsPlaying ? "إيقاف مؤقت للدرس" : "تشغيل الدرس"}">
              <svg class="play-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7V5Z" /></svg>
              <svg class="pause-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h3v14H8zM15 5h3v14h-3z" /></svg>
            </button>
          </span>
        </div>
        <div class="lesson-summary-panel" id="${summaryId}" dir="rtl" lang="ar" ${isExpanded ? "" : "hidden"}>
          ${buildSummaryHTML(track)}
        </div>`;
      return row;
    })
  );

  if (visibleTracks.length === 0) {
    if (activeView === "downloads" && !query) {
      emptyState.textContent = "لا توجد دروس منزّلة بعد. اضغط على زر التنزيل بجانب أي درس لحفظه والاستماع إليه دون إنترنت.";
    } else if (activeView === "favorites" && !query) {
      emptyState.textContent = "لا توجد دروس في المفضلة بعد.";
    } else {
      emptyState.textContent = "لا توجد دروس مطابقة لبحثك.";
    }
    emptyState.hidden = false;
  } else {
    emptyState.hidden = true;
  }

  const trackTotalEl = document.querySelector("#track-total");
  if (trackTotalEl) trackTotalEl.textContent = String(visibleTracks.length).padStart(2, "0");
  updateNavCountsUI();
  updateBatchBarUI();
}

function restorePendingPosition() {
  if (pendingRestoreTime == null || currentTrackIndex < 0) return;
  if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;

  const targetTime = Math.min(Math.max(0, pendingRestoreTime), Math.max(0, audio.duration - 0.5));
  pendingRestoreTime = null;

  isRestoringSeek = true;
  window.clearTimeout(restoreSeekTimer);
  restoreSeekTimer = window.setTimeout(() => {
    isRestoringSeek = false;
  }, 800);

  audio.currentTime = targetTime;
  updateTimelineUI(targetTime, audio.duration);
}

async function fetchAudioBlobWithProgress(filename, signal, onProgress) {
  const proxyUrl = `/api/audio?file=${encodeURIComponent(filename)}`;
  const directUrl = new URL(filename, AUDIO_BASE).href;

  let response;
  try {
    response = await fetch(proxyUrl, { signal });
    if (!response.ok) {
      throw new Error(`Proxy HTTP ${response.status}`);
    }
  } catch (proxyError) {
    if (proxyError?.name === "AbortError") throw proxyError;
    response = await fetch(directUrl, { signal });
    if (!response.ok) {
      throw new Error(`Audio HTTP ${response.status}`);
    }
  }

  const contentType = response.headers.get("content-type") || "audio/mpeg";
  const contentLengthHeader = response.headers.get("content-length");
  const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;

  if (!response.body) {
    const blob = await response.blob();
    onProgress(100);
    return blob;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let loadedBytes = 0;
  let lastReportAt = 0;
  let lastPercent = -1;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loadedBytes += value.byteLength;

    const now = Date.now();
    if (totalBytes > 0) {
      const percent = Math.min(99, Math.round((loadedBytes / totalBytes) * 100));
      if (percent !== lastPercent && (now - lastReportAt >= 120 || percent >= 99)) {
        lastPercent = percent;
        lastReportAt = now;
        onProgress(percent);
      }
    } else if (now - lastReportAt >= 200) {
      lastReportAt = now;
      onProgress(null);
    }
  }

  onProgress(100);
  return new Blob(chunks, { type: contentType });
}

async function downloadTrackByIndex(index, { silent = false } = {}) {
  const track = tracks[index];
  if (!track) return false;

  if (!isIndexedDBSupported()) {
    if (!silent) setMessage("هذا المتصفح لا يدعم حفظ الصوتيات محلياً.");
    return false;
  }
  if (!navigator.onLine) {
    if (!silent) setMessage("يلزم الاتصال بالإنترنت لتنزيل هذا الدرس.", 3500);
    return false;
  }
  if (downloadedMeta.has(track.filename)) {
    return true;
  }
  if (activeDownloads.has(track.filename)) {
    return false;
  }

  const controller = new AbortController();
  activeDownloads.set(track.filename, { percent: 0, controller });
  if (activeView === "downloads") renderTracks();
  else {
    updateTrackDownloadUI(index);
    updateBatchBarUI();
  }

  try {
    const blob = await fetchAudioBlobWithProgress(track.filename, controller.signal, (percent) => {
      const entry = activeDownloads.get(track.filename);
      if (!entry) return;
      entry.percent = percent;
      updateTrackDownloadUI(index);
    });

    const meta = await saveDownloadedAudio(track.filename, blob);
    activeDownloads.delete(track.filename);
    downloadedMeta.set(track.filename, meta);
    updateNavCountsUI();

    if (activeView === "downloads") renderTracks();
    else {
      updateTrackDownloadUI(index);
      updateBatchBarUI();
    }

    if (index === currentTrackIndex) {
      playerCollection.textContent = "محفوظ للاستماع دون إنترنت · سلسلة السيرة النبوية الصوتية";
    }
    if (!silent) {
      setMessage("تم حفظ الدرس للاستماع دون إنترنت.", 4000);
    }
    return true;
  } catch (error) {
    activeDownloads.delete(track.filename);
    if (activeView === "downloads") renderTracks();
    else {
      updateTrackDownloadUI(index);
      updateBatchBarUI();
    }

    if (!silent) {
      if (error?.name === "AbortError") {
        setMessage("تم إلغاء التنزيل.", 2500);
      } else if (error?.name === "QuotaExceededError") {
        setMessage("مساحة التخزين في المتصفح غير كافية لتنزيل هذا الدرس.");
      } else {
        setMessage("تعذر تنزيل الدرس. تحقّق من الاتصال وحاول مرة أخرى.");
      }
    } else if (error?.name === "QuotaExceededError") {
      setMessage("مساحة التخزين في المتصفح غير كافية لإكمال تنزيل جميع الدروس.");
    }
    return false;
  }
}

async function downloadOrRemoveTrack(index) {
  const track = tracks[index];
  if (!track) return;

  if (!isIndexedDBSupported()) {
    setMessage("هذا المتصفح لا يدعم حفظ الصوتيات محلياً.");
    return;
  }

  if (activeDownloads.has(track.filename)) {
    activeDownloads.get(track.filename).controller.abort();
    return;
  }

  if (queuedDownloads.has(track.filename)) {
    queuedDownloads.delete(track.filename);
    batchQueue = batchQueue.filter((item) => item !== track.filename);
    if (activeView === "downloads") renderTracks();
    else {
      updateTrackDownloadUI(index);
      updateBatchBarUI();
    }
    setMessage("تمت إزالة الدرس من قائمة الانتظار.", 2500);
    return;
  }

  if (downloadedMeta.has(track.filename)) {
    try {
      await deleteDownloadedAudio(track.filename);
      downloadedMeta.delete(track.filename);
      updateNavCountsUI();
      if (activeView === "downloads") {
        renderTracks();
      } else {
        updateTrackDownloadUI(index);
        updateBatchBarUI();
      }
      if (index === currentTrackIndex) {
        playerCollection.textContent = "سلسلة السيرة النبوية الصوتية";
      }
      setMessage("تم حذف الدرس من التنزيلات.", 3000);
    } catch {
      setMessage("تعذر حذف الملف من التخزين المحلي.");
    }
    return;
  }

  await downloadTrackByIndex(index, { silent: false });
}

async function runBatchWorker() {
  activeBatchWorkers += 1;
  try {
    while (batchQueue.length > 0 && !batchCanceled) {
      const filename = batchQueue.shift();
      if (!filename) continue;
      queuedDownloads.delete(filename);
      const index = trackIndexByFilename.get(filename);
      if (index === undefined) continue;

      if (downloadedMeta.has(filename)) continue;
      const ok = await downloadTrackByIndex(index, { silent: true });
      if (ok) {
        batchSucceededCount += 1;
      } else if (!batchCanceled) {
        batchFailedCount += 1;
      }
    }
  } finally {
    activeBatchWorkers -= 1;
    if (activeBatchWorkers === 0) {
      queuedDownloads.clear();
      batchQueue = [];
      if (activeView === "downloads") renderTracks();
      else updateBatchBarUI();

      if (batchCanceled) {
        setMessage("تم إيقاف التنزيل المتعدد.", 3500);
      } else if (batchSucceededCount > 0 && batchFailedCount === 0) {
        setMessage(`تم حفظ ${formatTrackCountArabic(batchSucceededCount)} للاستماع دون إنترنت.`, 4500);
      } else if (batchSucceededCount > 0 && batchFailedCount > 0) {
        setMessage(`تم حفظ ${formatTrackCountArabic(batchSucceededCount)} وتعذر تنزيل ${batchFailedCount}.`, 5000);
      } else if (batchFailedCount > 0) {
        setMessage("تعذر تنزيل الدروس المحددة. تحقّق من الاتصال وحاول مرة أخرى.", 4500);
      }
    }
  }
}

function startBatchDownloadSelected() {
  if (!isIndexedDBSupported()) {
    setMessage("هذا المتصفح لا يدعم حفظ الصوتيات محلياً.");
    return;
  }
  if (!navigator.onLine) {
    setMessage("يلزم الاتصال بالإنترنت لتنزيل الدروس.", 3500);
    return;
  }

  const orderedSelected = tracks
    .map((t) => t.filename)
    .filter(
      (filename) =>
        selectedTracks.has(filename) &&
        !downloadedMeta.has(filename) &&
        !activeDownloads.has(filename) &&
        !queuedDownloads.has(filename)
    );

  if (orderedSelected.length === 0) {
    setMessage("كل الدروس المحددة منزّلة أو قيد التنزيل بالفعل.", 3000);
    return;
  }

  if (activeBatchWorkers === 0 && activeDownloads.size === 0) {
    batchSucceededCount = 0;
    batchFailedCount = 0;
    batchCanceled = false;
  }

  for (const filename of orderedSelected) {
    queuedDownloads.add(filename);
    batchQueue.push(filename);
  }

  isSelectionMode = false;
  selectedTracks.clear();
  renderTracks();

  const workersNeeded = Math.min(BATCH_CONCURRENCY - activeBatchWorkers, batchQueue.length);
  for (let i = 0; i < workersNeeded; i += 1) {
    runBatchWorker();
  }
}

function cancelAllDownloads() {
  batchCanceled = true;
  batchQueue = [];
  const canceledQueued = [...queuedDownloads];
  queuedDownloads.clear();

  for (const filename of canceledQueued) {
    const idx = trackIndexByFilename.get(filename);
    if (idx !== undefined) updateTrackDownloadUI(idx);
  }

  for (const entry of activeDownloads.values()) {
    entry.controller.abort();
  }
  updateBatchBarUI();
  if (activeBatchWorkers === 0) {
    setMessage("تم إيقاف التنزيل.", 3000);
  }
}

async function deleteSelectedDownloads() {
  const targets = [...selectedTracks].filter((filename) => downloadedMeta.has(filename));
  if (targets.length === 0) return;

  let removedCount = 0;
  for (const filename of targets) {
    try {
      await deleteDownloadedAudio(filename);
      downloadedMeta.delete(filename);
      selectedTracks.delete(filename);
      removedCount += 1;
      const idx = trackIndexByFilename.get(filename);
      if (idx === currentTrackIndex) {
        playerCollection.textContent = "سلسلة السيرة النبوية الصوتية";
      }
    } catch {
      // Ignore individual deletion failure and continue.
    }
  }

  updateNavCountsUI();
  renderTracks();
  if (removedCount > 0) {
    setMessage(`تم حذف ${formatTrackCountArabic(removedCount)} من التنزيلات.`, 3500);
  }
}

async function selectTrack(index, autoplay = true) {
  const track = tracks[index];
  if (!track) return;

  if (index === currentTrackIndex && audio.src && (navigator.onLine || activeAudioObjectUrl || downloadedMeta.has(track.filename))) {
    if (autoplay && audio.paused) {
      audio.play().then(() => {
        setPlaybackState(true);
      }).catch(handlePlaybackError);
    }
    return;
  }

  commitCurrentTrackProgress();
  const previousIndex = currentTrackIndex;
  const loadToken = ++trackLoadToken;

  isTransitioningTrack = true;
  if (!audio.paused) {
    audio.pause();
  }

  currentTrackIndex = index;
  writeStorageString(LAST_TRACK_STORAGE_KEY, track.filename);

  const savedSeconds = getTrackProgress(track.filename);
  const cachedDuration = getTrackDuration(track.filename);
  pendingRestoreTime = savedSeconds > 0 ? savedSeconds : null;
  lastPersistedAt = 0;

  buildWaveformBars(track.filename);
  setPlaybackState(false);
  player?.classList.add("has-track");
  if (playerTrackNumber) {
    playerTrackNumber.textContent = String(track.number);
  }
  playerTitle.textContent = track.title;
  playerCollection.textContent = downloadedMeta.has(track.filename)
    ? "محفوظ للاستماع دون إنترنت · سلسلة السيرة النبوية الصوتية"
    : "سلسلة السيرة النبوية الصوتية";
  updateTimelineUI(savedSeconds, cachedDuration);
  updatePlayerFavorite();
  renderTracks();

  if (previousIndex >= 0) {
    updateTrackRowProgressUI(previousIndex);
  }
  setMessage("");

  let loadedFromOffline = false;
  if (downloadedMeta.has(track.filename)) {
    const blob = await getDownloadedAudioBlob(track.filename);
    if (loadToken !== trackLoadToken) return;
    if (blob) {
      const prevUrl = activeAudioObjectUrl;
      const nextUrl = URL.createObjectURL(blob);
      activeAudioObjectUrl = nextUrl;
      audio.src = nextUrl;
      if (prevUrl) URL.revokeObjectURL(prevUrl);
      loadedFromOffline = true;
    } else {
      downloadedMeta.delete(track.filename);
      deleteDownloadedAudio(track.filename).catch(() => {});
      updateNavCountsUI();
      updateTrackDownloadUI(index);
    }
  }

  if (!loadedFromOffline) {
    const prevUrl = activeAudioObjectUrl;
    activeAudioObjectUrl = null;
    if (!navigator.onLine) {
      audio.removeAttribute("src");
      audio.load();
      if (prevUrl) URL.revokeObjectURL(prevUrl);
      isTransitioningTrack = false;
      playerCollection.textContent = "غير متاح دون إنترنت · سلسلة السيرة النبوية الصوتية";
      if (autoplay) {
        setMessage("هذا الدرس غير منزّل. يمكنك تشغيل الدروس الموجودة في «التنزيلات» دون إنترنت.", 7000);
      }
      return;
    }
    audio.src = new URL(track.filename, AUDIO_BASE).href;
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    playerCollection.textContent = "سلسلة السيرة النبوية الصوتية";
  }

  isTransitioningTrack = false;

  if (autoplay) {
    audio.play().then(() => {
      setPlaybackState(true);
    }).catch(handlePlaybackError);
  }
}

function resetTrackProgress(index) {
  const track = tracks[index];
  if (!track) return;

  clearTrackProgress(track.filename, true);
  if (index === currentTrackIndex) {
    pendingRestoreTime = null;
    if (audio.readyState >= 1) {
      audio.currentTime = 0;
    }
    const duration = Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration
      : getTrackDuration(track.filename);
    updateTimelineUI(0, duration);
  }

  updateTrackRowProgressUI(index);
  setMessage("تمت إعادة تعيين تقدم الدرس إلى 0%.", 3000);
}

function toggleFavorite(index) {
  const track = tracks[index];
  if (!track) return;

  if (favorites.has(track.filename)) favorites.delete(track.filename);
  else favorites.add(track.filename);

  writeStorageJSON(FAVORITES_STORAGE_KEY, [...favorites]);
  if (index === currentTrackIndex) updatePlayerFavorite();
  renderTracks();
}

function togglePlayback() {
  if (currentTrackIndex < 0) {
    selectTrack(0, true);
    return;
  }
  if (audio.paused) {
    if (!audio.src) {
      selectTrack(currentTrackIndex, true);
      return;
    }
    audio.play().then(() => {
      setPlaybackState(true);
    }).catch(handlePlaybackError);
  } else {
    audio.pause();
    setPlaybackState(false);
  }
}

function changeTrack(direction) {
  let candidateIndices = tracks.map((_, idx) => idx);
  if (activeView === "downloads" || !navigator.onLine) {
    const offlineIndices = candidateIndices.filter((idx) => downloadedMeta.has(tracks[idx].filename));
    if (offlineIndices.length > 0) {
      candidateIndices = offlineIndices;
    }
  } else if (activeView === "favorites") {
    const favIndices = candidateIndices.filter((idx) => favorites.has(tracks[idx].filename));
    if (favIndices.length > 0) {
      candidateIndices = favIndices;
    }
  }

  const pos = candidateIndices.indexOf(currentTrackIndex);
  const nextIndex = pos < 0
    ? candidateIndices[0]
    : candidateIndices[(pos + direction + candidateIndices.length) % candidateIndices.length];
  selectTrack(nextIndex, true);
}

function showView(view) {
  activeView = view;
  isSelectionMode = false;
  selectedTracks.clear();
  listenNav?.classList.toggle("active", view === "listen");
  favoritesNav?.classList.toggle("active", view === "favorites");
  downloadsNav?.classList.toggle("active", view === "downloads");

  const labels = {
    listen: { crumb: "الاستماع", heading: "دروس السيرة النبوية" },
    favorites: { crumb: "المفضلة", heading: "الدروس المفضلة" },
    downloads: { crumb: "التنزيلات", heading: "التنزيلات" },
  };
  const info = labels[view] ?? labels.listen;
  if (breadcrumbView) breadcrumbView.textContent = info.crumb;
  if (playlistHeadingText) {
    playlistHeadingText.textContent = info.heading;
  }
  search.value = "";
  renderTracks();
}

let seekFeedbackTimer = 0;
let seekFeedbackHideTimer = 0;
let seekFeedbackAccumulated = 0;
let seekFeedbackDirection = 0;

function formatSeekFeedbackSeconds(totalSeconds) {
  const absSeconds = Math.abs(totalSeconds);
  return absSeconds === 10 ? "10 ثوانٍ" : `${absSeconds} ثانية`;
}

function showSeekFeedback(deltaSeconds) {
  if (!seekFeedback || !seekFeedbackText) return;
  const direction = deltaSeconds >= 0 ? 1 : -1;

  if (seekFeedbackTimer && seekFeedbackDirection === direction) {
    seekFeedbackAccumulated += Math.abs(deltaSeconds);
  } else {
    seekFeedbackAccumulated = Math.abs(deltaSeconds);
  }
  seekFeedbackDirection = direction;

  window.clearTimeout(seekFeedbackTimer);
  window.clearTimeout(seekFeedbackHideTimer);

  seekFeedback.hidden = false;
  seekFeedback.classList.remove("is-backward", "is-forward", "is-visible");
  seekFeedback.classList.add(direction > 0 ? "is-forward" : "is-backward");
  seekFeedbackText.textContent = formatSeekFeedbackSeconds(seekFeedbackAccumulated);

  void seekFeedback.offsetWidth;
  seekFeedback.classList.add("is-visible");

  seekFeedbackTimer = window.setTimeout(() => {
    seekFeedbackTimer = 0;
    seekFeedbackAccumulated = 0;
    seekFeedback.classList.remove("is-visible");
    seekFeedbackHideTimer = window.setTimeout(() => {
      if (!seekFeedback.classList.contains("is-visible")) {
        seekFeedback.hidden = true;
      }
    }, 180);
  }, 950);
}

function skipBySeconds(deltaSeconds) {
  if (currentTrackIndex < 0) return;
  const track = tracks[currentTrackIndex];
  if (!track) return;

  const hasLoadedDuration = Number.isFinite(audio.duration) && audio.duration > 0;
  const totalDuration = hasLoadedDuration ? audio.duration : getTrackDuration(track.filename);
  const currentPos = audio.readyState >= 1 ? audio.currentTime : (pendingRestoreTime ?? getTrackProgress(track.filename));
  const maxTime = totalDuration > 0 ? totalDuration : Number.MAX_SAFE_INTEGER;
  const nextTime = Math.min(maxTime, Math.max(0, currentPos + deltaSeconds));

  if (audio.readyState >= 1) {
    pendingRestoreTime = null;
    audio.currentTime = nextTime;
  } else {
    pendingRestoreTime = nextTime;
  }

  updateTimelineUI(nextTime, totalDuration);
  saveTrackProgress(track.filename, nextTime);
  updateTrackRowProgressUI(currentTrackIndex);
  showSeekFeedback(deltaSeconds);
}

function seekFromWaveformClientX(clientX) {
  if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
  const rect = waveform.getBoundingClientRect();
  if (rect.width <= 0) return;

  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const newTime = ratio * audio.duration;
  pendingRestoreTime = null;
  audio.currentTime = newTime;
  updateTimelineUI(newTime, audio.duration);

  const track = tracks[currentTrackIndex];
  if (track) {
    saveTrackProgress(track.filename, newTime);
    updateTrackRowProgressUI(currentTrackIndex);
  }
}

waveform.addEventListener("pointerdown", (event) => {
  if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
  isScrubbingWaveform = true;
  waveform.setPointerCapture(event.pointerId);
  seekFromWaveformClientX(event.clientX);
});

waveform.addEventListener("pointermove", (event) => {
  if (!isScrubbingWaveform) return;
  seekFromWaveformClientX(event.clientX);
});

waveform.addEventListener("pointerup", (event) => {
  if (!isScrubbingWaveform) return;
  isScrubbingWaveform = false;
  if (waveform.hasPointerCapture(event.pointerId)) {
    waveform.releasePointerCapture(event.pointerId);
  }
});

waveform.addEventListener("pointercancel", () => {
  isScrubbingWaveform = false;
});

waveform.addEventListener("keydown", (event) => {
  if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
  let nextTime = null;
  if (event.key === "ArrowRight") nextTime = Math.min(audio.duration, audio.currentTime + 5);
  else if (event.key === "ArrowLeft") nextTime = Math.max(0, audio.currentTime - 5);
  else if (event.key === "Home") nextTime = 0;
  else if (event.key === "End") nextTime = audio.duration;

  if (nextTime == null) return;
  event.preventDefault();
  pendingRestoreTime = null;
  audio.currentTime = nextTime;
  updateTimelineUI(nextTime, audio.duration);

  const track = tracks[currentTrackIndex];
  if (track) {
    saveTrackProgress(track.filename, nextTime);
    updateTrackRowProgressUI(currentTrackIndex);
  }
});

list.addEventListener("click", (event) => {
  const row = event.target.closest(".track-row");
  if (!row) return;
  const index = Number(row.dataset.trackIndex);

  if (event.target.closest("button[data-action='select']")) {
    toggleTrackSelection(index);
    return;
  }
  if (event.target.closest("button[data-action='summary']")) {
    toggleLessonSummary(index);
    return;
  }
  if (event.target.closest(".lesson-summary-panel")) {
    return;
  }
  if (event.target.closest("button[data-action='download']")) {
    downloadOrRemoveTrack(index);
    return;
  }
  if (event.target.closest("button[data-action='reset']")) {
    resetTrackProgress(index);
    return;
  }
  if (event.target.closest("button[data-action='favorite']")) {
    toggleFavorite(index);
    return;
  }
  if (event.target.closest("button[data-action='play']")) {
    if (index === currentTrackIndex) togglePlayback();
    else selectTrack(index, true);
    return;
  }
  if (isSelectionMode) {
    toggleTrackSelection(index);
    return;
  }
  selectTrack(index, true);
});

list.addEventListener("keydown", (event) => {
  if (
    event.target.closest("button") ||
    event.target.closest(".lesson-summary-panel") ||
    (event.key !== "Enter" && event.key !== " ")
  ) {
    return;
  }
  const row = event.target.closest(".track-row");
  if (!row) return;
  event.preventDefault();
  const index = Number(row.dataset.trackIndex);
  if (isSelectionMode) {
    toggleTrackSelection(index);
  } else {
    selectTrack(index, true);
  }
});

search.addEventListener("input", renderTracks);

batchModeBtn?.addEventListener("click", () => {
  setSelectionMode(!isSelectionMode);
});
batchCloseBtn?.addEventListener("click", () => {
  setSelectionMode(false);
});
batchSelectAllBtn?.addEventListener("click", () => {
  const visibleTracks = getVisibleTracks();
  const allSelected = visibleTracks.length > 0 && visibleTracks.every((track) => selectedTracks.has(track.filename));
  if (allSelected) {
    for (const track of visibleTracks) {
      selectedTracks.delete(track.filename);
    }
  } else {
    for (const track of visibleTracks) {
      selectedTracks.add(track.filename);
    }
  }
  renderTracks();
});
batchDownloadBtn?.addEventListener("click", startBatchDownloadSelected);
batchCancelDownloadsBtn?.addEventListener("click", cancelAllDownloads);
batchDeleteBtn?.addEventListener("click", deleteSelectedDownloads);

listenNav?.addEventListener("click", (event) => {
  event.preventDefault();
  showView("listen");
});
favoritesNav?.addEventListener("click", (event) => {
  event.preventDefault();
  showView("favorites");
});
downloadsNav?.addEventListener("click", (event) => {
  event.preventDefault();
  showView("downloads");
});

playButton?.addEventListener("click", togglePlayback);
document.querySelector("#previous")?.addEventListener("click", () => changeTrack(-1));
document.querySelector("#rewind-10")?.addEventListener("click", () => skipBySeconds(-10));
document.querySelector("#forward-10")?.addEventListener("click", () => skipBySeconds(10));
document.querySelector("#next")?.addEventListener("click", () => changeTrack(1));
playerFavorite?.addEventListener("click", () => {
  if (currentTrackIndex >= 0) toggleFavorite(currentTrackIndex);
});
playerResetButton?.addEventListener("click", () => {
  if (currentTrackIndex >= 0) resetTrackProgress(currentTrackIndex);
});

audio.addEventListener("loadedmetadata", () => {
  const track = tracks[currentTrackIndex];
  if (track && Number.isFinite(audio.duration) && audio.duration > 0) {
    saveTrackDuration(track.filename, audio.duration);
    durationLabel.textContent = formatTime(audio.duration);
    restorePendingPosition();
    updateTrackRowProgressUI(currentTrackIndex);
  }
});

audio.addEventListener("canplay", () => {
  restorePendingPosition();
});

audio.addEventListener("seeked", () => {
  isRestoringSeek = false;
  window.clearTimeout(restoreSeekTimer);
  if (isTransitioningTrack || pendingRestoreTime != null || currentTrackIndex < 0) return;

  const track = tracks[currentTrackIndex];
  if (!track) return;
  saveTrackProgress(track.filename, audio.currentTime);
  updateTrackRowProgressUI(currentTrackIndex);
});

audio.addEventListener("timeupdate", () => {
  if (
    isTransitioningTrack ||
    isRestoringSeek ||
    isScrubbingWaveform ||
    pendingRestoreTime != null ||
    !Number.isFinite(audio.duration) ||
    audio.duration <= 0
  ) {
    return;
  }

  updateTimelineUI(audio.currentTime, audio.duration);

  const now = Date.now();
  if (now - lastPersistedAt >= 1500 && currentTrackIndex >= 0) {
    const track = tracks[currentTrackIndex];
    if (track) {
      lastPersistedAt = now;
      saveTrackProgress(track.filename, audio.currentTime);
      updateTrackRowProgressUI(currentTrackIndex);
    }
  }
});

audio.addEventListener("ended", () => {
  const finishedTrack = tracks[currentTrackIndex];
  if (finishedTrack) {
    markTrackCompleted(finishedTrack.filename);
    updateTrackRowProgressUI(currentTrackIndex);
  }
  changeTrack(1);
});

audio.addEventListener("error", handlePlaybackError);
audio.addEventListener("play", () => setPlaybackState(true));
audio.addEventListener("pause", () => {
  setPlaybackState(false);
  if (
    isTransitioningTrack ||
    isRestoringSeek ||
    pendingRestoreTime != null ||
    audio.ended ||
    currentTrackIndex < 0
  ) {
    return;
  }
  const track = tracks[currentTrackIndex];
  if (track && audio.readyState >= 1 && audio.currentTime > 0.5) {
    saveTrackProgress(track.filename, audio.currentTime);
    updateTrackRowProgressUI(currentTrackIndex);
  }
});

volumeInput.addEventListener("input", (event) => {
  const value = Number(event.currentTarget.value);
  audio.volume = value;
  setRangeFill(volumeInput, value * 100);
  writeStorageString(VOLUME_STORAGE_KEY, String(value));
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    commitCurrentTrackProgress();
  }
});
window.addEventListener("pagehide", commitCurrentTrackProgress);
window.addEventListener("beforeunload", commitCurrentTrackProgress);

document.addEventListener("keydown", (event) => {
  if (quietCheckModal && !quietCheckModal.hidden) {
    return;
  }
  if (event.key === "Escape" && shareModal && !shareModal.hidden) {
    closeShareModal();
    return;
  }
  if (event.key === "Escape" && !installModal.hidden) {
    installModal.hidden = true;
    return;
  }
  if (event.key === "Escape" && isSelectionMode) {
    setSelectionMode(false);
    return;
  }
  if (event.key === "/" && document.activeElement !== search && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    search.focus();
  }
});

// PWA Service Worker, In-App Install Prompt, and Offline Interface Cache
const SHELL_CACHE_NAME = "asseerah-app-shell";
const APP_BASE_URL = (import.meta.env?.BASE_URL || "/").replace(/\/?$/, "/");

async function warmOfflineShellCache() {
  if (!("caches" in window) || !navigator.onLine) return;

  const assetUrls = new Set([
    APP_BASE_URL,
    `${APP_BASE_URL}index.html`,
    `${APP_BASE_URL}manifest.webmanifest`,
    `${APP_BASE_URL}pwa-192x192.png`,
    `${APP_BASE_URL}pwa-512x512.png`,
    `${APP_BASE_URL}apple-touch-icon.png`,
    `${APP_BASE_URL}favicon-32x32.png`,
  ]);
  if (import.meta.env?.DEV) {
    assetUrls.add(`${APP_BASE_URL}styles.css`);
    assetUrls.add(`${APP_BASE_URL}app.js`);
    assetUrls.add(`${APP_BASE_URL}summaries.js`);
    assetUrls.add(`${APP_BASE_URL}audio-db.js`);
  }
  document
    .querySelectorAll('link[rel="stylesheet"], link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"], script[type="module"][src]')
    .forEach((node) => {
      const rawUrl = node.getAttribute("href") || node.getAttribute("src");
      if (!rawUrl) return;
      try {
        const resolved = new URL(rawUrl, window.location.href);
        if (resolved.origin === window.location.origin) {
          assetUrls.add(resolved.pathname + resolved.search);
        }
      } catch {
        // Ignore invalid URLs.
      }
    });

  try {
    const cache = await caches.open(SHELL_CACHE_NAME);
    await Promise.allSettled(
      [...assetUrls].map(async (url) => {
        const response = await fetch(url, { cache: "no-cache" });
        if (!response.ok) return;
        const contentType = response.headers.get("content-type") || "";
        if ((url.endsWith(".js") || url.endsWith(".css")) && contentType.includes("text/html")) {
          return;
        }
        await cache.put(url, response.clone());
      })
    );
  } catch {
    // Ignore cache warm-up errors.
  }
}

const hadSWController = "serviceWorker" in navigator && Boolean(navigator.serviceWorker.controller);

registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    warmOfflineShellCache();
    registration?.update?.().catch(() => {});
  },
});

if ("serviceWorker" in navigator) {
  if (hadSWController) {
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      try {
        const lastReload = Number(sessionStorage.getItem("asseerah_sw_reloaded_at") || "0");
        if (Date.now() - lastReload > 10000) {
          sessionStorage.setItem("asseerah_sw_reloaded_at", String(Date.now()));
          window.location.reload();
        }
      } catch {
        // Ignore sessionStorage errors.
      }
    });
  }
  navigator.serviceWorker.ready.then(() => {
    warmOfflineShellCache();
  });
}

// Clear legacy key in case fullscreen/minimal-ui previously triggered a false positive.
writeStorageString("asseerah_pwa_installed", null);

function isStandaloneMode() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true ||
    document.referrer.startsWith("android-app://")
  );
}

function isPWAInstalled() {
  return isStandaloneMode() || readStorageString(PWA_INSTALLED_STORAGE_KEY) === "1";
}

function isIOSDevice() {
  return /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
}

function removeInstallButton() {
  if (installAppBtn?.isConnected) {
    installAppBtn.remove();
  }
  topbar?.classList.remove("has-install-btn");
}

function ensureInstallButton() {
  if (!installAppBtn || !topbarRight) return;
  if (!installAppBtn.isConnected) {
    if (avatarButton && avatarButton.parentElement === topbarRight) {
      topbarRight.insertBefore(installAppBtn, avatarButton);
    } else {
      topbarRight.appendChild(installAppBtn);
    }
  }
  installAppBtn.hidden = false;
  topbar?.classList.add("has-install-btn");
}

function openInstallGuide() {
  const ios = isIOSDevice();
  installModalTitle.textContent = ios ? "التثبيت على iPhone / iPad" : "تثبيت تطبيق السيرة";
  installModalDescription.textContent = ios
    ? "احفظ تطبيق السيرة مباشرة على الشاشة الرئيسية عبر متصفح سفاري:"
    : "يمكنك تثبيت السيرة كتطبيق مستقل من خلال متصفحك:";
  const steps = ios
    ? [
        "افتح هذه الصفحة في متصفح سفاري (Safari).",
        "اضغط على زر المشاركة في شريط سفاري.",
        "مرّر للأسفل واختر «إضافة إلى الصفحة الرئيسية».",
      ]
    : [
        "افتح الصفحة في نافذة متصفح مستقلة.",
        "انقر على أيقونة التثبيت في شريط العنوان، أو افتح قائمة المتصفح (⋮).",
        "اختر «تثبيت السيرة» أو «إضافة إلى الشاشة الرئيسية».",
      ];

  installModalSteps.replaceChildren(
    ...steps.map((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      return li;
    })
  );
  installModal.hidden = false;
}

function syncInstallButtonState() {
  if (isPWAInstalled()) {
    removeInstallButton();
    return;
  }
  ensureInstallButton();
}

window.matchMedia("(display-mode: standalone)").addEventListener("change", (event) => {
  if (event.matches) {
    removeInstallButton();
  }
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  writeStorageString(PWA_INSTALLED_STORAGE_KEY, null);
  syncInstallButtonState();
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  writeStorageString(PWA_INSTALLED_STORAGE_KEY, "1");
  removeInstallButton();
  installModal.hidden = true;
  setMessage("تم تثبيت تطبيق السيرة بنجاح.", 4000);
});

installAppBtn?.addEventListener("click", async () => {
  if (deferredInstallPrompt) {
    await deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === "accepted") {
      deferredInstallPrompt = null;
      writeStorageString(PWA_INSTALLED_STORAGE_KEY, "1");
      removeInstallButton();
    }
    return;
  }
  openInstallGuide();
});

installModalClose.addEventListener("click", () => {
  installModal.hidden = true;
});
installModal.addEventListener("click", (event) => {
  if (event.target === installModal) {
    installModal.hidden = true;
  }
});

let shareCopyFeedbackTimer = 0;
let shareMessageFeedbackTimer = 0;

function getSharePayload() {
  const url = "https://mohammed-d-1427.github.io/asseerah/";
  const title = "السيرة — استمع وتأمل";
  const text = "استمع إلى سلسلة السيرة النبوية الصوتية في هدوء وسكينة مع ملخصات الدروس وإمكانية التحميل دون إنترنت:";
  return { title, text, url };
}

async function copyTextToClipboard(value) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall back to execCommand below when clipboard API is blocked.
    }
  }
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  textarea.remove();
  return copied;
}

function resetShareCopyFeedback() {
  window.clearTimeout(shareCopyFeedbackTimer);
  window.clearTimeout(shareMessageFeedbackTimer);
  shareCopyBtn?.classList.remove("is-copied");
  if (shareCopyLabel) shareCopyLabel.textContent = "نسخ الرابط";
  shareCopyMessageBtn?.classList.remove("is-copied");
  if (shareCopyMessageLabel) shareCopyMessageLabel.textContent = "نسخ مع رسالة";
}

function openShareModal() {
  if (!shareModal) return;
  const { text, url } = getSharePayload();
  const fullMessage = `${text}\n${url}`;
  if (shareLinkInput) {
    shareLinkInput.value = url;
  }
  if (shareWhatsappLink) {
    shareWhatsappLink.href = `https://wa.me/?text=${encodeURIComponent(fullMessage)}`;
  }
  if (shareTelegramLink) {
    shareTelegramLink.href = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  }
  resetShareCopyFeedback();
  shareModal.hidden = false;
}

function closeShareModal() {
  if (!shareModal) return;
  shareModal.hidden = true;
}

async function handleShareApp() {
  const payload = getSharePayload();
  if (typeof navigator.share === "function") {
    try {
      await navigator.share(payload);
      setMessage("شكراً لمشاركتك تطبيق السيرة.", 3500);
      return;
    } catch (error) {
      if (error?.name === "AbortError") {
        return;
      }
      // Fall back to the custom share modal if Web Share is unavailable or blocked.
    }
  }
  openShareModal();
}

shareAppBtn?.addEventListener("click", handleShareApp);
shareModalX?.addEventListener("click", closeShareModal);
shareModalClose?.addEventListener("click", closeShareModal);
shareModal?.addEventListener("click", (event) => {
  if (event.target === shareModal) {
    closeShareModal();
  }
});

shareCopyBtn?.addEventListener("click", async () => {
  const { url } = getSharePayload();
  const copied = await copyTextToClipboard(url);
  if (!copied) {
    shareLinkInput?.focus();
    shareLinkInput?.select();
    setMessage("حدّد الرابط وانسخه يدوياً.", 3500);
    return;
  }
  window.clearTimeout(shareCopyFeedbackTimer);
  shareCopyBtn.classList.add("is-copied");
  if (shareCopyLabel) shareCopyLabel.textContent = "تم النسخ ✓";
  shareCopyFeedbackTimer = window.setTimeout(() => {
    shareCopyBtn.classList.remove("is-copied");
    if (shareCopyLabel) shareCopyLabel.textContent = "نسخ الرابط";
  }, 2400);
});

shareCopyMessageBtn?.addEventListener("click", async () => {
  const { text, url } = getSharePayload();
  const copied = await copyTextToClipboard(`${text}\n${url}`);
  if (!copied) {
    setMessage("تعذر النسخ التلقائي، يمكنك نسخ الرابط من الأعلى.", 3500);
    return;
  }
  window.clearTimeout(shareMessageFeedbackTimer);
  shareCopyMessageBtn.classList.add("is-copied");
  if (shareCopyMessageLabel) shareCopyMessageLabel.textContent = "تم نسخ الرسالة ✓";
  shareMessageFeedbackTimer = window.setTimeout(() => {
    shareCopyMessageBtn.classList.remove("is-copied");
    if (shareCopyMessageLabel) shareCopyMessageLabel.textContent = "نسخ مع رسالة";
  }, 2400);
});

function updateOfflineBannerOffset() {
  if (!offlineBanner || offlineBanner.hidden) {
    document.documentElement.style.removeProperty("--offline-banner-height");
    return;
  }
  const height = Math.ceil(offlineBanner.getBoundingClientRect().height);
  document.documentElement.style.setProperty("--offline-banner-height", `${height}px`);
}

function syncOfflineBannerLayout() {
  if (!offlineBanner) return;
  const isOffline = !navigator.onLine;
  offlineBanner.hidden = !isOffline;
  document.body.classList.toggle("is-offline", isOffline);
  updateOfflineBannerOffset();
}

function syncOnlineStatus() {
  syncOfflineBannerLayout();
}
window.addEventListener("online", () => {
  syncOnlineStatus();
  warmOfflineShellCache();
});
window.addEventListener("offline", syncOnlineStatus);
window.addEventListener("resize", updateOfflineBannerOffset);
if (typeof ResizeObserver === "function" && offlineBanner) {
  new ResizeObserver(updateOfflineBannerOffset).observe(offlineBanner);
}
document.fonts?.ready?.then(updateOfflineBannerOffset);
syncOnlineStatus();
syncInstallButtonState();

// Initialize saved volume, waveform bars, IndexedDB offline downloads, track list, and last active track on load
async function initApp() {
  buildWaveformBars();
  const initialVolume = loadVolume();
  audio.volume = initialVolume;
  volumeInput.value = String(initialVolume);
  setRangeFill(volumeInput, initialVolume * 100);

  downloadedMeta = await getDownloadedMetaMap();

  const lastFilename = readStorageString(LAST_TRACK_STORAGE_KEY);
  const lastIndex = lastFilename ? trackIndexByFilename.get(lastFilename) : undefined;
  if (lastIndex !== undefined) {
    await selectTrack(lastIndex, false);
  } else {
    renderTracks();
  }
}

let quietTimerInterval = 0;

function startQuietCheckModal() {
  if (!quietCheckModal || !quietConfirmBtn || !quietCountdown) return;

  window.clearInterval(quietTimerInterval);
  quietCheckModal.hidden = false;
  document.body.classList.add("is-quiet-modal-open");
  if (quietModalActions) quietModalActions.hidden = false;
  if (quietExitedState) quietExitedState.hidden = true;

  let remainingSeconds = 5;
  quietConfirmBtn.disabled = true;
  quietConfirmBtn.setAttribute("aria-disabled", "true");
  quietCountdown.hidden = false;
  quietCountdown.textContent = `(${remainingSeconds} ث)`;

  quietTimerInterval = window.setInterval(() => {
    remainingSeconds -= 1;
    if (remainingSeconds <= 0) {
      window.clearInterval(quietTimerInterval);
      quietTimerInterval = 0;
      quietConfirmBtn.disabled = false;
      quietConfirmBtn.removeAttribute("aria-disabled");
      quietCountdown.hidden = true;
      quietCountdown.textContent = "";
      return;
    }
    quietCountdown.textContent = `(${remainingSeconds} ث)`;
  }, 1000);
}

quietConfirmBtn?.addEventListener("click", () => {
  if (quietConfirmBtn.disabled) return;
  window.clearInterval(quietTimerInterval);
  quietTimerInterval = 0;
  if (quietCheckModal) quietCheckModal.hidden = true;
  document.body.classList.remove("is-quiet-modal-open");
});

quietExitBtn?.addEventListener("click", () => {
  window.clearInterval(quietTimerInterval);
  quietTimerInterval = 0;
  if (!audio.paused) {
    audio.pause();
    setPlaybackState(false);
  }
  window.close();
  window.setTimeout(() => {
    if (!window.closed && quietCheckModal && !quietCheckModal.hidden) {
      if (quietModalActions) quietModalActions.hidden = true;
      if (quietExitedState) quietExitedState.hidden = false;
    }
  }, 120);
});

quietReturnBtn?.addEventListener("click", () => {
  startQuietCheckModal();
});

startQuietCheckModal();
initApp();
