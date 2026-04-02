/* ============================================================
   views.js — All page renderers
   ============================================================ */

/* ============================================================
   Helper utilities
   ============================================================ */

function formatRelativeDate(ts) {
  if (!ts) return 'Never';
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

function getModuleTitle(course, moduleId) {
  const mod = course.modules.find(m => m.id === moduleId);
  return mod ? mod.title : 'Unknown Module';
}

function getDailyTasks(courses, minutesPerDay) {
  const tasks = [];
  let totalMins = 0;
  for (const course of courses) {
    for (const mod of course.modules) {
      for (const lesson of mod.lessons) {
        if (lesson.status === 'available') {
          if (totalMins + lesson.estimatedMinutes <= minutesPerDay + 15) {
            tasks.push({ lesson, course, mod });
            totalMins += lesson.estimatedMinutes;
          }
        }
      }
    }
  }
  return tasks;
}

function renderCourseCard(course, showDelete = true) {
  const progress = course.progressPercent || 0;
  const diffBadge = `badge-${course.difficulty || 'beginner'}`;
  const modCount = course.modules ? course.modules.length : 0;
  const lessonCount = course.modules
    ? course.modules.reduce((sum, m) => sum + (m.lessons ? m.lessons.length : 0), 0)
    : 0;

  const deleteBtn = showDelete
    ? `<button class="delete-course-btn" onclick="deleteCourse(event, '${course.id}')" title="Delete course">✕</button>`
    : '';

  return `
    <div class="course-card" onclick="navigate('course-home', { courseId: '${course.id}' })">
      ${deleteBtn}
      <div class="course-card-title">${escHtml(course.title)}</div>
      <div class="course-card-desc">${escHtml(course.description || '')}</div>
      <div class="course-card-meta">
        <span>${modCount} modules</span>
        <span>${lessonCount} lessons</span>
        ${course.estimatedWeeks ? `<span>${course.estimatedWeeks}w</span>` : ''}
      </div>
      <span class="badge ${diffBadge}">${course.difficulty || 'beginner'}</span>
      <div class="course-progress-wrap" style="margin-top:0.75rem;">
        <div class="course-progress-bar" style="width:${progress}%"></div>
      </div>
      <div class="progress-text">
        <span>${progress}% complete</span>
        <span>${formatRelativeDate(course.lastAccessedAt)}</span>
      </div>
    </div>
  `;
}

function renderModuleNode(mod, course, expandedModuleId) {
  const isExpanded = expandedModuleId === mod.id || mod.status === 'in_progress';
  const statusClass = `status-${mod.status}`;
  const badgeClass = mod.status === 'locked' ? 'locked' : mod.status;
  const badgeContent = mod.status === 'completed' ? '✓' : mod.order;
  const expandIcon = mod.status !== 'locked' ? `<span class="module-expand-icon${isExpanded ? ' open' : ''}">▼</span>` : '';

  const completedLessons = mod.lessons.filter(l => l.status === 'completed').length;
  const totalLessons = mod.lessons.length;
  const totalHours = mod.estimatedHours || 0;

  const clickHandler = mod.status !== 'locked'
    ? `onclick="toggleModule('${mod.id}')"`
    : '';

  const lessonsHTML = mod.lessons.map(lesson => renderLessonRow(lesson, mod)).join('');

  return `
    <div class="module-node-wrap">
      <div class="module-node" id="module-${mod.id}">
        <div class="module-header ${statusClass}" ${clickHandler}>
          <div class="module-num-badge ${badgeClass}">${badgeContent}</div>
          <div class="module-info">
            <div class="module-title">${escHtml(mod.title)}</div>
            <div class="module-meta">
              <span>${totalLessons} lessons</span>
              <span>${totalHours}h</span>
              <span>${completedLessons}/${totalLessons} done</span>
            </div>
          </div>
          ${expandIcon}
        </div>
        <div class="module-lessons-list${isExpanded ? ' open' : ''}" id="lessons-${mod.id}">
          ${lessonsHTML}
        </div>
      </div>
    </div>
  `;
}

function renderLessonRow(lesson, mod) {
  const isLocked = lesson.status === 'locked';
  const isCompleted = lesson.status === 'completed';
  const icon = isLocked ? '🔒' : isCompleted ? '✓' : '▶';
  const lockedClass = isLocked ? ' locked-row' : '';
  const xpBadge = isCompleted ? '<span class="xp-badge">+50 XP</span>' : '';

  const clickHandler = !isLocked
    ? `onclick="openLesson('${lesson.courseId}', '${lesson.id}')"`
    : '';

  return `
    <div class="lesson-row${lockedClass}" ${clickHandler}>
      <span class="lesson-status-icon">${icon}</span>
      <div class="lesson-row-info">
        <div class="lesson-row-title">${escHtml(lesson.title)}</div>
        <div class="lesson-row-meta">${lesson.estimatedMinutes} min</div>
      </div>
      ${xpBadge}
    </div>
  `;
}

function renderYouTubeCard(query, num) {
  const encoded = encodeURIComponent(query);
  const url = `https://www.youtube.com/results?search_query=${encoded}`;
  return `
    <div class="yt-card">
      <div class="yt-logo">▶</div>
      <div class="yt-query">${escHtml(query)}</div>
      <a href="${url}" target="_blank" rel="noopener noreferrer" class="yt-link">
        Search on YouTube →
      </a>
    </div>
  `;
}

function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ============================================================
   Dashboard
   ============================================================ */

function renderDashboard() {
  const courses = Store.getCourses();
  const progress = Store.getProgress();
  const settings = Store.getSettings();
  const levelInfo = Store.getLevelInfo(progress.totalXP || 0);
  const streak = progress.streak || { current: 0, longest: 0 };

  if (!courses.length) {
    return `
      <div class="page-container">
        <div class="page-header">
          <h1 class="page-title">Dashboard</h1>
        </div>
        <div class="empty-state">
          <div class="empty-icon">✦</div>
          <div class="empty-title">Welcome to CosmendAI!</div>
          <div class="empty-desc">Build your first AI-powered course to start learning and tracking your progress.</div>
          <button class="btn btn-primary" onclick="navigate('landing')">Build My First Course →</button>
        </div>
      </div>
    `;
  }

  // Streak banner
  const streakHTML = `
    <div class="streak-banner">
      <div>
        <div class="streak-number">🔥 ${streak.current}</div>
        <div class="streak-label">Day Streak</div>
      </div>
      <div>
        <div class="streak-text">Keep it up! You're on a ${streak.current}-day learning streak.</div>
        <div style="color:var(--text-muted);font-size:0.82rem;margin-top:0.3rem;">Best: ${streak.longest} days</div>
      </div>
    </div>
  `;

  // Stats row
  const totalLessonsDone = progress.completedLessonIds ? progress.completedLessonIds.length : 0;
  const statsHTML = `
    <div class="stats-row">
      <div class="stat-card">
        <div class="stat-value">${(progress.totalXP || 0).toLocaleString()}</div>
        <div class="stat-label">Total XP</div>
      </div>
      <div class="stat-card">
        <div class="stat-value" style="font-size:1.1rem;color:var(--accent-light)">${levelInfo.name}</div>
        <div class="stat-label">Lvl ${levelInfo.level + 1}</div>
        <div class="level-bar-wrap">
          <div class="level-bar" style="width:${levelInfo.progress}%"></div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${courses.length}</div>
        <div class="stat-label">Courses</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${totalLessonsDone}</div>
        <div class="stat-label">Lessons Done</div>
      </div>
    </div>
  `;

  // Daily tasks
  const tasks = getDailyTasks(courses, settings.minutesPerDay || 30);
  let dailyHTML = '';
  if (tasks.length) {
    const taskItems = tasks.map(({ lesson, course }) => `
      <div class="task-item" onclick="openLesson('${course.id}', '${lesson.id}')">
        <div class="task-info">
          <div class="task-title">${escHtml(lesson.title)}</div>
          <div class="task-meta">${escHtml(course.title)} • ${lesson.estimatedMinutes} min</div>
        </div>
        <span class="task-xp">+50 XP</span>
      </div>
    `).join('');
    dailyHTML = `
      <div class="daily-tasks">
        <div class="section-title">Today's Tasks</div>
        ${taskItems}
      </div>
    `;
  }

  // Continue learning
  const sortedCourses = [...courses].sort((a, b) => (b.lastAccessedAt || 0) - (a.lastAccessedAt || 0));
  const continueHTML = `
    <div class="continue-section">
      <div class="section-title">Continue Learning</div>
      <div class="course-cards-grid">
        ${sortedCourses.slice(0, 4).map(c => renderCourseCard(c, false)).join('')}
      </div>
    </div>
  `;

  return `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Dashboard</h1>
        <p class="page-subtitle">Welcome back — keep the momentum going.</p>
      </div>
      ${streakHTML}
      ${statsHTML}
      ${dailyHTML}
      ${continueHTML}
    </div>
  `;
}

/* ============================================================
   My Courses
   ============================================================ */

function renderMyCourses() {
  const courses = Store.getCourses();

  if (!courses.length) {
    return `
      <div class="page-container">
        <div class="my-courses-header">
          <div class="page-header" style="margin-bottom:0">
            <h1 class="page-title">My Courses</h1>
          </div>
          <button class="btn btn-primary" onclick="navigate('landing')">＋ New Course</button>
        </div>
        <div class="empty-state">
          <div class="empty-icon">◈</div>
          <div class="empty-title">No courses yet</div>
          <div class="empty-desc">Build your first AI-powered course to get started.</div>
          <button class="btn btn-primary" onclick="navigate('landing')">Build My First Course →</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="page-container">
      <div class="my-courses-header">
        <div>
          <h1 class="page-title">My Courses</h1>
          <p class="page-subtitle">${courses.length} course${courses.length !== 1 ? 's' : ''} in your library</p>
        </div>
        <button class="btn btn-primary" onclick="navigate('landing')">＋ New Course</button>
      </div>
      <div class="course-cards-grid">
        ${courses.map(c => renderCourseCard(c, true)).join('')}
      </div>
    </div>
  `;
}

/* ============================================================
   Course Home
   ============================================================ */

function renderCourseHome(course) {
  if (!course) {
    return `<div class="page-container"><p style="color:var(--text-muted)">Course not found.</p></div>`;
  }

  const progress = course.progressPercent || 0;
  const lessonCount = course.modules
    ? course.modules.reduce((sum, m) => sum + (m.lessons ? m.lessons.length : 0), 0)
    : 0;
  const completedCount = course.modules
    ? course.modules.reduce((sum, m) => sum + (m.lessons ? m.lessons.filter(l => l.status === 'completed').length : 0), 0)
    : 0;

  // Determine which module to auto-expand (the in_progress one)
  const inProgressMod = course.modules ? course.modules.find(m => m.status === 'in_progress') : null;
  const expandedId = inProgressMod ? inProgressMod.id : null;

  const modulesHTML = (course.modules || []).map((mod, idx) => {
    const connectorStatus = mod.status === 'completed' ? 'done' : mod.status === 'in_progress' ? 'active' : '';
    const connector = idx > 0
      ? `<div class="module-connector ${connectorStatus}"></div>`
      : '';
    return connector + renderModuleNode(mod, course, expandedId);
  }).join('');

  return `
    <div class="page-container">
      <div class="course-home-header">
        <button class="course-home-back btn btn-ghost" onclick="navigate('my-courses')">← My Courses</button>
        <div class="course-home-info">
          <h1 class="course-home-title">${escHtml(course.title)}</h1>
          <div class="course-home-meta">
            <span class="badge badge-${course.difficulty || 'beginner'}">${course.difficulty || 'beginner'}</span>
            <span>${course.modules ? course.modules.length : 0} modules</span>
            <span>${lessonCount} lessons</span>
            <span>${completedCount}/${lessonCount} completed</span>
            <span>${progress}% done</span>
            ${course.estimatedWeeks ? `<span>~${course.estimatedWeeks} weeks</span>` : ''}
          </div>
        </div>
      </div>
      <div class="course-progress-wrap" style="margin-bottom:2rem;height:6px;">
        <div class="course-progress-bar" style="width:${progress}%"></div>
      </div>
      <div class="module-map">
        ${modulesHTML}
      </div>
    </div>
  `;
}

/* ============================================================
   Lesson Page
   ============================================================ */

function renderLesson(lesson, course) {
  if (!lesson || !course) {
    return `<div class="page-container"><p style="color:var(--text-muted)">Lesson not found.</p></div>`;
  }

  const modTitle = getModuleTitle(course, lesson.moduleId);
  const isCompleted = lesson.status === 'completed';

  let bodyHTML = '';

  if (!lesson.content) {
    // Loading skeleton
    bodyHTML = `
      <div id="lesson-loading-state">
        <div class="skeleton-block" style="height:1.5rem;width:60%;margin-bottom:1rem;"></div>
        <div class="skeleton-block" style="height:1rem;width:90%;"></div>
        <div class="skeleton-block" style="height:1rem;width:80%;"></div>
        <div class="skeleton-block" style="height:1rem;width:85%;"></div>
        <div class="skeleton-block" style="height:1.5rem;width:50%;margin-top:1.5rem;margin-bottom:1rem;"></div>
        <div class="skeleton-block" style="height:1rem;width:75%;"></div>
        <div class="skeleton-block" style="height:1rem;width:88%;"></div>
        <div class="skeleton-block" style="height:1rem;width:70%;"></div>
        <div class="skeleton-block" style="height:1rem;width:82%;"></div>
        <div class="skeleton-block" style="height:1.5rem;width:55%;margin-top:1.5rem;margin-bottom:1rem;"></div>
        <div class="skeleton-block" style="height:1rem;width:92%;"></div>
        <div class="skeleton-block" style="height:1rem;width:78%;"></div>
      </div>
    `;
  } else {
    // YouTube cards
    const ytQueries = buildYTQueries(lesson);
    const ytHTML = `
      <div class="youtube-section">
        <div class="section-title" style="font-size:0.95rem;margin-bottom:0.75rem;">📺 Watch & Learn</div>
        <div class="yt-cards-grid">
          ${ytQueries.map((q, i) => renderYouTubeCard(q, i + 1)).join('')}
        </div>
      </div>
    `;

    // Mini project
    let projectHTML = '';
    if (lesson.miniProject) {
      const p = lesson.miniProject;
      const stepsHTML = (p.steps || []).map((step, i) => `
        <li class="mini-project-step">
          <span class="step-num">${i + 1}</span>
          <span>${escHtml(step)}</span>
        </li>
      `).join('');
      projectHTML = `
        <div class="mini-project-section">
          <span class="mini-project-tag">Mini Project</span>
          <div class="mini-project-title">${escHtml(p.title)}</div>
          <div class="mini-project-desc">${escHtml(p.description)}</div>
          <ul class="mini-project-steps">${stepsHTML}</ul>
          ${p.expectedOutcome ? `<div class="mini-project-outcome">✓ ${escHtml(p.expectedOutcome)}</div>` : ''}
        </div>
      `;
    }

    // Quiz CTA
    const quizLabel = isCompleted ? 'Retake Quiz' : 'Take Quiz → +100 XP';
    const quizCTA = `
      <div class="quiz-cta">
        <div>
          <div class="quiz-cta-text">${isCompleted ? 'Quiz Completed' : 'Ready to test your knowledge?'}</div>
          <div class="quiz-cta-sub">5 questions • ~5 min • +100 XP on pass</div>
        </div>
        <button class="btn btn-primary" onclick="openQuiz('${course.id}', '${lesson.id}')">
          ${quizLabel}
        </button>
      </div>
    `;

    bodyHTML = `
      <div class="lesson-content">${lesson.content}</div>
      ${ytHTML}
      ${projectHTML}
      ${quizCTA}
    `;
  }

  return `
    <div class="page-container">
      <div class="lesson-header">
        <button class="lesson-header-back btn btn-ghost" onclick="navigate('course-home', { courseId: '${course.id}' })">
          ← Course
        </button>
        <div class="lesson-header-info">
          <div class="lesson-module-label">${escHtml(modTitle)}</div>
          <h1 class="lesson-title">${escHtml(lesson.title)}</h1>
          <div class="lesson-header-meta">
            <span class="lesson-time">${lesson.estimatedMinutes} min read</span>
            <span class="xp-reward-badge">+50 XP on completion</span>
            ${isCompleted ? '<span class="badge badge-beginner" style="background:var(--success-dim);color:var(--success);">✓ Completed</span>' : ''}
          </div>
        </div>
      </div>
      ${bodyHTML}
    </div>
  `;
}

function buildYTQueries(lesson) {
  const base = lesson.youtubeSearchQuery || lesson.title;
  return [base, `${lesson.title} tutorial`, `${lesson.title} explained`];
}

/* ============================================================
   Progress Page
   ============================================================ */

function renderProgress() {
  const progress = Store.getProgress();
  const courses = Store.getCourses();
  const xp = progress.totalXP || 0;
  const levelInfo = Store.getLevelInfo(xp);
  const streak = progress.streak || { current: 0, longest: 0 };
  const completedCount = progress.completedLessonIds ? progress.completedLessonIds.length : 0;
  const quizPassRate = Store.getQuizPassRate();

  let totalLessons = 0;
  for (const c of courses) {
    for (const m of c.modules || []) totalLessons += (m.lessons || []).length;
  }
  const overallPct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  // Level card
  const levelCardHTML = `
    <div class="level-card">
      <div class="level-big-num">${levelInfo.level + 1}</div>
      <div class="level-name">${levelInfo.name}</div>
      <div class="level-bar-wrap">
        <div class="level-bar" style="width:${levelInfo.progress}%"></div>
      </div>
      <div class="level-xp-label">${xp.toLocaleString()} XP • ${levelInfo.xpToNext} XP to next level</div>
    </div>
  `;

  // Streak card
  const streakCardHTML = `
    <div class="streak-card">
      <div class="streak-big">🔥</div>
      <div class="streak-big-num">${streak.current}</div>
      <div class="streak-card-label">Day Streak</div>
      <div class="streak-best">Best: ${streak.longest || 0} days</div>
    </div>
  `;

  // Stats grid
  const statsHTML = `
    <div class="progress-stats-grid">
      <div class="stat-card">
        <div class="stat-value">${courses.length}</div>
        <div class="stat-label">Courses</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${completedCount}</div>
        <div class="stat-label">Lessons Done</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${overallPct}%</div>
        <div class="stat-label">Overall Progress</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${quizPassRate !== null ? quizPassRate + '%' : '—'}</div>
        <div class="stat-label">Quiz Pass Rate</div>
      </div>
    </div>
  `;

  // Per-course progress
  const courseListHTML = courses.length ? `
    <div class="section-title">Course Progress</div>
    <div class="progress-course-list">
      ${courses.map(course => {
        const cp = course.progressPercent || 0;
        const lessonsDone = (course.modules || []).reduce((sum, m) =>
          sum + (m.lessons || []).filter(l => l.status === 'completed').length, 0);
        const lessonsTotal = (course.modules || []).reduce((sum, m) =>
          sum + (m.lessons || []).length, 0);
        return `
          <div class="progress-course-item">
            <div class="progress-course-title">${escHtml(course.title)}</div>
            <div class="progress-course-meta">${lessonsDone}/${lessonsTotal} lessons • ${cp}% complete</div>
            <div class="course-progress-wrap">
              <div class="course-progress-bar" style="width:${cp}%"></div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  ` : '';

  return `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Progress</h1>
        <p class="page-subtitle">Your learning journey at a glance.</p>
      </div>
      <div class="progress-top-grid">
        ${levelCardHTML}
        ${streakCardHTML}
      </div>
      ${statsHTML}
      ${courseListHTML}
    </div>
  `;
}

/* ============================================================
   Settings Page
   ============================================================ */

function renderSettings() {
  const s = Store.getSettings();

  return `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Settings</h1>
        <p class="page-subtitle">Configure your learning experience.</p>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">API Configuration</div>

        <div class="setting-row">
          <label class="setting-label" for="setting-api-key">OpenRouter API Key</label>
          <input
            type="password"
            id="setting-api-key"
            class="setting-input"
            value="${escHtml(s.apiKey || '')}"
            placeholder="sk-or-..."
            autocomplete="off"
          />
          <div class="setting-helper">
            Get your free key at <a href="https://openrouter.ai" target="_blank" rel="noopener">openrouter.ai</a> → Sign in → Keys.
            Stored locally in your browser, never shared.
          </div>
        </div>

        <div class="setting-row">
          <label class="setting-label" for="setting-model">AI Model</label>
          <input
            type="text"
            id="setting-model"
            class="setting-input"
            value="${escHtml(s.model || 'meta-llama/llama-3.3-70b-instruct:free')}"
            placeholder="meta-llama/llama-3.3-70b-instruct:free"
          />
          <div class="setting-helper">
            Enter your model ID. The default is AcreeAI free — enter the exact model ID from
            <a href="https://openrouter.ai/models" target="_blank" rel="noopener">OpenRouter models</a>.
          </div>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">Learning Preferences</div>

        <div class="setting-row">
          <label class="setting-label" for="setting-minutes">Daily Learning Time</label>
          <select id="setting-minutes" class="setting-input">
            <option value="15" ${s.minutesPerDay === 15 ? 'selected' : ''}>15 minutes</option>
            <option value="30" ${(s.minutesPerDay === 30 || !s.minutesPerDay) ? 'selected' : ''}>30 minutes</option>
            <option value="45" ${s.minutesPerDay === 45 ? 'selected' : ''}>45 minutes</option>
            <option value="60" ${s.minutesPerDay === 60 ? 'selected' : ''}>60 minutes</option>
            <option value="90" ${s.minutesPerDay === 90 ? 'selected' : ''}>90 minutes</option>
          </select>
        </div>

        <div class="setting-row">
          <label class="setting-label" for="setting-difficulty">Default Difficulty</label>
          <select id="setting-difficulty" class="setting-input">
            <option value="beginner" ${s.defaultDifficulty === 'beginner' ? 'selected' : ''}>Beginner</option>
            <option value="intermediate" ${s.defaultDifficulty === 'intermediate' ? 'selected' : ''}>Intermediate</option>
            <option value="advanced" ${s.defaultDifficulty === 'advanced' ? 'selected' : ''}>Advanced</option>
          </select>
        </div>
      </div>

      <div class="settings-section danger-zone">
        <div class="settings-section-title" style="color:var(--danger)">Danger Zone</div>
        <div class="setting-row">
          <button class="btn btn-danger" onclick="confirmResetProgress()">
            Reset All Progress
          </button>
          <div class="setting-helper" style="margin-top:0.5rem;">
            This will reset all XP, streaks, lesson completions, and regenerate content markers. Cannot be undone.
          </div>
        </div>
      </div>

      <div class="settings-save-row">
        <button class="btn btn-primary" onclick="saveSettings()">Save Settings</button>
      </div>
    </div>
  `;
}
