# AI Course Generator
## Personalized AI-Powered Learning for Any Topic, On Demand
### Version 1.0  |  Open Source  |  Built with OpenRouter + React


## Overview
AI Course Generator is a full-stack web application that transforms any learning goal into a complete, structured, and adaptive course in seconds. A user types a single sentence describing what they want to learn, and the application responds with a fully built curriculum: organized modules, written lessons, multiple-choice and short-answer quizzes, curated YouTube video recommendations, hands-on mini projects, and a personalized daily schedule calibrated to the time the learner has available.

The core premise is that great learning materials should not require hours of searching, curation, or planning. The application collapses that entire process into a single interaction, then stays with the learner through the journey with adaptive feedback, streak tracking, experience points, and intelligent re-generation of content when a learner struggles with a topic.

There are no topic restrictions. The system handles academic subjects, creative skills, programming languages, competitive programming tracks, spoken languages, music theory, history, mathematics, science, and anything else a learner might type. Each generated course is unique to the person who requested it, shaped by the specificity of their goal and the difficulty level implied by their phrasing.


## Motivation and Problem Statement
The internet contains more educational content than any human being could consume in multiple lifetimes, yet the experience of actually learning something new online remains deeply fragmented. A learner typically begins with a search engine, spends significant time evaluating which resources are worth their attention, attempts to assemble a logical sequence from disconnected materials, and receives no feedback on whether they are actually retaining anything.

Existing structured platforms like Coursera, Udemy, or Khan Academy address this problem for topics that are popular enough to justify the production investment of a full course. For niche topics, highly specific goals, or unconventional learning paths, those platforms offer little. A student who wants to go from complete beginner to competitive programming at USACO Silver level, or someone who wants to understand the geopolitics of the South China Sea, or a hobbyist who wants to learn woodworking joinery techniques, will not find a Duolingo-style adaptive course waiting for them anywhere.

AI Course Generator fills this gap by using large language model generation to produce course content on demand for any topic, regardless of how niche or unconventional, and by wrapping that content in the engagement and retention mechanics that make structured platforms effective: progress tracking, unlocking systems, streaks, quizzes with real feedback, and daily task scaffolding.


## Core Features
### Course Generation
The primary feature of the application is its ability to generate a complete course from a single natural language input. The generation engine sends the user's goal to an AI model via the OpenRouter API, along with a carefully engineered system prompt that instructs the model to return a structured JSON object representing the full course. This object contains the course title, description, total estimated duration, a list of modules, and within each module a list of lessons, each containing its full written explanation, a quiz, a mini project, and a YouTube search query for video recommendations.

The AI is instructed to calibrate content difficulty to the apparent skill level implied by the user's phrasing. A user who says 'explain how black holes work' receives an accessible, analogy-driven introduction. A user who says 'help me understand the mathematics of general relativity' receives content that assumes mathematical maturity. The same input field handles both.

Adaptive Learning and Quiz Evaluation
Every lesson ends with a quiz consisting of multiple-choice questions and at least one short-answer question. Multiple-choice questions are evaluated client-side with immediate feedback. Short-answer questions are sent back to the AI for evaluation, which reads the learner's response, scores it from zero to one hundred, and returns personalized written feedback explaining what was correct, what was missing, and a gentle hint if the learner was close but incomplete.

If a learner's combined quiz score falls below the passing threshold, the application does not simply prompt them to re-read the same material. It sends the original lesson back to the AI with instructions to regenerate it at a lower complexity level, adding more analogies, shorter paragraphs, a common mistakes section, and a pre-quiz checklist. The learner then reads the regenerated lesson before attempting the quiz again. This loop continues until the learner passes, at which point the next lesson unlocks.

### YouTube Video Integration
Each lesson includes a panel of two to three curated YouTube videos fetched using the YouTube Data API. The search query for each lesson is generated by the AI at course creation time and is specific to the lesson topic rather than the general subject. A lesson on gradient descent in a machine learning course, for example, generates a search query targeted specifically at that concept rather than machine learning broadly. Videos are displayed as cards with thumbnails and titles and can be watched inline within the lesson view without navigating away from the application.

### Mini Projects
Every lesson includes a mini project: a short, practical exercise designed to take between fifteen and forty-five minutes and to directly apply the concepts covered in the lesson. Projects are broken into clear steps and framed with the expected outcome described upfront. For programming topics, projects involve writing actual code. For language learning, projects involve writing or speaking exercises. For conceptual subjects like history or science, projects involve structured reflection, written summaries, or research prompts. Completing a mini project awards bonus experience points.

### Daily Schedule and Task Management
When a course is generated, the AI produces a daily task schedule based on the total content volume and the user's stated availability in minutes per day. The dashboard presents this schedule as a daily checklist. Each day's tasks are drawn from the upcoming lessons, video recommendations, and mini projects, sequenced to maintain a logical progression without overwhelming the learner. Completing all tasks for a given day counts as a streak day.

### Gamification
The application uses three primary engagement mechanics drawn from proven consumer learning platforms. The streak counter tracks consecutive days of activity and is displayed prominently on the dashboard. Losing a day resets the streak, which creates meaningful daily motivation without being punitive. Experience points are awarded for completing lessons, passing quizzes on the first attempt, retrying and passing quizzes, completing mini projects, and maintaining daily streaks. XP accumulates into a level system that provides a visible record of effort over time. Lesson unlocking creates forward momentum by ensuring each completed lesson opens the next one, giving the learner a clear sense of progress and direction.


## Application Structure and Navigation
### Landing Page
The landing page is the application's primary entry point and is intentionally minimal. The dominant element is a large input field with rotating placeholder examples that demonstrate the range of topics the application handles. Below the input is a call-to-action button and a small grid of example course cards showing what generated courses look like. The design is dark-themed with a deep navy base and a bright accent color for interactive elements. The entire page communicates a single message: type what you want to learn and the application will take care of everything else.

### Course Home
After a course is generated, the learner is taken to the Course Home, which presents a visual map of the full curriculum. Modules are displayed as nodes along a vertical path, with lessons visible inside each module. Completed lessons are marked distinctly from locked and available ones. The top of the page shows the course title, a progress bar representing overall completion, and the current streak. This view is the learner's primary reference point for understanding where they are in the course and what comes next.

### Lesson View
The lesson view is structured as a long-form reading experience with interactive elements embedded within it. The lesson opens with the title, estimated reading time, and XP reward. The written explanation follows, rendered with clean typography and generous spacing to maximize readability. Key terms are visually distinguished. The YouTube video panel appears after the explanation, followed by the mini project description. The quiz occupies the bottom of the view and initiates the evaluation flow when the learner is ready.

### Quiz Experience
When a learner begins the quiz, the interface enters a focused mode. The surrounding navigation is suppressed and attention narrows to the questions. Multiple-choice questions are displayed as selectable cards. Selecting an answer triggers immediate visual feedback with a short explanation of why the answer is correct or incorrect. Short-answer questions provide a text area and a submission button. After all questions are answered, the learner sees a summary of their score, the AI-written feedback on their short answer, and either a celebration screen with XP awarded or an encouragement screen that introduces the regenerated lesson.

### Dashboard
The dashboard is the learner's home base within the application. Active courses are displayed as cards showing title, progress percentage, current streak, and the next task waiting. Below the course cards is the daily task checklist for the current day. The streak counter and total XP are displayed at the top of the dashboard as persistent motivational indicators. A level badge derived from total XP gives the learner a sense of cumulative achievement across all their courses.

### Progress View
The progress view provides a historical overview of the learner's activity. It displays XP earned over time as a chart, quiz score history per course, streak history, and a breakdown of time spent across different subjects. This view is primarily retrospective and motivational rather than functional, giving learners a record of their effort that reinforces continued engagement.


Technology Stack
Frontend
Framework: React with Vite as the build tool and development server
Styling: Tailwind CSS for utility-first styling
Routing: React Router for client-side navigation between pages and views
Content Rendering: React Markdown with remark-gfm for rendering AI-generated lesson content
Video: React Player for embedding YouTube videos inline within lesson views
Animation: Framer Motion for page transitions, quiz animations, and unlock celebrations
Icons: Lucide React for the icon system throughout the interface

Backend
Runtime: Node.js with Express for the API server handling course generation requests
Middleware: CORS middleware for cross-origin request handling between the client and server
Configuration: dotenv for environment variable management and keeping API keys out of source code

AI and External APIs
AI Gateway: OpenRouter API as the gateway to AI model inference, using the AcreeAI model
Video API: YouTube Data API v3 for fetching curated video recommendations per lesson
Output Format: Structured JSON response format enforced through system prompt engineering

Storage
Phase One: LocalStorage for MVP-phase persistence of course data, progress, streaks, and XP
Phase Two: PostgreSQL with a hosted provider such as Supabase or Neon for production-grade persistence
Authentication: Clerk or Supabase Auth for user authentication and cross-device sync in later versions


Project File Structure
The project is divided into two top-level directories: client for all frontend code and server for the Express backend. The client directory is organized around a pages-and-components model where each route has a corresponding page component and shared UI elements live in a components directory. API wrapper functions for OpenRouter and YouTube live in a dedicated api directory within the client source. The server directory contains route handlers organized by feature area and a central entry point that configures the Express application and middleware.


AI Prompt Architecture
The quality and consistency of generated content depends entirely on the precision of the system prompts sent to the AI. The application uses three distinct prompts, each engineered for a specific task within the learning flow.

Course Generation Prompt
This prompt establishes the AI's role as an expert curriculum designer and instructs it to return a fully specified JSON object representing the complete course. The prompt defines the exact structure of the expected output including field names, nesting, and data types. It instructs the model to calibrate difficulty to the apparent skill level in the user's goal, to write explanations in clear prose rather than bullet-point lists, to generate specific rather than generic YouTube search queries, and to ensure that mini projects are practical and completable within a single session. The prompt also instructs the model to be encouraging in tone without being sycophantic.

Adaptive Re-generation Prompt
This prompt is used when a learner fails a quiz and needs the lesson regenerated at a lower complexity level. It receives the original lesson title, the original explanation, and the learner's quiz score. It instructs the model to rewrite the explanation using simpler vocabulary, shorter paragraphs, more real-world analogies, a common mistakes section, and a pre-quiz readiness checklist. The output follows the same JSON structure as the original lesson so that it can be dropped into the existing data model without any transformation.

Quiz Evaluation Prompt
This prompt is used to evaluate short-answer quiz responses. It receives the question, a sample correct answer generated at course creation time, and the learner's submitted answer. It returns a JSON object containing a numeric score, a boolean correctness indicator, a paragraph of personalized feedback written to the learner directly, and a hint for learners who were close but incomplete. The feedback is instructed to be specific, referencing the learner's actual answer rather than giving generic commentary, and to be encouraging even when the answer is incorrect.


Gamification Design
The gamification system is designed to create genuine motivation rather than superficial engagement. Every mechanic maps to a real learning behavior that the application wants to reinforce.

Experience Points
XP is awarded for actions that represent real learning progress. Completing a lesson awards a base amount. Passing a quiz on the first attempt awards a bonus reflecting the value of genuine comprehension before seeing explanations. Passing a quiz after a retry awards a smaller amount, acknowledging the effort without equating it to first-attempt mastery. Completing a mini project awards the largest per-lesson bonus because project completion represents applied understanding, which is the deepest form of learning. Maintaining a daily streak awards a small daily bonus that compounds meaningfully over weeks.

Streaks
The streak system tracks consecutive days on which the learner completes at least their daily task checklist. The streak counter is the most prominent element on the dashboard because it is the most psychologically powerful retention mechanic available. A learner who has a fourteen-day streak has a concrete, visible reason to return the following day that exists entirely independently of their interest in the subject matter. The streak resets to zero if a day is missed, which creates urgency without being punishing in a way that causes learners to abandon the application entirely.

Lesson Unlocking
Lessons unlock sequentially, and a lesson is only unlocked after the preceding one's quiz is passed. This creates a sense of earned progression and ensures that learners do not skip foundational material that later lessons depend on. The visual treatment of locked versus available versus completed lessons on the course map makes the path forward explicit and the progress already made satisfying to view.


Mobile Experience
The application is designed to be fully functional on mobile devices because a significant portion of daily learning happens in short sessions during commutes, breaks, and other interstitial moments. The layout adapts completely to small screens. The sidebar navigation collapses into a bottom tab bar. Lessons are formatted for vertical reading with increased font size and line height. Quiz questions become full-screen swipeable cards. The course map becomes a vertically scrollable path. Video cards stack rather than sitting side by side.

The input experience on mobile is treated with particular care because typing a learning goal into a small keyboard is the application's first interaction with a new user. The input field is large, centered, and the keyboard is dismissed cleanly after submission so the loading animation has the full screen.


Development Roadmap
Phase One: Core Generation and Display
The first phase focuses entirely on getting the course generation pipeline working end to end. This means building the input page, wiring up the OpenRouter API call with the course generation prompt, parsing the returned JSON, and rendering the course outline on screen. At this stage, persistence is not a concern and the UI can be functional rather than polished. The goal is to validate that the AI reliably returns well-structured, accurate, appropriately difficulty-calibrated content for a wide range of topic inputs.

Phase Two: Lesson and Quiz Flow
The second phase builds the lesson reading experience and the quiz system. This includes rendering markdown lesson content, implementing multiple-choice question logic with instant feedback, building the short-answer submission and AI evaluation flow, and implementing the pass-or-regenerate decision logic. By the end of this phase, a user can generate a course, read a lesson, take a quiz, receive feedback, and unlock the next lesson.

Phase Three: Video, Projects, and Daily Tasks
The third phase integrates the YouTube Data API, builds the video recommendation panel within the lesson view, adds the mini project display, and implements the daily task schedule on the dashboard. Progress is tracked in LocalStorage at this stage.

Phase Four: Gamification and Dashboard
The fourth phase builds out the full gamification system including XP calculation and awarding, the streak counter with daily reset logic, the level system, and the polished dashboard view showing active courses, daily tasks, and engagement metrics.

Phase Five: Polish, Performance, and Production Readiness
The fifth phase addresses UI polish, loading state quality, error handling, mobile responsiveness, and performance optimization. API calls are moved server-side to protect credentials. LocalStorage is migrated to a hosted database. User authentication is added to enable cross-device access. The application is deployed to a production hosting environment.


Environment Variables
The application requires the following environment variables to be set before running. These should be stored in a .env file at the root of the project and should never be committed to version control. A .env.example file with placeholder values should be included in the repository to document the required variables without exposing real credentials.

VITE_OPENROUTER_KEY: Your OpenRouter API key, used to authenticate requests to the AI inference endpoint
VITE_YOUTUBE_KEY: Your YouTube Data API v3 key, used to fetch video recommendations for each lesson
VITE_ACREE_MODEL: The exact model identifier string for the AcreeAI model as listed in OpenRouter's model directory
PORT: The port number on which the Express server listens, defaulting to 3001 if not set


Security Considerations
API keys must never appear in client-side code that is shipped to the browser. In the MVP phase, Vite environment variables prefixed with VITE_ are accessible in the browser bundle, which is acceptable for local development but not for production deployment. Before making the application publicly accessible, all API calls to OpenRouter and YouTube must be proxied through the Express server, where the keys are stored in server-side environment variables and never exposed to the client.

User-generated content submitted through the learning goal input field should be sanitized before being included in API requests. The application should implement request rate limiting on the course generation endpoint to prevent abuse and to manage API costs. Generated course content returned from the AI should be treated as untrusted and rendered using a markdown renderer with HTML sanitization enabled to prevent cross-site scripting.


Contributing
Contributions are welcome. The most valuable areas for contribution in the early stages of the project are improvements to the AI system prompts, which directly affect the quality and consistency of generated course content; the adaptive difficulty algorithm, which determines when and how to regenerate lessons; and the quiz evaluation prompt, which shapes the quality of feedback learners receive on short-answer questions.

Code contributions should follow the existing file structure and naming conventions. New features should be accompanied by a brief description in the pull request of the user-facing behavior being added and the design decisions made in the implementation. Bug reports should include the topic input that triggered the issue, a description of the expected behavior, and a description of the actual behavior observed.



AI Course Generator
Built to make structured learning available for every topic, every learner, on demand.
