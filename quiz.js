/* ============================================================
   quiz.js — Full-screen quiz overlay controller
   ============================================================ */

const quizState = {
  quiz: null,
  lesson: null,
  course: null,
  currentIndex: 0,
  answers: [],     // { questionId, answer, score, passed, feedback }
  feedback: null,  // current question feedback
  isGrading: false,
};

/* ============================================================
   Open / Close
   ============================================================ */

function openQuiz(courseId, lessonId) {
  const course = Store.getCourse(courseId);
  if (!course) { showToast('Course not found', 'error'); return; }

  const lesson = findLesson(course, lessonId);
  if (!lesson) { showToast('Lesson not found', 'error'); return; }

  quizState.quiz = lesson.quiz || null;
  quizState.lesson = lesson;
  quizState.course = course;
  quizState.currentIndex = 0;
  quizState.answers = [];
  quizState.feedback = null;
  quizState.isGrading = false;

  const overlay = document.getElementById('quiz-overlay');
  overlay.classList.remove('hidden');
  document.body.style.overflow = 'hidden';

  if (!quizState.quiz) {
    renderQuizLoading();
    _generateAndLoadQuiz(course, lesson);
  } else {
    // Shuffle questions for retry freshness
    quizState.quiz.questions = _shuffleArray(quizState.quiz.questions);
    renderQuizQuestion();
  }
}

function closeQuiz() {
  const overlay = document.getElementById('quiz-overlay');
  overlay.classList.add('hidden');
  overlay.innerHTML = '';
  document.body.style.overflow = '';
}

function closeQuizAndRefresh() {
  closeQuiz();
  // Re-render current lesson view
  if (quizState.lesson && quizState.course) {
    navigate('lesson', { courseId: quizState.course.id, lessonId: quizState.lesson.id });
  }
}

async function _generateAndLoadQuiz(course, lesson) {
  try {
    const quizData = await generateQuiz(lesson.title, lesson.content || lesson.description || '');
    if (!quizData || !quizData.questions || !quizData.questions.length) {
      throw new Error('Quiz generation returned no questions');
    }
    // Save to store so it's only generated once
    Store.updateLesson(course.id, lesson.id, { quiz: quizData });
    // Update local references
    quizState.quiz = quizData;
    quizState.lesson = findLesson(Store.getCourse(course.id), lesson.id);
    quizState.quiz.questions = _shuffleArray(quizState.quiz.questions);
    renderQuizQuestion();
  } catch (err) {
    console.error('Quiz generation error:', err);
    const overlay = document.getElementById('quiz-overlay');
    overlay.innerHTML = `
      <div class="quiz-top-bar">
        <button class="quiz-exit-btn" onclick="closeQuiz()">✕ Exit Quiz</button>
      </div>
      <div class="quiz-body">
        <div class="quiz-card" style="text-align:center;">
          <div style="color:var(--danger);font-size:2rem;margin-bottom:1rem;">⚠</div>
          <div style="font-weight:700;margin-bottom:0.5rem;">Quiz Generation Failed</div>
          <div style="color:var(--text-muted);font-size:0.9rem;margin-bottom:1.5rem;">${escHtml(err.message)}</div>
          <div style="display:flex;gap:0.75rem;justify-content:center;">
            <button class="btn btn-secondary" onclick="closeQuiz()">Cancel</button>
            <button class="btn btn-primary" onclick="openQuiz('${course.id}', '${lesson.id}')">Retry</button>
          </div>
        </div>
      </div>
    `;
  }
}

/* ============================================================
   Render states
   ============================================================ */

function renderQuizLoading() {
  const overlay = document.getElementById('quiz-overlay');
  overlay.innerHTML = `
    <div class="quiz-top-bar">
      <button class="quiz-exit-btn" onclick="closeQuiz()">✕ Exit Quiz</button>
      <div class="quiz-counter">Generating quiz...</div>
    </div>
    <div class="quiz-body">
      <div class="quiz-card quiz-loading">
        <div class="quiz-loading-spinner"></div>
        <div class="quiz-loading-text">Crafting your quiz questions...</div>
      </div>
    </div>
  `;
}

function renderQuizQuestion() {
  const { quiz, currentIndex } = quizState;
  if (!quiz || !quiz.questions) return;

  const total = quiz.questions.length;
  const question = quiz.questions[currentIndex];
  if (!question) { showQuizResults(); return; }

  const pct = Math.round((currentIndex / total) * 100);

  const overlay = document.getElementById('quiz-overlay');
  overlay.innerHTML = `
    <div class="quiz-top-bar">
      <button class="quiz-exit-btn" onclick="closeQuiz()">✕ Exit Quiz</button>
      <div class="quiz-progress-wrap">
        <div class="quiz-progress-bar" style="width:${pct}%"></div>
      </div>
      <div class="quiz-counter">Question ${currentIndex + 1} of ${total}</div>
    </div>
    <div class="quiz-body">
      <div id="quiz-question-card" class="quiz-card">
        ${question.type === 'mcq' ? renderMCQQuestion(question) : renderShortAnswerQuestion(question)}
      </div>
    </div>
  `;
}

function renderMCQQuestion(q) {
  const optionLetters = ['A', 'B', 'C', 'D'];
  const optionsHTML = (q.options || []).map((opt, i) => `
    <button
      class="quiz-option"
      id="option-${opt.id}"
      onclick="submitMCQ('${q.id}', '${opt.id}')"
    >
      <span class="option-letter">${optionLetters[i] || opt.id.toUpperCase()}</span>
      <span>${escHtml(opt.text)}</span>
    </button>
  `).join('');

  return `
    <div class="quiz-question-type">Multiple Choice</div>
    <div class="quiz-question-text">${escHtml(q.question)}</div>
    <div class="quiz-options" id="quiz-options">
      ${optionsHTML}
    </div>
    <div id="quiz-feedback-area"></div>
    <div id="quiz-next-area"></div>
  `;
}

function renderShortAnswerQuestion(q) {
  return `
    <div class="quiz-question-type">Short Answer</div>
    <div class="quiz-question-text">${escHtml(q.question)}</div>
    <textarea
      class="quiz-sa-textarea"
      id="sa-textarea"
      placeholder="Type your answer here..."
      rows="5"
    ></textarea>
    <div>
      <button class="btn btn-primary" id="sa-submit-btn" onclick="submitShortAnswer('${q.id}')">
        Submit Answer →
      </button>
    </div>
    <div id="quiz-feedback-area"></div>
    <div id="quiz-next-area"></div>
  `;
}

/* ============================================================
   Submit handlers
   ============================================================ */

function submitMCQ(questionId, selectedId) {
  const { quiz, currentIndex } = quizState;
  const question = quiz.questions[currentIndex];
  if (!question || question.id !== questionId) return;

  const isCorrect = selectedId === question.correctAnswer;

  // Disable all option buttons
  document.querySelectorAll('.quiz-option').forEach(btn => {
    btn.disabled = true;
  });

  // Highlight correct / wrong
  const selectedBtn = document.getElementById(`option-${selectedId}`);
  const correctBtn = document.getElementById(`option-${question.correctAnswer}`);

  if (isCorrect) {
    selectedBtn.classList.add('correct');
  } else {
    selectedBtn.classList.add('wrong');
    if (correctBtn) correctBtn.classList.add('correct');
  }

  // Show feedback
  const feedbackArea = document.getElementById('quiz-feedback-area');
  const fbClass = isCorrect ? 'correct-fb' : 'wrong-fb';
  feedbackArea.innerHTML = `
    <div class="quiz-feedback ${fbClass}">
      <strong>${isCorrect ? '✓ Correct!' : '✗ Incorrect'}</strong>
      ${question.explanation ? ` — ${escHtml(question.explanation)}` : ''}
    </div>
  `;

  // Record answer
  quizState.answers.push({
    questionId,
    answer: selectedId,
    correct: isCorrect,
    score: isCorrect ? (question.points || 10) : 0,
    passed: isCorrect,
    feedback: question.explanation || '',
  });

  // Show next button
  _showNextButton();
}

async function submitShortAnswer(questionId) {
  const { quiz, currentIndex } = quizState;
  const question = quiz.questions[currentIndex];
  if (!question || question.id !== questionId) return;
  if (quizState.isGrading) return;

  const textarea = document.getElementById('sa-textarea');
  const submitBtn = document.getElementById('sa-submit-btn');
  const studentAnswer = textarea.value.trim();

  if (!studentAnswer) {
    showToast('Please write an answer before submitting.', 'warning');
    return;
  }

  quizState.isGrading = true;
  textarea.disabled = true;
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<span class="grading-spinner"></span> Grading...';

  try {
    const result = await gradeShortAnswer(question.question, question.correctAnswer, studentAnswer);

    // Record answer
    quizState.answers.push({
      questionId,
      answer: studentAnswer,
      correct: result.passed,
      score: result.score,
      passed: result.passed,
      feedback: result.feedback,
    });

    // Show feedback
    const feedbackArea = document.getElementById('quiz-feedback-area');
    const fbClass = result.passed ? 'correct-fb' : 'wrong-fb';
    feedbackArea.innerHTML = `
      <div class="quiz-feedback ${fbClass}">
        <strong>Score: ${result.score}/100</strong> — ${escHtml(result.feedback)}
      </div>
    `;

    submitBtn.style.display = 'none';
    _showNextButton();
  } catch (err) {
    console.error('Grading error:', err);
    showToast('Grading failed: ' + err.message, 'error');
    textarea.disabled = false;
    submitBtn.disabled = false;
    submitBtn.innerHTML = 'Submit Answer →';
  } finally {
    quizState.isGrading = false;
  }
}

function nextQuestion() {
  quizState.currentIndex++;
  quizState.feedback = null;
  if (quizState.currentIndex >= quizState.quiz.questions.length) {
    showQuizResults();
  } else {
    renderQuizQuestion();
  }
}

function _showNextButton() {
  const nextArea = document.getElementById('quiz-next-area');
  const isLast = quizState.currentIndex >= quizState.quiz.questions.length - 1;
  nextArea.innerHTML = `
    <div class="quiz-next-btn">
      <button class="btn btn-primary" onclick="nextQuestion()">
        ${isLast ? 'See Results →' : 'Next Question →'}
      </button>
    </div>
  `;
}

/* ============================================================
   Results Screen
   ============================================================ */

function showQuizResults() {
  const { quiz, answers, lesson, course } = quizState;
  if (!quiz) return;

  const questions = quiz.questions;
  const totalPoints = questions.reduce((sum, q) => sum + (q.points || 10), 0);
  const earnedPoints = answers.reduce((sum, a) => {
    const q = questions.find(q => q.id === a.questionId);
    if (!q) return sum;
    if (a.correct) return sum + (q.points || 10);
    // partial credit for short answer
    if (q.type === 'short_answer' && a.score > 0) {
      return sum + Math.round(((a.score / 100) * (q.points || 20)));
    }
    return sum;
  }, 0);

  const pct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const passed = pct >= (quiz.passingScore || 70);

  // Record attempt
  Store.recordQuizAttempt({
    lessonId: lesson.id,
    courseId: course.id,
    score: pct,
    passed,
    ts: Date.now(),
  });

  // Award XP if passed
  if (passed) {
    Store.addXP(100);
    Store.markLessonComplete(lesson.id);
    Store.updateLesson(course.id, lesson.id, { status: 'completed' });
    Store.unlockNextLesson(course.id, lesson.id);
  }

  // Build breakdown table
  const tableRows = questions.map((q, i) => {
    const answer = answers[i];
    const correct = answer ? answer.correct : false;
    const scoreLabel = q.type === 'short_answer' && answer
      ? `${answer.score}/100`
      : correct ? '✓' : '✗';
    return `
      <tr>
        <td>${i + 1}</td>
        <td>${escHtml(q.question.length > 60 ? q.question.slice(0, 60) + '…' : q.question)}</td>
        <td style="color:${correct ? 'var(--success)' : 'var(--danger)'}">${scoreLabel}</td>
        <td style="font-size:0.8rem;color:var(--text-muted)">${escHtml((answer && answer.feedback) ? answer.feedback.slice(0, 80) + (answer.feedback.length > 80 ? '…' : '') : '')}</td>
      </tr>
    `;
  }).join('');

  const actionsHTML = passed
    ? `
      <button class="btn btn-success" onclick="closeQuizAndRefresh()">Continue Learning →</button>
    `
    : `
      <button class="btn btn-secondary" onclick="retryQuizSame()">Retry Quiz</button>
      <button class="btn btn-primary" onclick="simplifyAndRetry()">Simplify &amp; Retry →</button>
    `;

  const xpBadge = passed
    ? `<div class="xp-earned-badge"><span class="xp-pill">+100 XP Earned!</span></div>`
    : '';

  const overlay = document.getElementById('quiz-overlay');
  overlay.innerHTML = `
    <div class="quiz-top-bar">
      <button class="quiz-exit-btn" onclick="closeQuiz()">✕ Exit Quiz</button>
      <div class="quiz-counter">Quiz Complete</div>
    </div>
    <div class="quiz-body">
      <div class="quiz-results quiz-card">
        <div class="results-score-circle ${passed ? 'passed' : 'failed'}">
          <div class="results-score-pct">${pct}%</div>
          <div class="results-score-label">${passed ? 'Passed' : 'Failed'}</div>
        </div>
        <h2 class="results-title">${passed ? 'Great job! 🎉' : 'Keep practicing!'}</h2>
        <p class="results-sub">
          ${passed
            ? `You passed with ${pct}%. The next lesson is now unlocked.`
            : `You need ${quiz.passingScore || 70}% to pass. You scored ${pct}%. Try again!`
          }
        </p>
        ${xpBadge}
        <table class="results-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Question</th>
              <th>Score</th>
              <th>Feedback</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
        <div class="results-actions">
          ${actionsHTML}
        </div>
      </div>
    </div>
  `;
}

/* ============================================================
   Retry flows
   ============================================================ */

function retryQuizSame() {
  // Reshuffle same quiz
  quizState.currentIndex = 0;
  quizState.answers = [];
  quizState.feedback = null;
  quizState.isGrading = false;
  quizState.quiz.questions = _shuffleArray(quizState.quiz.questions);
  renderQuizQuestion();
}

async function simplifyAndRetry() {
  const { lesson, course } = quizState;
  if (!lesson || !course) return;

  closeQuiz();
  showToast('Simplifying lesson content...', 'info');

  // Re-navigate to lesson to show loading
  navigate('lesson', { courseId: course.id, lessonId: lesson.id });

  try {
    const result = await generateLessonContent(
      lesson.title,
      lesson.description,
      course.title,
      true  // simplified = true
    );

    // Overwrite content, clear quiz
    Store.updateLesson(course.id, lesson.id, {
      content: result.content,
      miniProject: result.miniProject || lesson.miniProject,
      quiz: null,  // force new quiz generation
    });

    showToast('Lesson simplified! Read it again, then retake the quiz.', 'success');
    // Re-render lesson
    navigate('lesson', { courseId: course.id, lessonId: lesson.id });
  } catch (err) {
    console.error('Simplify error:', err);
    showToast('Failed to simplify: ' + err.message, 'error');
  }
}

/* ============================================================
   Utility
   ============================================================ */

function _shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
