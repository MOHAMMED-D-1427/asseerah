const AUDIO_BASE = "https://seerah-worker.1dark2006darkaoui.workers.dev/";
const PROGRESS_STORAGE_KEY = "asseerah_audio_progress";
const audios = [
  "001 - العالم قبل الإسلام.mp3",
  "002 - مولد النبي وبداية شبابه.mp3",
  "003 - 01 - وصف النبي صلي الله عليه وسلم وزواجه من السيدة خديجة.mp3",
  "003 - 02 - وصف النبي صلي الله عليه وسلم وزواجه من السيدة خديجة.mp3",
  "004 - نزول الوحي علي النبي والدعوة السرية بمكة.mp3",
  // 3, 4, 6, 8, 10, 11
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
  const [, number] = name.match(/^(\d+)/);
  return {
    filename,
    number: Number(number),
    title: name.replace(/^\d+\s*-\s*/, ""),
  };
});

const list = document.querySelector("#track-list");
const search = document.querySelector("#search");
const audio = document.querySelector("#audio");
const player = document.querySelector(".player");
const playButton = document.querySelector("#play");
const progress = document.querySelector("#progress");
const currentTimeLabel = document.querySelector("#current-time");
const durationLabel = document.querySelector("#duration");
const playerTitle = document.querySelector("#player-title");
const playerCollection = document.querySelector("#player-collection");
const playerFavorite = document.querySelector("#player-favorite");
const message = document.querySelector("#player-message");
const favorites = new Set();
let currentTrackIndex = -1;
let favoritesOnly = false;
let isPlaying = false;
let messageTimeout;
let pendingRestoreTime = null;

function getSavedProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveProgressToStorage(progress) {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage unavailable or quota exceeded; silently ignore.
  }
}

let savedProgress = getSavedProgress();

function saveTrackProgress(index, currentTime) {
  if (index < 0 || !Number.isFinite(currentTime)) return;
  savedProgress = getSavedProgress();
  savedProgress[index] = currentTime;
  saveProgressToStorage(savedProgress);
}

function clearTrackProgress(index) {
  if (index < 0) return;
  savedProgress = getSavedProgress();
  delete savedProgress[index];
  saveProgressToStorage(savedProgress);
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

function setMessage(text) {
  message.textContent = text;
  window.clearTimeout(messageTimeout);
  if (text) {
    messageTimeout = window.setTimeout(() => {
      message.textContent = "";
    }, 5000);
  }
}

function setPlaybackState(playing) {
  isPlaying = playing;
  player.classList.toggle("is-playing", playing);
  playButton.setAttribute("aria-label", playing ? "Pause" : "Play");
  playButton.title = playing ? "Pause" : "Play";
  list.querySelectorAll(".row-play").forEach((button) => {
    const index = Number(button.closest(".track-row").dataset.trackIndex);
    const isCurrentTrack = index === currentTrackIndex;
    const isCurrentTrackPlaying = isCurrentTrack && playing;
    const title = tracks[index].title;
    button.classList.toggle("is-playing", isCurrentTrackPlaying);
    button.setAttribute("aria-label", `${isCurrentTrackPlaying ? "Pause" : "Play"} ${title}`);
    button.title = isCurrentTrackPlaying ? "Pause track" : "Play track";
  });
}

function handlePlaybackError() {
  setPlaybackState(false);
  const errorCode = audio.error?.code;
  const errorMessages = {
    1: "Audio playback was interrupted.",
    2: "The audio server couldn't be reached. Check your connection and try again.",
    3: "This audio file couldn't be decoded.",
    4: "This track isn't available at the supplied audio URL.",
  };
  setMessage(errorMessages[errorCode] ?? "Couldn't start audio playback. Please try again.");
}

function renderTracks() {
  const query = search.value.trim().toLowerCase();
  const visibleTracks = tracks
    .map((track, index) => ({ ...track, index }))
    .filter(({ title, number, index }) => {
      const matchesSearch = `${number} ${title}`.toLowerCase().includes(query);
      return matchesSearch && (!favoritesOnly || favorites.has(index));
    });

  list.replaceChildren(...visibleTracks.map((track) => {
    const row = document.createElement("li");
    row.className = `track-row${track.index === currentTrackIndex ? " current" : ""}`;
    row.tabIndex = 0;
    row.setAttribute("aria-label", `Play ${track.title}`);
    row.dataset.trackIndex = track.index;
    const trackIsPlaying = track.index === currentTrackIndex && isPlaying;
    row.innerHTML = `
      <div class="track-name-cell">
        <div class="cover-art cover-${track.index + 1}" aria-hidden="true"><span>${track.number}</span></div>
        <div>
          <div class="track-title" dir="auto">${track.title}</div>
        </div>
      </div>
      <span class="track-actions">
        <button class="row-play${trackIsPlaying ? " is-playing" : ""}" data-action="play" aria-label="${trackIsPlaying ? "Pause" : "Play"} ${track.title}" title="${trackIsPlaying ? "Pause" : "Play"} track">
          <svg class="play-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7V5Z" /></svg>
          <svg class="pause-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h3v14H8zM15 5h3v14h-3z" /></svg>
        </button>
        <button class="icon-button${favorites.has(track.index) ? " is-favorite" : ""}" data-action="favorite" aria-label="${favorites.has(track.index) ? "Remove from" : "Add to"} favorites" title="${favorites.has(track.index) ? "Remove from" : "Add to"} favorites">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.1-8.8 10-8.8 10s-8.8-4.9-8.8-10a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z" /></svg>
        </button>
      </span>`;
    return row;
  }));
  document.querySelector("#empty-state").hidden = visibleTracks.length > 0;
  document.querySelector("#track-total").textContent = String(visibleTracks.length).padStart(2, "0");
  document.querySelector("#favorites-count").textContent = favorites.size;
}

function selectTrack(index, autoplay = true) {
  if (!tracks[index]) return;
  currentTrackIndex = index;
  const track = tracks[index];
  audio.src = new URL(track.filename, AUDIO_BASE).href;
  pendingRestoreTime = savedProgress[index] ?? null;
  setPlaybackState(false);
  playerTitle.textContent = track.title;
  playerCollection.textContent = "Asseerah audio series";
  progress.value = 0;
  progress.style.background = "";
  currentTimeLabel.textContent = "0:00";
  durationLabel.textContent = "0:00";
  updatePlayerFavorite();
  renderTracks();
  setMessage("");

  if (autoplay) {
    audio.play().then(() => {
      setPlaybackState(true);
    }).catch(handlePlaybackError);
  }
}

function updatePlayerFavorite() {
  const isFavorite = favorites.has(currentTrackIndex);
  playerFavorite.classList.toggle("is-favorite", isFavorite);
  playerFavorite.setAttribute("aria-label", isFavorite ? "Remove from favorites" : "Add to favorites");
  playerFavorite.title = isFavorite ? "Remove from favorites" : "Add to favorites";
}

function toggleFavorite(index) {
  if (favorites.has(index)) favorites.delete(index);
  else favorites.add(index);
  if (index === currentTrackIndex) updatePlayerFavorite();
  renderTracks();
}

function togglePlayback() {
  if (currentTrackIndex < 0) {
    selectTrack(0);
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
  selectTrack(nextIndex);
}

list.addEventListener("click", (event) => {
  const row = event.target.closest(".track-row");
  if (!row) return;
  const index = Number(row.dataset.trackIndex);
  if (event.target.closest("button[data-action='favorite']")) {
    toggleFavorite(index);
    return;
  }
  if (event.target.closest("button[data-action='play']")) {
    if (index === currentTrackIndex) togglePlayback();
    else selectTrack(index);
    return;
  }
  selectTrack(index);
});
list.addEventListener("keydown", (event) => {
  if (event.target.closest("button") || (event.key !== "Enter" && event.key !== " ")) return;
  const row = event.target.closest(".track-row");
  if (!row) return;
  event.preventDefault();
  selectTrack(Number(row.dataset.trackIndex));
});

search.addEventListener("input", renderTracks);
const listenNav = document.querySelector(".navigation .nav-link[href='#playlist']");
const favoritesNav = document.querySelector("#favorites-nav");

function showTracks(favoritesView) {
  favoritesOnly = favoritesView;
  favoritesNav.classList.toggle("active", favoritesView);
  listenNav.classList.toggle("active", !favoritesView);
  search.value = "";
  renderTracks();
}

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

audio.addEventListener("timeupdate", () => {
  if (!Number.isFinite(audio.duration)) return;
  progress.value = (audio.currentTime / audio.duration) * 100;
  currentTimeLabel.textContent = formatTime(audio.currentTime);
  progress.style.background = `linear-gradient(to right, #cbd9b9 ${progress.value}%, #3a493d ${progress.value}%)`;
});
audio.addEventListener("loadedmetadata", () => {
  durationLabel.textContent = formatTime(audio.duration);
  if (pendingRestoreTime != null && currentTrackIndex >= 0) {
    audio.currentTime = Math.min(pendingRestoreTime, audio.duration);
    currentTimeLabel.textContent = formatTime(audio.currentTime);
    progress.value = (audio.currentTime / audio.duration) * 100;
    progress.style.background = `linear-gradient(to right, #cbd9b9 ${progress.value}%, #3a493d ${progress.value}%)`;
    pendingRestoreTime = null;
  }
});
audio.addEventListener("ended", () => {
  clearTrackProgress(currentTrackIndex);
  changeTrack(1);
});
audio.addEventListener("error", handlePlaybackError);
audio.addEventListener("play", () => setPlaybackState(true));
audio.addEventListener("pause", () => {
  setPlaybackState(false);
  saveTrackProgress(currentTrackIndex, audio.currentTime);
});
window.addEventListener("beforeunload", () => {
  saveTrackProgress(currentTrackIndex, audio.currentTime);
});
progress.addEventListener("input", () => {
  if (Number.isFinite(audio.duration)) audio.currentTime = (Number(progress.value) / 100) * audio.duration;
});
document.querySelector("#volume").addEventListener("input", (event) => {
  audio.volume = Number(event.currentTarget.value);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && document.activeElement !== search && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    search.focus();
  }
});

renderTracks();
