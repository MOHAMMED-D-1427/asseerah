import { registerSW } from "virtual:pwa-register";
import { LESSON_SUMMARIES } from "./summaries.js";

const AUDIO_BASE = "https://seerah-worker.1dark2006darkaoui.workers.dev/";
const PROGRESS_STORAGE_KEY = "asseerah_audio_progress";
const DURATION_STORAGE_KEY = "asseerah_audio_durations";
const COMPLETED_STORAGE_KEY = "asseerah_completed_tracks";
const FAVORITES_STORAGE_KEY = "asseerah_favorites";
const VOLUME_STORAGE_KEY = "asseerah_volume";
const LAST_TRACK_STORAGE_KEY = "asseerah_last_track";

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
const playerTitle = document.querySelector("#player-title");
const playerCollection = document.querySelector("#player-collection");
const playerFavorite = document.querySelector("#player-favorite");
const message = document.querySelector("#player-message");
const volumeInput = document.querySelector("#volume");
const listenNav = document.querySelector("#listen-nav");
const favoritesNav = document.querySelector("#favorites-nav");
const breadcrumbView = document.querySelector("#breadcrumb-view");
const emptyState = document.querySelector("#empty-state");
const installAppBtn = document.querySelector("#install-app-btn");
const installModal = document.querySelector("#install-modal");
const installModalTitle = document.querySelector("#install-modal-title");
const installModalDescription = document.querySelector("#install-modal-description");
const installModalSteps = document.querySelector("#install-modal-steps");
const installModalClose = document.querySelector("#install-modal-close");
const offlineBanner = document.querySelector("#offline-banner");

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

let currentTrackIndex = -1;
let favoritesOnly = false;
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
    metaEl.textContent = formatProgressLabel(savedSeconds, totalSeconds, isCompleted);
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

function renderTracks() {
  const query = search.value.trim().toLowerCase();
  const visibleTracks = tracks
    .map((track, index) => ({ ...track, index }))
    .filter(({ title, number, filename }) => {
      const summary = LESSON_SUMMARIES[filename];
      const searchable = `${number} ${title} ${summary?.fullTitle ?? ""}`.toLowerCase();
      return searchable.includes(query) && (!favoritesOnly || favorites.has(filename));
    });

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
      const isExpanded = expandedTracks.has(track.filename);
      const trackIsPlaying = track.index === currentTrackIndex && isPlaying;
      const summaryId = `lesson-summary-${track.index}`;

      row.className = `track-row${track.index === currentTrackIndex ? " current" : ""}${hasProgress ? " has-progress" : ""}${isCompleted ? " is-completed" : ""}${isExpanded ? " is-expanded" : ""}`;
      row.tabIndex = 0;
      row.setAttribute("aria-label", `تشغيل ${track.title}`);
      row.dataset.trackIndex = String(track.index);

      row.innerHTML = `
        <div class="track-dune-bg" aria-hidden="true">
          <svg viewBox="0 0 240 80" preserveAspectRatio="none">
            <path class="track-dune-shape" d="M74 0 C 52 16, 86 30, 62 50 C 44 65, 68 74, 56 80 L 240 80 L 240 0 Z" />
            <path class="track-dune-ridge" d="M116 0 C 98 20, 134 36, 108 58 C 94 70, 114 76, 106 80 L 122 80 C 132 72, 112 64, 128 48 C 148 28, 118 14, 132 0 Z" />
          </svg>
        </div>
        <div class="track-row-main">
          <div class="track-name-cell">
            <div class="cover-art" aria-hidden="true"><span>${track.number}</span></div>
            <div class="track-title-group">
              <div class="track-title" dir="auto">${escapeHTML(track.title)}</div>
              <div class="track-progress-row">
                <span class="track-progress-meta" data-progress-meta>${formatProgressLabel(savedSeconds, totalSeconds, isCompleted)}</span>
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
    emptyState.textContent = favoritesOnly && !query
      ? "لا توجد دروس في المفضلة بعد."
      : "لا توجد دروس مطابقة لبحثك.";
    emptyState.hidden = false;
  } else {
    emptyState.hidden = true;
  }

  document.querySelector("#track-total").textContent = String(visibleTracks.length).padStart(2, "0");
  document.querySelector("#favorites-count").textContent = String(favorites.size);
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

function selectTrack(index, autoplay = true) {
  const track = tracks[index];
  if (!track) return;

  if (index === currentTrackIndex && audio.src) {
    if (autoplay && audio.paused) {
      audio.play().then(() => {
        setPlaybackState(true);
      }).catch(handlePlaybackError);
    }
    return;
  }

  commitCurrentTrackProgress();
  const previousIndex = currentTrackIndex;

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
  audio.src = new URL(track.filename, AUDIO_BASE).href;
  isTransitioningTrack = false;

  setPlaybackState(false);
  playerTitle.textContent = track.title;
  playerCollection.textContent = "سلسلة السيرة النبوية الصوتية";
  updateTimelineUI(savedSeconds, cachedDuration);
  updatePlayerFavorite();
  renderTracks();

  if (previousIndex >= 0) {
    updateTrackRowProgressUI(previousIndex);
  }
  setMessage("");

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
    audio.play().then(() => {
      setPlaybackState(true);
    }).catch(handlePlaybackError);
  } else {
    audio.pause();
    setPlaybackState(false);
  }
}

function changeTrack(direction) {
  const nextIndex = currentTrackIndex < 0
    ? 0
    : (currentTrackIndex + direction + tracks.length) % tracks.length;
  selectTrack(nextIndex, true);
}

function showTracks(favoritesView) {
  favoritesOnly = favoritesView;
  favoritesNav.classList.toggle("active", favoritesView);
  listenNav.classList.toggle("active", !favoritesView);
  breadcrumbView.textContent = favoritesView ? "المفضلة" : "الاستماع";
  search.value = "";
  renderTracks();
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

  if (event.target.closest("button[data-action='summary']")) {
    toggleLessonSummary(index);
    return;
  }
  if (event.target.closest(".lesson-summary-panel")) {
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
  selectTrack(Number(row.dataset.trackIndex), true);
});

search.addEventListener("input", renderTracks);

listenNav.addEventListener("click", (event) => {
  event.preventDefault();
  showTracks(false);
});
favoritesNav.addEventListener("click", (event) => {
  event.preventDefault();
  showTracks(true);
});

playButton.addEventListener("click", togglePlayback);
document.querySelector("#previous").addEventListener("click", () => changeTrack(-1));
document.querySelector("#next").addEventListener("click", () => changeTrack(1));
playerFavorite.addEventListener("click", () => {
  if (currentTrackIndex >= 0) toggleFavorite(currentTrackIndex);
});
playerResetButton.addEventListener("click", () => {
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
  if (event.key === "Escape" && !installModal.hidden) {
    installModal.hidden = true;
    return;
  }
  if (event.key === "/" && document.activeElement !== search && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    search.focus();
  }
});

// PWA Service Worker, In-App Install Prompt, and Offline Status
registerSW({ immediate: true });

function isStandaloneMode() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function isIOSDevice() {
  return /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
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
  if (isStandaloneMode()) {
    installAppBtn.hidden = true;
    return;
  }
  installAppBtn.hidden = false;
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  syncInstallButtonState();
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  installAppBtn.hidden = true;
  installModal.hidden = true;
  setMessage("تم تثبيت تطبيق السيرة بنجاح.", 4000);
});

installAppBtn.addEventListener("click", async () => {
  if (deferredInstallPrompt) {
    await deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === "accepted") {
      deferredInstallPrompt = null;
      installAppBtn.hidden = true;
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

function syncOnlineStatus() {
  offlineBanner.hidden = navigator.onLine;
}
window.addEventListener("online", syncOnlineStatus);
window.addEventListener("offline", syncOnlineStatus);
syncOnlineStatus();
syncInstallButtonState();

// Initialize saved volume, waveform bars, track list, and last active track on load
buildWaveformBars();
const initialVolume = loadVolume();
audio.volume = initialVolume;
volumeInput.value = String(initialVolume);
setRangeFill(volumeInput, initialVolume * 100);

const lastFilename = readStorageString(LAST_TRACK_STORAGE_KEY);
const lastIndex = lastFilename ? trackIndexByFilename.get(lastFilename) : undefined;
if (lastIndex !== undefined) {
  selectTrack(lastIndex, false);
} else {
  renderTracks();
}
