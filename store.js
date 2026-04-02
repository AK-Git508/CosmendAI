/* ============================================================
   store.js — localStorage persistence layer
   ============================================================ */

const KEYS = {
  COURSES: 'cosmend_courses',
  PROGRESS: 'cosmend_progress',
  SETTINGS: 'cosmend_settings',
};

const LEVEL_THRESHOLDS = [0, 100, 300, 600, 1000, 1500, 2200, 3000, 4000, 5500];
const LEVEL_NAMES = [
  'Novice', 'Apprentice', 'Explorer', 'Scholar', 'Expert',
  'Master', 'Sage', 'Virtuoso', 'Legend', 'Grandmaster'
];

/* ============================================================
   Default structures
   ============================================================ */

function defaultProgress() {
  return {
    totalXP: 0,
    currentLevel: 0,
    streak: { current: 0, longest: 0, lastDate: null },
    completedLessonIds: [],
    quizAttempts: [],
    xpHistory: [],
  };
}

function defaultSettings() {
  return {
    apiKey: '',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    minutesPerDay: 30,
    defaultDifficulty: 'beginner',
  };
}

/* ============================================================
   Raw read/write helpers
   ============================================================ */

function _read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.error('Store read error:', key, e);
    return fallback;
  }
}

function _write(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error('Store write error:', key, e);
  }
}

/* ============================================================
   Store API — Settings
   ============================================================ */

const Store = {
  /* ---- Settings ---- */
  getSettings() {
    return Object.assign(defaultSettings(), _read(KEYS.SETTINGS, {}));
  },

  saveSettings(partial) {
    const current = this.getSettings();
    const updated = Object.assign(current, partial);
    _write(KEYS.SETTINGS, updated);
    return updated;
  },

  /* ---- Progress ---- */
  getProgress() {
    return Object.assign(defaultProgress(), _read(KEYS.PROGRESS, {}));
  },

  saveProgress(data) {
    _write(KEYS.PROGRESS, data);
  },

  addXP(amount) {
    const p = this.getProgress();
    p.totalXP = (p.totalXP || 0) + amount;
    p.xpHistory.push({ amount, ts: Date.now() });
    p.currentLevel = this.calcLevel(p.totalXP);
    this.updateStreak(p);
    this.saveProgress(p);
    return p;
  },

  calcLevel(xp) {
    let level = 0;
    for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
      if (xp >= LEVEL_THRESHOLDS[i]) level = i;
      else break;
    }
    return level;
  },

  getLevelInfo(xp) {
    const level = this.calcLevel(xp);
    const name = LEVEL_NAMES[level];
    const currentThreshold = LEVEL_THRESHOLDS[level];
    const nextThreshold = LEVEL_THRESHOLDS[level + 1] || LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1];
    const progress = level >= LEVEL_THRESHOLDS.length - 1
      ? 100
      : Math.round(((xp - currentThreshold) / (nextThreshold - currentThreshold)) * 100);
    return { level, name, currentThreshold, nextThreshold, progress, xpToNext: Math.max(0, nextThreshold - xp) };
  },

  updateStreak(p) {
    const today = new Date().toDateString();
    if (!p.streak) p.streak = { current: 0, longest: 0, lastDate: null };
    if (p.streak.lastDate === today) return; // already counted today
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    if (p.streak.lastDate === yesterday) {
      p.streak.current += 1;
    } else {
      p.streak.current = 1;
    }
    p.streak.lastDate = today;
    if (p.streak.current > (p.streak.longest || 0)) {
      p.streak.longest = p.streak.current;
    }
  },

  markLessonComplete(lessonId) {
    const p = this.getProgress();
    if (!p.completedLessonIds.includes(lessonId)) {
      p.completedLessonIds.push(lessonId);
    }
    this.saveProgress(p);
  },

  recordQuizAttempt(attempt) {
    const p = this.getProgress();
    p.quizAttempts = p.quizAttempts || [];
    p.quizAttempts.push(attempt);
    this.saveProgress(p);
  },

  getQuizPassRate() {
    const p = this.getProgress();
    const attempts = p.quizAttempts || [];
    if (!attempts.length) return null;
    const passed = attempts.filter(a => a.passed).length;
    return Math.round((passed / attempts.length) * 100);
  },

  /* ---- Courses ---- */
  getCourses() {
    return _read(KEYS.COURSES, []);
  },

  saveCourses(courses) {
    _write(KEYS.COURSES, courses);
  },

  getCourse(id) {
    return this.getCourses().find(c => c.id === id) || null;
  },

  addCourse(course) {
    const courses = this.getCourses();
    courses.unshift(course);
    this.saveCourses(courses);
    return course;
  },

  updateCourse(courseId, partial) {
    const courses = this.getCourses();
    const idx = courses.findIndex(c => c.id === courseId);
    if (idx === -1) return null;
    courses[idx] = Object.assign(courses[idx], partial);
    this.saveCourses(courses);
    return courses[idx];
  },

  deleteCourse(courseId) {
    const courses = this.getCourses().filter(c => c.id !== courseId);
    this.saveCourses(courses);
  },

  updateLesson(courseId, lessonId, partial) {
    const courses = this.getCourses();
    const courseIdx = courses.findIndex(c => c.id === courseId);
    if (courseIdx === -1) return;
    const course = courses[courseIdx];
    for (const mod of course.modules) {
      const lessonIdx = mod.lessons.findIndex(l => l.id === lessonId);
      if (lessonIdx !== -1) {
        Object.assign(mod.lessons[lessonIdx], partial);
        this._refreshModuleStatus(mod, course);
        break;
      }
    }
    course.progressPercent = this._calcCourseProgress(course);
    course.lastAccessedAt = Date.now();
    this.saveCourses(courses);
  },

  _refreshModuleStatus(mod, course) {
    const lessons = mod.lessons;
    const allCompleted = lessons.every(l => l.status === 'completed');
    const anyInProgress = lessons.some(l => l.status === 'available' || l.status === 'completed');
    if (allCompleted) {
      mod.status = 'completed';
    } else if (anyInProgress) {
      mod.status = 'in_progress';
    } else {
      mod.status = 'locked';
    }
    // track completed modules array on course
    if (!course.completedModules) course.completedModules = [];
    if (allCompleted && !course.completedModules.includes(mod.id)) {
      course.completedModules.push(mod.id);
    }
  },

  _calcCourseProgress(course) {
    let total = 0;
    let done = 0;
    for (const mod of course.modules) {
      for (const lesson of mod.lessons) {
        total++;
        if (lesson.status === 'completed') done++;
      }
    }
    return total === 0 ? 0 : Math.round((done / total) * 100);
  },

  /* Unlock the next lesson in sequence after a lesson is completed */
  unlockNextLesson(courseId, completedLessonId) {
    const courses = this.getCourses();
    const courseIdx = courses.findIndex(c => c.id === courseId);
    if (courseIdx === -1) return;
    const course = courses[courseIdx];

    // Flatten all lessons in order
    const allLessons = [];
    for (const mod of course.modules) {
      for (const lesson of mod.lessons) {
        allLessons.push({ lesson, mod });
      }
    }

    const idx = allLessons.findIndex(({ lesson }) => lesson.id === completedLessonId);
    if (idx !== -1 && idx + 1 < allLessons.length) {
      const next = allLessons[idx + 1];
      if (next.lesson.status === 'locked') {
        next.lesson.status = 'available';
        this._refreshModuleStatus(next.mod, course);
      }
    }

    course.progressPercent = this._calcCourseProgress(course);
    this.saveCourses(courses);
  },

  /* Reset all progress and lesson statuses */
  resetAll() {
    const courses = this.getCourses();
    for (const course of courses) {
      course.completedLessons = [];
      course.completedModules = [];
      course.progressPercent = 0;
      let firstLesson = true;
      for (const mod of course.modules) {
        mod.status = firstLesson ? 'in_progress' : 'locked';
        for (const lesson of mod.lessons) {
          if (firstLesson) {
            lesson.status = 'available';
            firstLesson = false;
            mod.status = 'in_progress';
          } else {
            lesson.status = 'locked';
          }
          lesson.content = null;
          lesson.miniProject = null;
          lesson.quiz = null;
        }
      }
    }
    this.saveCourses(courses);
    _write(KEYS.PROGRESS, defaultProgress());
  },
};
