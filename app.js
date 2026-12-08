// The Mirror: self-guided pronunciation practice.
// Standard speech uses the browser's built-in speech synthesis.
// Your recording exists only in memory and is cleared after self-assessment.

const dashboardScreen = document.querySelector("#dashboardScreen");
const practiceScreen = document.querySelector("#practiceScreen");
const completionScreen = document.querySelector("#completionScreen");
const screenTitle = document.querySelector("#screenTitle");

const progressCount = document.querySelector("#progressCount");
const progressFill = document.querySelector("#progressFill");
const startSessionButton = document.querySelector("#startSessionButton");
const profileNameInput = document.querySelector("#profileNameInput");
const avatarInitials = document.querySelector("#avatarInitials");

const wordCounter = document.querySelector("#wordCounter");
const streakBadge = document.querySelector("#streakBadge");
const ipaText = document.querySelector("#ipaText");
const wordText = document.querySelector("#wordText");
const feedbackText = document.querySelector("#feedbackText");

const listenButton = document.querySelector("#listenButton");
const recordButton = document.querySelector("#recordButton");
const playRecordingButton = document.querySelector("#playRecordingButton");
const selfCheckArea = document.querySelector("#selfCheckArea");
const nailedButton = document.querySelector("#nailedButton");
const notYetButton = document.querySelector("#notYetButton");
const completionMessage = document.querySelector("#completionMessage");
const backToDashboardButton = document.querySelector("#backToDashboardButton");

const SESSION_SIZE = 4;
const MASTERY_GOAL = 3;
const DATE_KEY = "the-mirror-date";
const USED_WORDS_KEY = "the-mirror-used-words";

let sessionWords = [];
let currentIndex = 0;
let currentStreak = 0;
let mastered = {};

function todayKey() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function getUsedWords() {
  if (localStorage.getItem(DATE_KEY) !== todayKey()) {
    localStorage.setItem(DATE_KEY, todayKey());
    localStorage.setItem(USED_WORDS_KEY, JSON.stringify([]));
    return [];
  }

  try {
    return JSON.parse(localStorage.getItem(USED_WORDS_KEY) || "[]");
  } catch (error) {
    return [];
  }
}

function saveUsedWords(words) {
  localStorage.setItem(DATE_KEY, todayKey());
  localStorage.setItem(USED_WORDS_KEY, JSON.stringify(words));
}

function showScreen(screen, title) {
  dashboardScreen.classList.remove("active");
  practiceScreen.classList.remove("active");
  completionScreen.classList.remove("active");
  screen.classList.add("active");
  screenTitle.textContent = title;
}

function getInitials(name) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

function updateProfile() {
  const name = profileNameInput.value.trim() || "Learner";
  avatarInitials.textContent = getInitials(name);
}

function updateDashboard() {
  const completedCount = sessionWords.filter((item) => mastered[item.word]?.complete).length;
  progressCount.textContent = `${completedCount} / ${SESSION_SIZE}`;
  progressFill.style.width = `${(completedCount / SESSION_SIZE) * 100}%`;
}

function resetDashboardProgress() {
  progressCount.textContent = `0 / ${SESSION_SIZE}`;
  progressFill.style.width = "0%";
}

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function startSession() {
  const usedWords = getUsedWords();
  let availableWords = vocabulary.filter((item) => !usedWords.includes(item.word));

  if (availableWords.length < SESSION_SIZE) {
    saveUsedWords([]);
    availableWords = [...vocabulary];
  }

  sessionWords = shuffle(availableWords).slice(0, SESSION_SIZE);
  currentIndex = 0;
  currentStreak = 0;

  sessionWords.forEach((item) => {
    mastered[item.word] = { streak: 0, complete: false };
  });

  saveUsedWords([...usedWords, ...sessionWords.map((item) => item.word)]);
  resetDashboardProgress();
  showScreen(practiceScreen, "Practice Mode");
  showCurrentWord();
}

function showCurrentWord() {
  const current = sessionWords[currentIndex];
  currentStreak = mastered[current.word].streak;

  wordCounter.textContent = `Word ${currentIndex + 1} of ${sessionWords.length}`;
  streakBadge.textContent = `Streak: ${currentStreak} / ${MASTERY_GOAL}`;
  ipaText.textContent = current.ipa;
  wordText.textContent = current.word;
  feedbackText.textContent = "Listen to the standard voice, record yourself, then compare them.";

  playRecordingButton.disabled = true;
  selfCheckArea.classList.add("hidden");
  clearRecording();
}

function speakStandardWord() {
  const current = sessionWords[currentIndex];
  if (!window.speechSynthesis) {
    feedbackText.textContent = "Your browser does not support standard speech.";
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(current.speech);
  utterance.lang = "en-US";
  utterance.rate = 0.85;
  window.speechSynthesis.speak(utterance);
}

// Recording setup
let mediaRecorder = null;
let recordingChunks = [];
let recordingUrl = null;
let audioElement = null;

async function toggleRecording() {
  if (mediaRecorder && mediaRecorder.state === "recording") {
    mediaRecorder.stop();
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    feedbackText.textContent = "Recording is not supported in this browser.";
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(stream);
    recordingChunks = [];

    mediaRecorder.addEventListener("start", () => {
      recordButton.textContent = "Stop Recording";
      recordButton.classList.add("recording");
      feedbackText.textContent = "Recording now. Speak clearly, then press Stop.";
    });

    mediaRecorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) {
        recordingChunks.push(event.data);
      }
    });

    mediaRecorder.addEventListener("stop", () => {
      stream.getTracks().forEach((track) => track.stop());
      recordButton.textContent = "Record";
      recordButton.classList.remove("recording");

      const blob = new Blob(recordingChunks, { type: "audio/webm" });
      recordingUrl = URL.createObjectURL(blob);
      playRecordingButton.disabled = false;
      feedbackText.textContent = "Listen to both voices, then choose your result.";
      selfCheckArea.classList.remove("hidden");
    });

    mediaRecorder.start();
  } catch (error) {
    feedbackText.textContent = "Microphone access was not allowed. You can still listen and practice.";
  }
}

function playRecording() {
  if (!recordingUrl) return;

  stopRecordingAudio();
  audioElement = new Audio(recordingUrl);
  audioElement.play();
}

function stopRecordingAudio() {
  if (audioElement) {
    audioElement.pause();
    audioElement.currentTime = 0;
    audioElement = null;
  }
}

// Delete the recording immediately after the self-assessment choice.
function clearRecording() {
  stopRecordingAudio();
  recordingChunks = [];
  if (recordingUrl) {
    URL.revokeObjectURL(recordingUrl);
    recordingUrl = null;
  }
}

function handleNailedIt() {
  const current = sessionWords[currentIndex];
  mastered[current.word].streak += 1;
  currentStreak = mastered[current.word].streak;
  streakBadge.textContent = `Streak: ${currentStreak} / ${MASTERY_GOAL}`;

  const randomPraise = encouragement[Math.floor(Math.random() * encouragement.length)];

  if (currentStreak >= MASTERY_GOAL) {
    mastered[current.word].complete = true;
    feedbackText.textContent = `${current.word} is mastered! ${randomPraise}`;
    updateDashboard();
    clearRecording();
    setTimeout(nextWord, 1400);
    return;
  }

  feedbackText.textContent = `${randomPraise} Keep practicing ${current.word}.`;
  clearRecording();
}

function handleNotYet() {
  const current = sessionWords[currentIndex];
  mastered[current.word].streak = 0;
  currentStreak = 0;
  streakBadge.textContent = "Streak: 0 / 3";
  feedbackText.textContent = retryMessages[Math.floor(Math.random() * retryMessages.length)];
  clearRecording();
}

function nextWord() {
  currentIndex += 1;

  if (currentIndex >= sessionWords.length) {
    finishSession();
    return;
  }

  showCurrentWord();
}

function finishSession() {
  showScreen(completionScreen, "Completion");
  const completedCount = sessionWords.filter((item) => mastered[item.word]?.complete).length;
  completionMessage.textContent = `You practiced ${sessionWords.length} words. ${completedCount} of ${SESSION_SIZE} words are mastered today.`;
  updateDashboard();
}

profileNameInput.value = profile.name;
profileNameInput.addEventListener("input", updateProfile);

listenButton.addEventListener("click", speakStandardWord);
recordButton.addEventListener("click", toggleRecording);
playRecordingButton.addEventListener("click", playRecording);
nailedButton.addEventListener("click", handleNailedIt);
notYetButton.addEventListener("click", handleNotYet);
startSessionButton.addEventListener("click", startSession);
backToDashboardButton.addEventListener("click", () => showScreen(dashboardScreen, "Dashboard"));

updateProfile();
resetDashboardProgress();
//（注：内容由AI生成）
