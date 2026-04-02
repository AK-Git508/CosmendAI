/* ============================================================
   api.js — OpenRouter API integration
   ============================================================ */

const API_BASE = 'https://openrouter.ai/api/v1/chat/completions';

/* ============================================================
   Robust JSON extraction
   Handles raw JSON, ```json blocks, and bare { } objects
   ============================================================ */

function extractJSON(text) {
  if (!text || typeof text !== 'string') throw new Error('No text to parse');

  // 1. Try direct parse
  try {
    return JSON.parse(text.trim());
  } catch (_) {}

  // 2. Extract from ```json ... ``` or ``` ... ```
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    try {
      return JSON.parse(codeBlockMatch[1].trim());
    } catch (_) {}
  }

  // 3. Find outermost { ... } and parse
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(text.slice(firstBrace, lastBrace + 1));
    } catch (_) {}
  }

  // 4. Find outermost [ ... ]
  const firstBracket = text.indexOf('[');
  const lastBracket = text.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    try {
      return JSON.parse(text.slice(firstBracket, lastBracket + 1));
    } catch (_) {}
  }

  throw new Error('Could not extract valid JSON from AI response. Try again or check your API key.');
}

/* ============================================================
   Core fetch wrapper
   ============================================================ */

async function callAI(messages, { temperature = 0.7, maxTokens = 4096 } = {}) {
  const settings = Store.getSettings();
  const apiKey = settings.apiKey;
  const model = settings.model || 'meta-llama/llama-3.3-70b-instruct:free';

  if (!apiKey) {
    throw new Error('No API key set. Please add your OpenRouter API key in Settings.');
  }

  const response = await fetch(API_BASE, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'HTTP-Referer': window.location.origin,
      'X-Title': 'CosmendAI',
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
  });

  if (!response.ok) {
    let errMsg = `API error ${response.status}`;
    try {
      const errData = await response.json();
      errMsg = errData?.error?.message || errData?.message || errMsg;
    } catch (_) {}
    throw new Error(errMsg);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty response from AI. Please try again.');
  return content;
}

/* ============================================================
   1. generateCourse
   ============================================================ */

async function generateCourse(topic, difficulty, minutesPerDay) {
  const lessonCount = minutesPerDay <= 15 ? 3 : minutesPerDay <= 30 ? 4 : minutesPerDay <= 60 ? 5 : 6;
  const moduleCount = minutesPerDay <= 15 ? 4 : minutesPerDay <= 30 ? 5 : 6;

  const systemPrompt = `You are an expert curriculum designer. Return ONLY valid JSON — no markdown, no explanation, just the raw JSON object. Do not wrap it in code blocks.`;

  const userPrompt = `Create a complete course structure for: "${topic}"
Difficulty: ${difficulty}
Daily learning time: ${minutesPerDay} minutes

Return a JSON object exactly like this:
{
  "title": "Course title",
  "description": "2-3 sentence course description",
  "estimatedWeeks": 4,
  "modules": [
    {
      "title": "Module title",
      "description": "Module description",
      "estimatedHours": 2,
      "lessons": [
        {
          "title": "Lesson title",
          "description": "1-2 sentence lesson description",
          "estimatedMinutes": 15,
          "youtubeSearchQuery": "specific search query for this lesson topic"
        }
      ]
    }
  ]
}

Requirements:
- Create ${moduleCount} modules with ${lessonCount} lessons each
- Each lesson estimatedMinutes should be 10-25 minutes
- Make titles specific and engaging
- youtubeSearchQuery should be a specific search string (not a URL) relevant to that exact lesson
- Ensure a logical progression from beginner to advanced within the ${difficulty} level
- Return ONLY the JSON, nothing else`;

  const raw = await callAI(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { temperature: 0.6, maxTokens: 3000 }
  );

  return extractJSON(raw);
}

/* ============================================================
   2. generateLessonContent
   ============================================================ */

async function generateLessonContent(title, description, courseTitle, simplified = false) {
  const systemPrompt = simplified
    ? `You are a patient tutor explaining concepts to a 15-year-old. Use simple language, lots of analogies, real-world examples, and avoid jargon. Return ONLY a JSON object — no markdown wrapper.`
    : `You are an expert educator writing engaging lesson content. Return ONLY a JSON object — no markdown wrapper, no explanation.`;

  const userPrompt = `Write lesson content for:
Course: "${courseTitle}"
Lesson: "${title}"
Description: "${description}"
${simplified ? 'IMPORTANT: Simplify this content significantly — use ELI15 language, more analogies, shorter sentences.' : ''}

Return a JSON object exactly like this:
{
  "content": "<h2>Introduction</h2><p>...</p><h2>Key Concepts</h2><p>...</p>...",
  "miniProject": {
    "title": "Project title",
    "description": "What the student will build/do",
    "steps": ["Step 1 instruction", "Step 2 instruction", "Step 3 instruction", "Step 4 instruction"],
    "expectedOutcome": "What they will have achieved"
  }
}

Requirements for content:
- Write 600-900 words of educational prose
- Use proper HTML tags: <h2>, <h3>, <p>, <ul>, <li>, <strong>, <em>, <code>, <pre><code>
- Include 3-4 sections with clear headings
- Use concrete examples and analogies
- Include code snippets in <pre><code> blocks if relevant
- Make it engaging and educational

Requirements for miniProject:
- Practical, hands-on project related to the lesson
- 4-6 clear steps
- Achievable in 30-60 minutes

Return ONLY the JSON object.`;

  const raw = await callAI(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { temperature: 0.7, maxTokens: 3500 }
  );

  return extractJSON(raw);
}

/* ============================================================
   3. generateQuiz
   ============================================================ */

async function generateQuiz(lessonTitle, lessonContent) {
  // Strip HTML tags for cleaner context
  const plainContent = lessonContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2000);

  const systemPrompt = `You are a quiz writer. Return ONLY valid JSON — no markdown, no explanation.`;

  const userPrompt = `Create a quiz for this lesson: "${lessonTitle}"

Lesson content summary:
${plainContent}

Return a JSON object exactly like this:
{
  "questions": [
    {
      "id": "q1",
      "type": "mcq",
      "question": "Question text?",
      "options": [
        {"id": "a", "text": "Option A"},
        {"id": "b", "text": "Option B"},
        {"id": "c", "text": "Option C"},
        {"id": "d", "text": "Option D"}
      ],
      "correctAnswer": "a",
      "explanation": "Why this is correct",
      "points": 10
    },
    {
      "id": "q4",
      "type": "short_answer",
      "question": "Explain in your own words...",
      "correctAnswer": "Model answer covering key points",
      "explanation": "Key concepts that should be mentioned",
      "points": 20
    }
  ],
  "passingScore": 70
}

Requirements:
- Create exactly 5 questions total
- 4 multiple choice (type: "mcq") and 1 short answer (type: "short_answer")
- MCQ: exactly 4 options labeled a, b, c, d
- correctAnswer for MCQ must be one of: "a", "b", "c", "d"
- Questions should test genuine understanding, not trivia
- Short answer should ask for explanation or application
- Return ONLY the JSON`;

  const raw = await callAI(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { temperature: 0.5, maxTokens: 2000 }
  );

  return extractJSON(raw);
}

/* ============================================================
   4. gradeShortAnswer
   ============================================================ */

async function gradeShortAnswer(question, modelAnswer, studentAnswer) {
  const systemPrompt = `You are a fair and encouraging teacher grading a short answer. Return ONLY valid JSON.`;

  const userPrompt = `Grade this student answer:

Question: "${question}"
Model answer (key points): "${modelAnswer}"
Student's answer: "${studentAnswer}"

Return a JSON object exactly like this:
{
  "score": 85,
  "passed": true,
  "feedback": "Your answer correctly identified X and Y. You could improve by mentioning Z."
}

Grading criteria:
- score: 0-100 based on how well student covered the key concepts
- passed: true if score >= 60
- feedback: 1-3 sentences, encouraging but honest, mention what was good and what could improve
- Be generous — if they demonstrate understanding of the core concept, give credit
- Return ONLY the JSON`;

  const raw = await callAI(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { temperature: 0.3, maxTokens: 300 }
  );

  return extractJSON(raw);
}
