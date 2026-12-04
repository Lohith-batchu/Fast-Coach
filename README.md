# Typing Coach with Error Analytics

**Measure. Analyze. Improve.**

A browser-based typing practice application that combines real-time performance measurement, character-level error analysis and historical progress tracking to help learners develop speed and accuracy.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white) ![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white) ![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black) ![Storage](https://img.shields.io/badge/Storage-localStorage-475569)

## Overview

Typing Coach with Error Analytics is an independent web application developed for **Problem Statement 5 of the FAST Batch Hackathon — Software Edition**. Rather than treating typing speed as the only measure of performance, the application combines speed, accuracy, mistake-free streaks and character-level diagnostics to provide a more informative practice experience.

The project uses a lightweight, client-side architecture. Typing calculations and attempt storage take place in the browser without requiring an application backend, user account or external AI service.

## Problem Statement

Typing is an important skill for students, developers and professionals. However, a typing speed score alone does not explain which characters a learner frequently mistypes or whether their accuracy and consistency are improving.

The project addresses the following requirements:

- Display a passage and immediately distinguish correct and incorrect characters.
- Calculate typing speed, accuracy and the longest mistake-free stretch.
- Store previous attempts and identify commonly mistyped letters.

## Proposed Solution

The application follows a practice-to-analysis workflow. Users configure a test, type directly against a displayed passage, receive a performance report and revisit their results through history and analytics. Character input is analyzed as it occurs, while completed attempt data provides the basis for longitudinal performance graphs.

## Features

### Typing Practice

- Direct typing against a displayed passage, without a separate visible text field.
- Real-time highlighting of correct, incorrect and untyped characters.
- Active-character caret and support for Backspace corrections.
- Easy, Medium and Hard difficulty levels.
- Randomized passages generated from local vocabulary and curated sentence collections.
- Punctuation and number options.
- Reset to repeat the same passage; Next to generate a fresh passage.
- Light and dark themes.

### Practice Modes

| Mode | Behavior |
| --- | --- |
| Time Mode | Select a duration and type as much as possible within that time. The passage can be extended when necessary. |
| Sentence Mode | Complete a generated passage within a time limit calculated from its length. |

The countdown starts on the first valid character input. A completed sentence, timeout or supported manual finish action ends the appropriate test and displays the results automatically.

### Performance Measurement

- Live words per minute (WPM).
- Live typing accuracy.
- Current and longest mistake-free streaks.
- Correct and incorrect character attempt counts.
- Elapsed time and completion information.

### Error Analytics

Incorrect inputs are recorded against the expected character. Mistakes remain part of the attempt history even when corrected with Backspace. Character frequencies help identify recurring errors, including letters and, where supported, spaces and punctuation.

### Attempt History and Analytics

Completed attempts are saved in browser localStorage. The dedicated History view presents previous attempts in newest-first order. The Analytics view is designed to derive WPM trends, accuracy trends, longest-streak progression and recurring errors from actual stored results rather than placeholder data.

## Application Workflow

```mermaid
flowchart TD
    A[Select practice configuration] --> B[Generate passage]
    B --> C[First valid character starts timer]
    C --> D[Capture and compare input]
    D --> E[Update live metrics and error counts]
    E --> F{Test finished?}
    F -->|No| D
    F -->|Yes| G[Finalize results]
    G --> H[Save completed attempt once]
    H --> I[Display results]
    H --> J[History]
    J --> K[Historical analytics]
```

## Technical Architecture

| Layer | Responsibility |
| --- | --- |
| Presentation | HTML structure, CSS styling, responsive controls and themes |
| Practice configuration | Difficulty, mode, duration and text options |
| Passage generation | Select or construct text from local collections |
| Typing engine | Capture input, compare characters, manage caret and corrections |
| Timing engine | Track elapsed time and remaining duration |
| Scoring engine | Calculate speed, accuracy, streaks and error frequencies |
| Persistence | Serialize completed attempts to localStorage |
| Analytics | Transform saved attempts into performance summaries and graphs |

### Technology Stack

- **HTML5:** Semantic structure and interface components.
- **CSS3:** Responsive layout, visual feedback, theme variables and transitions.
- **JavaScript:** Event handling, DOM manipulation, state management, timers, calculations and data processing.
- **Web Storage API:** Persistent browser-local attempt history.
- **JSON:** Serialization of history records and local text datasets where applicable.

## Core Algorithms and Calculations

### 1. Character Matching

For each valid character input, compare the entered character with the expected character at the current position. Update its visual state, advance the caret and record the input event. Backspace removes the current final character from the typed text but does not erase the historical record of mistakes.

### 2. Words Per Minute (WPM)

```text
WPM = (Correct characters / 5) / (Elapsed seconds / 60)
```

Five characters represent one standardized word. This convention makes typing speed comparable across passages with different word lengths. Correctly typed spaces contribute to the character count. Zero elapsed time is handled safely.

Example: 100 correct characters in 30 seconds = 40 WPM.

### 3. Accuracy

```text
Accuracy = (Correct character attempts / Total character attempts) × 100
```

Accuracy is attempt-based: an incorrect input remains counted even if corrected later. Backspace and non-character control keys are excluded from the denominator.

Example: For the passage `car`, entering `c`, `a`, `t`, Backspace and `r` produces 3 correct attempts out of 4, or 75% accuracy.

### 4. Longest Mistake-Free Streak

Maintain two counters: the current streak and the longest streak. Increment the current streak on a correct input, reset it on an incorrect input, and update the longest streak whenever a new maximum is reached. Backspace does not undo a historically broken streak.

### 5. Error Frequency Analysis

Use a frequency map keyed by the expected character. Each incorrect attempt increments its corresponding count. Sort the entries in descending order to identify the most frequently mistyped characters. Alphabetic summaries can group uppercase and lowercase letters while full character analytics retain additional symbols.

For n recorded character events and k distinct error keys, a single-pass frequency calculation followed by sorting takes O(n + k log k) time and O(k) auxiliary space. This describes the algorithm, not a benchmark of the entire UI implementation.

### 6. Countdown and Passage Length

Time Mode estimates an initial word count using a configurable reference speed:

```text
Estimated words = Reference WPM × Duration in seconds / 60
```

Sentence Mode estimates a time allowance from the actual passage length:

```text
Time limit = max(5, ceil((Character count / 5) × 60 / Reference WPM))
```

The proposed reference speed is 60 WPM, not a universal average. The timer is based on elapsed time rather than assuming that each scheduled callback runs at an exact interval.

### 7. Historical Analytics

Retrieve stored attempts, order them chronologically for charts and extract relevant metrics. Aggregate character error counts across attempts to identify recurring weaknesses. Use an empty state when no completed tests exist.

## Data Storage

The reported implementation uses the localStorage key `typingCoachAttempts`. A representative attempt record is shown below (illustrative values, not actual user results):

```json
{
  "id": "attempt-example",
  "date": "2026-12-04T09:00:00.000Z",
  "mode": "sentence",
  "difficulty": "easy",
  "durationMs": 30000,
  "wpm": 40,
  "accuracy": 90.91,
  "correctEntries": 100,
  "incorrectEntries": 10,
  "totalEntries": 110,
  "longestStreak": 28,
  "letterErrors": { "e": 4, "r": 3, "t": 3 },
  "characterErrors": { "e": 4, "r": 3, "t": 3 }
}
```

The history implementation is intended to prevent duplicate saves, tolerate malformed stored data and preserve compatible older records. History is specific to the browser and website origin and may be lost if site data is cleared. It is not synchronized across devices.

## Project Structure

The following files were identified in the earlier implementation audit. Additional files may exist in the latest revision.

```text
project-root/
├── index.html
├── styles.css
├── script.js
└── work/
    ├── check-results.cjs
    └── check-history.cjs
```

## Getting Started

### Prerequisites

- A modern browser (Chrome, Edge, Firefox or Safari).
- Python 3 for the optional local HTTP server.
- Node.js for the existing JavaScript verification scripts.

### Run Locally

Open a terminal in the project directory:

```bash
python3 -m http.server 8765
```

Open the following URL:

```text
http://127.0.0.1:8765/index.html#practice
```

The previously audited version was a dependency-free static web application, so no package installation or production build command was required.

## How to Use

1. Open Practice and select the desired difficulty.
2. Choose Time Mode or Sentence Mode and configure available options.
3. Focus the passage and begin typing to start the countdown.
4. Observe live character feedback and performance statistics.
5. Finish the sentence or allow the timer to expire.
6. Review the completed attempt results and frequently mistyped characters.
7. Use Reset to repeat the passage or Next to practice fresh content.
8. Open History and Analytics to review previous attempts and progress.

## Testing and Verification

The earlier Codex audit reported successful execution of:

```bash
node --check script.js
node work/check-results.cjs
node work/check-history.cjs
```

The reported checks covered WPM, accuracy, corrected mistakes, streak behavior, error ranking, punctuation, completion locking, duplicate prevention, restart cleanup and persistent history. The later interface, timer and analytics changes should be tested again before release.

### Release Checklist

- [ ] Direct typing and character highlighting work correctly.
- [ ] Backspace preserves historical error counts.
- [ ] Both practice modes and all time options work correctly.
- [ ] Punctuation and Numbers work independently and together.
- [ ] Results appear automatically on completion.
- [ ] WPM, accuracy and streak calculations match known examples.
- [ ] History persists after refresh without duplicate records.
- [ ] Analytics graphs use actual saved data.
- [ ] Light and dark themes and responsive layouts work correctly.
- [ ] Browser console and regression tests report no unexpected errors.

## Product Positioning

Existing platforms such as Monkeytype, Typing.com and Keybr already offer sophisticated typing practice and performance analysis. This project does not claim to invent typing analytics. Its focus is an independent, lightweight, student-oriented implementation that brings together real-time feedback, understandable error statistics and local progress tracking in a compact workflow.

## Current Limitations

- Attempt history is stored locally rather than synchronized through a cloud database.
- Passage variety depends on the available local vocabulary and sentence collections.
- Reference-based sentence time limits may not suit every learner equally.
- Browser storage can be cleared or unavailable.
- The latest UI and analytics changes require a fresh end-to-end verification.

## Future Enhancements

- Expected-versus-entered character confusion matrix.
- Personalized corrective exercises based on recurring mistakes.
- Adaptive difficulty and personalized timing recommendations.
- Keyboard error heatmaps and keystroke timing analysis.
- Before-and-after assessments for targeted training.
- Optional export of attempt data and cross-device synchronization.

These are roadmap ideas, not claims of completed functionality.

## Hackathon Context

- **Event:** FAST Batch Hackathon — Software Edition
- **Problem Statement:** 5 — Typing Coach with Error Analytics
- **Project Category:** Web application / educational productivity tool
- **Core Objective:** Provide actionable typing performance feedback and persistent progress tracking.

## Acknowledgements

Inspired by the usability of existing typing platforms, including Monkeytype and MK_TypeSprint. The goal is an independent implementation, not a reproduction of their source code or branding. Third-party vocabulary or passage datasets, if included, should be credited according to their respective licenses.

---

**Typing Coach with Error Analytics — Measure. Analyze. Improve.**
