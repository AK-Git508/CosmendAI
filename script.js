/* ============================================================
   script.js — App controller, navigation, generation flow
   ============================================================ */

const state = {
  currentView: 'landing',
  currentCourse: null,
  currentLesson: null,
};

/* ============================================================
   Navigation
   ============================================================ */

function navigate(view, params = {}) {
  state.currentView = view;

  if (view === 'landing') {
    _showLanding();
    return;
  }

  if (view === 'generation') {
    _showGenerationScreen();
    return;
  }

  // All other views live inside the app shell
  _showAppShell();

  if (view === 'course-home' && params.courseId) {
    state.currentCourse = Store.getCourse(params.courseId);
    Store.updateCourse(params.courseId, { lastAccessedAt: Date.now() });
    state.currentCourse = Store.getCourse(params.courseId);
  }

  if (view === 'lesson' && params.courseId && params.lessonId) {
    state.currentCourse = Store.getCourse(params.courseId);
    state.currentLesson = state.currentCourse
      ? findLesson(state.currentCourse, params.lessonId)
      : null;
    Store.updateCourse(params.courseId, { lastAccessedAt: Date.now() });
    state.currentCourse = Store.getCourse(params.courseId);
    state.currentLesson = state.currentCourse
      ? findLesson(state.currentCourse, params.lessonId)
      : null;
  }

  render();
  updateSidebarActive(view);

  // After render, trigger lazy lesson content load if needed
  if (view === 'lesson' && state.currentLesson && !state.currentLesson.content) {
    loadLessonContent();
  }

  // Scroll main content to top
  const main = document.getElementById('main-content');
  if (main) main.scrollTop = 0;
}

function _showLanding() {
  document.getElementById('landing-page').classList.remove('hidden');
  document.getElementById('app').classList.add('hidden');
  document.getElementById('generation-screen').classList.add('hidden');

  // Show "back to courses" if user already has courses
  const courses = Store.getCourses();
  const backWrap = document.getElementById('back-link-wrap');
  if (courses.length > 0) {
    backWrap.classList.remove('hidden');
  } else {
    backWrap.classList.add('hidden');
  }
}

function _showGenerationScreen() {
  document.getElementById('landing-page').classList.add('hidden');
  document.getElementById('app').classList.add('hidden');
  document.getElementById('generation-screen').classList.remove('hidden');
  document.getElementById('gen-error').classList.add('hidden');
}

function _showAppShell() {
  document.getElementById('landing-page').classList.add('hidden');
  document.getElementById('generation-screen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
}

function render() {
  const main = document.getElementById('main-content');
  if (!main) return;

  switch (state.currentView) {
    case 'dashboard':
      main.innerHTML = renderDashboard();
      break;
    case 'my-courses':
      main.innerHTML = renderMyCourses();
      break;
    case 'course-home':
      main.innerHTML = renderCourseHome(state.currentCourse);
      break;
    case 'lesson':
      main.innerHTML = renderLesson(state.currentLesson, state.currentCourse);
      break;
    case 'progress':
      main.innerHTML = renderProgress();
      break;
    case 'settings':
      main.innerHTML = renderSettings();
      break;
    default:
      main.innerHTML = renderDashboard();
  }
}

function updateSidebarActive(view) {
  // Sidebar
  document.querySelectorAll('.nav-item[data-view]').forEach(el => {
    el.classList.toggle('active', el.dataset.view === view);
  });
  // Bottom nav
  document.querySelectorAll('.bottom-nav-item[data-view]').forEach(el => {
    el.classList.toggle('active', el.dataset.view === view);
  });
}

/* ============================================================
   Landing page interactions
   ============================================================ */

function setTopic(topic) {
  const input = document.getElementById('topic-input');
  if (input) {
    input.value = topic;
    input.focus();
  }
}

async function startGeneration() {
  const input = document.getElementById('topic-input');
  const topic = input ? input.value.trim() : '';
  if (!topic) {
    showToast('Please enter a topic first!', 'warning');
    input && input.focus();
    return;
  }

  const settings = Store.getSettings();
  if (!settings.apiKey) {
    showToast('Add your OpenRouter API key in Settings first.', 'warning');
    navigate('settings');
    return;
  }

  navigate('generation');
  _runGenerationFlow(topic, settings.defaultDifficulty || 'beginner', settings.minutesPerDay || 30);
}

async function _runGenerationFlow(topic, difficulty, minutesPerDay) {
  const steps = document.querySelectorAll('.gen-step');
  const progressBar = document.getElementById('gen-progress-bar');
  const errorDiv = document.getElementById('gen-error');
  const errorMsg = document.getElementById('gen-error-msg');

  let stepIndex = 0;
  const totalSteps = steps.length;

  // Animate steps
  function advanceStep(idx) {
    steps.forEach((s, i) => {
      s.classList.remove('active', 'done');
      if (i < idx) s.classList.add('done');
      if (i === idx) s.classList.add('active');
    });
    const pct = Math.min(Math.round(((idx + 0.5) / totalSteps) * 100), 95);
    progressBar.style.width = pct + '%';
  }

  // Start step animation loop
  advanceStep(0);
  const stepTimer = setInterval(() => {
    stepIndex = Math.min(stepIndex + 1, totalSteps - 1);
    advanceStep(stepIndex);
  }, 1500);

  try {
    const courseData = await generateCourse(topic, difficulty, minutesPerDay);

    clearInterval(stepTimer);
    steps.forEach(s => s.classList.add('done'));
    progressBar.style.width = '100%';

    processCourseData(courseData, topic, difficulty);
  } catch (err) {
    clearInterval(stepTimer);
    console.error('Course generation error:', err);
    errorMsg.textContent = err.message || 'An error occurred. Please try again.';
    errorDiv.classList.remove('hidden');
  }
}

function processCourseData(data, topic, difficulty) {
  try {
    if (!data || !data.modules || !data.modules.length) {
      throw new Error('Invalid course data received from AI. Please try again.');
    }

    const courseId = generateId();
    const now = Date.now();

    const modules = data.modules.map((mod, modIdx) => {
      const modId = generateId();
      const lessons = (mod.lessons || []).map((lesson, lessonIdx) => {
        const lessonId = generateId();
        return {
          id: lessonId,
          moduleId: modId,
          courseId: courseId,
          title: lesson.title || `Lesson ${lessonIdx + 1}`,
          description: lesson.description || '',
          order: lessonIdx + 1,
          estimatedMinutes: lesson.estimatedMinutes || 15,
          status: modIdx === 0 && lessonIdx === 0 ? 'available' : 'locked',
          youtubeSearchQuery: lesson.youtubeSearchQuery || lesson.title,
          content: null,
          miniProject: null,
          quiz: null,
        };
      });

      return {
        id: modId,
        courseId: courseId,
        title: mod.title || `Module ${modIdx + 1}`,
        description: mod.description || '',
        order: modIdx + 1,
        estimatedHours: mod.estimatedHours || 2,
        status: modIdx === 0 ? 'in_progress' : 'locked',
        lessons,
      };
    });

    const course = {
      id: courseId,
      title: data.title || topic,
      description: data.description || `A comprehensive course on ${topic}`,
      topic,
      difficulty: difficulty || 'beginner',
      estimatedWeeks: data.estimatedWeeks || 4,
      generatedAt: now,
      lastAccessedAt: now,
      completedLessons: [],
      completedModules: [],
      progressPercent: 0,
      modules,
    };

    Store.addCourse(course);
    showToast(`"${course.title}" is ready!`, 'success');
    navigate('course-home', { courseId: course.id });
  } catch (err) {
    console.error('Process course data error:', err);
    const errorDiv = document.getElementById('gen-error');
    const errorMsg = document.getElementById('gen-error-msg');
    if (errorDiv && errorMsg) {
      errorMsg.textContent = err.message;
      errorDiv.classList.remove('hidden');
    } else {
      navigate('landing');
      showToast(err.message, 'error');
    }
  }
}

/* ============================================================
   Lesson content loader (lazy)
   ============================================================ */

async function loadLessonContent() {
  const { currentLesson, currentCourse } = state;
  if (!currentLesson || !currentCourse) return;

  try {
    const result = await generateLessonContent(
      currentLesson.title,
      currentLesson.description,
      currentCourse.title,
      false
    );

    if (!result || !result.content) {
      throw new Error('Lesson content generation returned empty result.');
    }

    Store.updateLesson(currentCourse.id, currentLesson.id, {
      content: result.content,
      miniProject: result.miniProject || null,
    });

    // Refresh lesson from store
    const updatedCourse = Store.getCourse(currentCourse.id);
    state.currentCourse = updatedCourse;
    state.currentLesson = findLesson(updatedCourse, currentLesson.id);

    // Re-render only if still on lesson view
    if (state.currentView === 'lesson') {
      render();
    }
  } catch (err) {
    console.error('Lesson content load error:', err);
    showToast('Failed to load lesson: ' + err.message, 'error');
    // Show error state in loading area
    const loadingEl = document.getElementById('lesson-loading-state');
    if (loadingEl) {
      loadingEl.innerHTML = `
        <div style="color:var(--danger);padding:1rem;text-align:center;">
          <div style="font-size:1.5rem;margin-bottom:0.5rem;">⚠</div>
          <div style="font-weight:700;margin-bottom:0.5rem;">Failed to Load Lesson</div>
          <div style="font-size:0.9rem;margin-bottom:1rem;color:var(--text-muted)">${escHtml(err.message)}</div>
          <button class="btn btn-primary" onclick="loadLessonContent()">Retry</button>
        </div>
      `;
    }
  }
}

/* ============================================================
   Module toggle
   ============================================================ */

function toggleModule(moduleId) {
  const listEl = document.getElementById(`lessons-${moduleId}`);
  const headerEl = document.querySelector(`#module-${moduleId} .module-header`);
  const expandIcon = headerEl ? headerEl.querySelector('.module-expand-icon') : null;

  if (!listEl) return;

  const isOpen = listEl.classList.contains('open');
  listEl.classList.toggle('open', !isOpen);
  if (expandIcon) expandIcon.classList.toggle('open', !isOpen);
}

/* ============================================================
   Open a lesson
   ============================================================ */

function openLesson(courseId, lessonId) {
  navigate('lesson', { courseId, lessonId });
}

/* ============================================================
   Settings save
   ============================================================ */

function saveSettings() {
  const apiKey = document.getElementById('setting-api-key');
  const model = document.getElementById('setting-model');
  const minutes = document.getElementById('setting-minutes');
  const difficulty = document.getElementById('setting-difficulty');

  Store.saveSettings({
    apiKey: apiKey ? apiKey.value.trim() : '',
    model: model ? (model.value.trim() || 'meta-llama/llama-3.3-70b-instruct:free') : 'meta-llama/llama-3.3-70b-instruct:free',
    minutesPerDay: minutes ? parseInt(minutes.value, 10) : 30,
    defaultDifficulty: difficulty ? difficulty.value : 'beginner',
  });

  showToast('Settings saved!', 'success');
}

/* ============================================================
   Reset progress
   ============================================================ */

function confirmResetProgress() {
  const ok = window.confirm(
    'Are you sure? This will reset ALL your XP, streaks, and lesson completions. This cannot be undone.'
  );
  if (ok) {
    Store.resetAll();
    showToast('All progress has been reset.', 'warning');
    navigate('dashboard');
  }
}

/* ============================================================
   Delete course
   ============================================================ */

function deleteCourse(event, courseId) {
  event.stopPropagation();
  const course = Store.getCourse(courseId);
  const title = course ? course.title : 'this course';
  const ok = window.confirm(`Delete "${title}"? This cannot be undone.`);
  if (ok) {
    Store.deleteCourse(courseId);
    showToast(`"${title}" deleted.`, 'info');
    // Re-render current view
    if (state.currentView === 'course-home' && state.currentCourse && state.currentCourse.id === courseId) {
      navigate('my-courses');
    } else {
      render();
    }
  }
}

/* ============================================================
   Utility helpers
   ============================================================ */

function findLesson(course, lessonId) {
  if (!course || !course.modules) return null;
  for (const mod of course.modules) {
    const lesson = (mod.lessons || []).find(l => l.id === lessonId);
    if (lesson) return lesson;
  }
  return null;
}

function generateId() {
  return Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
}

/* ============================================================
   Toast notifications
   ============================================================ */

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';
    setTimeout(() => toast.remove(), 350);
  }, 3500);
}

/* ============================================================
   Landing placeholder animation
   ============================================================ */

function initPlaceholderAnimation() {
  const input = document.getElementById('topic-input');
  if (!input) return;

  const placeholders = [
    'Teach me machine learning...',
    'I want to learn Japanese...',
    'How do black holes work?',
    'Get me to USACO Silver...',
    'Explain quantum computing...',
    'Teach me guitar from scratch...',
  ];

  let idx = 0;
  let charIdx = 0;
  let deleting = false;
  let paused = false;

  function tick() {
    if (document.activeElement === input) {
      setTimeout(tick, 200);
      return;
    }

    const current = placeholders[idx];

    if (paused) {
      paused = false;
      deleting = true;
      setTimeout(tick, 1200);
      return;
    }

    if (!deleting) {
      charIdx++;
      input.placeholder = current.slice(0, charIdx);
      if (charIdx >= current.length) {
        paused = true;
        setTimeout(tick, 100);
        return;
      }
      setTimeout(tick, 60);
    } else {
      charIdx--;
      input.placeholder = current.slice(0, charIdx);
      if (charIdx <= 0) {
        deleting = false;
        idx = (idx + 1) % placeholders.length;
        setTimeout(tick, 400);
        return;
      }
      setTimeout(tick, 35);
    }
  }

  tick();
}

/* ============================================================
   DOMContentLoaded — bootstrap
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  // Wire up landing input Enter key
  const topicInput = document.getElementById('topic-input');
  if (topicInput) {
    topicInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') startGeneration();
    });
  }

  // Start placeholder animation
  initPlaceholderAnimation();

  // Decide initial view
  const courses = Store.getCourses();
  if (courses.length > 0) {
    navigate('dashboard');
  } else {
    navigate('landing');
  }
});
