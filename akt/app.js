// ============ SOZLAMALAR ============
const QUESTIONS_PER_SUBJECT = 20; // 5 fan x 20 = 100 savol
const TEST_DURATION_SEC = 2 * 60 * 60; // 2 soat

const SUBJECT_META = {
  mat:  { name: "Matematika",   order: 1 },
  fiz:  { name: "Fizika",       order: 2 },
  dast: { name: "Dasturlash",   order: 3 },
  tar:  { name: "Tarix",        order: 4 },
  ing:  { name: "Ingliz tili",  order: 5 }
};

let state = {
  studentName: "",
  testQuestions: [],   // {subjectKey, subjectName, qIndexInSubject, q, options:[{text,isCorrect}], selected: null}
  timeLeft: TEST_DURATION_SEC,
  timerInterval: null,
  startedAt: null
};

// ============ YORDAMCHI FUNKSIYALAR ============
function shuffleArray(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pad2(n) { return n.toString().padStart(2, "0"); }

function formatTime(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

// ============ TEST TUZISH ============
function buildTest() {
  const built = [];

  Object.keys(SUBJECT_META).forEach((key) => {
    const bank = QUESTION_BANK[key];
    const picked = shuffleArray(bank).slice(0, QUESTIONS_PER_SUBJECT);

    picked.forEach((item) => {
      // variantlarni to'g'ri javob bilan birga aralashtirish
      const optionObjs = item.o.map((text, idx) => ({ text, isCorrect: idx === item.a }));
      const shuffledOptions = shuffleArray(optionObjs);

      built.push({
        subjectKey: key,
        subjectName: SUBJECT_META[key].name,
        q: item.q,
        options: shuffledOptions,
        selected: null
      });
    });
  });

  return built;
}

// ============ RENDER: TEST SAHIFASI ============
function renderTest() {
  const paper = document.getElementById("paper");
  paper.innerHTML = "";

  let currentSubject = null;
  let subjectCounter = 0;
  let globalNum = 0;

  const grouped = {};
  state.testQuestions.forEach((item) => {
    if (!grouped[item.subjectKey]) grouped[item.subjectKey] = [];
    grouped[item.subjectKey].push(item);
  });

  Object.keys(SUBJECT_META)
    .sort((a, b) => SUBJECT_META[a].order - SUBJECT_META[b].order)
    .forEach((key) => {
      const items = grouped[key] || [];
      if (items.length === 0) return;
      subjectCounter++;

      const section = document.createElement("div");
      section.className = "subject-section";

      const header = document.createElement("div");
      header.className = "subject-header";
      header.innerHTML = `
        <span class="subject-index">${pad2(subjectCounter)}</span>
        <span class="subject-name">${SUBJECT_META[key].name}</span>
        <span class="subject-count">${items.length} savol</span>
      `;
      section.appendChild(header);

      items.forEach((item) => {
        globalNum++;
        const qGlobalIndex = state.testQuestions.indexOf(item);

        const block = document.createElement("div");
        block.className = "q-block";

        const head = document.createElement("div");
        head.className = "q-head";
        head.innerHTML = `<span class="q-num">${pad2(globalNum)}.</span><span class="q-text">${item.q}</span>`;
        block.appendChild(head);

        const optsWrap = document.createElement("div");
        optsWrap.className = "q-options";

        const letters = ["A", "B", "C", "D"];
        item.options.forEach((opt, optIdx) => {
          const optEl = document.createElement("div");
          optEl.className = "q-option";
          optEl.dataset.qIndex = qGlobalIndex;
          optEl.dataset.optIndex = optIdx;
          optEl.innerHTML = `<span class="opt-letter">${letters[optIdx]}</span><span class="opt-text">${opt.text}</span>`;
          optEl.addEventListener("click", () => selectOption(qGlobalIndex, optIdx, optsWrap));
          optsWrap.appendChild(optEl);
        });

        block.appendChild(optsWrap);
        section.appendChild(block);
      });

      paper.appendChild(section);
    });
}

function selectOption(qIndex, optIndex, optsWrapEl) {
  state.testQuestions[qIndex].selected = optIndex;

  Array.from(optsWrapEl.children).forEach((el, idx) => {
    el.classList.toggle("selected", idx === optIndex);
  });

  updateProgress();
}

function updateProgress() {
  const answered = state.testQuestions.filter((q) => q.selected !== null).length;
  document.getElementById("answered-count").textContent = answered;
  document.getElementById("progress-fill").style.width = (answered / state.testQuestions.length * 100) + "%";
}

// ============ TIMER ============
function startTimer() {
  state.timeLeft = TEST_DURATION_SEC;
  state.startedAt = Date.now();
  updateTimerDisplay();

  state.timerInterval = setInterval(() => {
    state.timeLeft--;
    updateTimerDisplay();

    if (state.timeLeft <= 0) {
      clearInterval(state.timerInterval);
      finishTest();
    }
  }, 1000);
}

function updateTimerDisplay() {
  const el = document.getElementById("timer-digits");
  el.textContent = formatTime(Math.max(0, state.timeLeft));
  el.classList.toggle("warn", state.timeLeft <= 300); // oxirgi 5 daqiqa
}

// ============ TESTNI YAKUNLASH ============
function finishTest() {
  if (state.timerInterval) clearInterval(state.timerInterval);

  const perSubject = {};
  Object.keys(SUBJECT_META).forEach((k) => {
    perSubject[k] = { correct: 0, total: 0 };
  });

  let totalCorrect = 0;

  state.testQuestions.forEach((item) => {
    perSubject[item.subjectKey].total++;
    if (item.selected !== null && item.options[item.selected].isCorrect) {
      totalCorrect++;
      perSubject[item.subjectKey].correct++;
    }
  });

  const elapsedSec = TEST_DURATION_SEC - state.timeLeft;

  showResult(totalCorrect, perSubject, elapsedSec);
}

function showResult(totalCorrect, perSubject, elapsedSec) {
  document.getElementById("result-name").textContent = state.studentName;
  document.getElementById("score-total").textContent = totalCorrect;
  document.getElementById("score-percent").textContent = Math.round(totalCorrect / state.testQuestions.length * 100) + "%";

  const tbody = document.getElementById("result-tbody");
  tbody.innerHTML = "";

  Object.keys(SUBJECT_META)
    .sort((a, b) => SUBJECT_META[a].order - SUBJECT_META[b].order)
    .forEach((key) => {
      const s = perSubject[key];
      const pct = s.total > 0 ? Math.round(s.correct / s.total * 100) : 0;
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${SUBJECT_META[key].name}</td>
        <td>${s.correct}</td>
        <td>${s.total}</td>
        <td>${pct}%</td>
      `;
      tbody.appendChild(row);
    });

  document.getElementById("time-spent").textContent = formatTime(elapsedSec);

  showScreen("result-screen");
}

// ============ EKRANLAR ORASIDA O'TISH ============
function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  window.scrollTo({ top: 0, behavior: "instant" });
}

// ============ BOSHLASH ============
function beginTest() {
  state.studentName = document.getElementById("student-name").value.trim();
  if (!state.studentName) return;

  document.getElementById("header-name").textContent = state.studentName;

  state.testQuestions = buildTest();
  renderTest();
  updateProgress();
  showScreen("test-screen");
  startTimer();
}

function resetForNewTest() {
  state.testQuestions = [];
  state.timeLeft = TEST_DURATION_SEC;
  document.getElementById("student-name").value = "";
  document.getElementById("go-btn").disabled = true;
  showScreen("start-screen");
}

// ============ EVENT LISTENERLAR ============
document.getElementById("student-name").addEventListener("input", (e) => {
  document.getElementById("go-btn").disabled = e.target.value.trim().length === 0;
});

document.getElementById("student-name").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !document.getElementById("go-btn").disabled) {
    beginTest();
  }
});

document.getElementById("go-btn").addEventListener("click", beginTest);

document.getElementById("finish-btn").addEventListener("click", () => {
  if (confirm("Testni yakunlashni tasdiqlaysizmi? Javob berilmagan savollar noto'g'ri hisoblanadi.")) {
    finishTest();
  }
});

document.getElementById("restart-btn").addEventListener("click", resetForNewTest);
