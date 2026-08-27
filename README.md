# AI Code Reviewer Agent

A learning-focused CLI agent that inspects a local TypeScript project and returns a structured code review.

This project was built to practise practical agent engineering concepts after completing the AI Agents Fundamentals course. It is an MVP, not a production-ready security scanner or code review service.

## What It Does

The agent receives a review request from the command line, explores the current repository through tools, and returns a JSON review containing a summary, reviewed files, findings, and limitations.

Example request:

```bash
npm run dev -- "Review this project for authorization and input validation issues."
```

## Concepts Practised

- Agent loop with a maximum step limit
- Tool calling and tool-result messages
- Conversation history and context handling
- Structured output validated with Zod
- Filesystem safety boundaries for the current repository
- Duplicate tool-call detection
- Basic retry and model-error handling
- Token budgeting for final review evidence

## Available Tools

- `listFiles`: Lists files within the repository boundary.
- `readFile`: Reads a relative file path within the repository boundary, with optional line ranges.

The agent can only access files inside the repository where the CLI is run. Dependency folders, build output, Git metadata, and hidden files are excluded from file listing.

## Tech Stack

- TypeScript and Node.js
- Vercel AI SDK
- Groq
- `openai/gpt-oss-120b`
- Zod
- dotenv
- Vitest

## Getting Started

### Prerequisites

- Node.js
- A Groq API key

### Installation

```bash
npm install
```

Create a `.env` file in the project root:

```env
GROQ_API_KEY=your_api_key_here
```

Run a review:

```bash
npm run dev -- "Review this project for readability issues."
```

Useful commands:

```bash
npm run typecheck
npm test
```

## Current Limitations

- Tool support currently includes only file listing and file reading. `searchCode` and `runCommand` are intentionally not part of this MVP yet.
- The model can occasionally repeat tool calls or produce inaccurate findings; the current duplicate-call guard and retry logic are intentionally simple.
- There is no full evaluation suite or telemetry implementation yet.
- The project has no authentication or multi-user authorization model.
- Results should be treated as review assistance, not as a security guarantee.

## Next Steps

The next iteration will focus on improving review quality through evaluations, better context management, safer command execution, and more reliable tool orchestration.

## License

ISC
