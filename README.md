# QuickResume.ai v0.1.1

QuickResume.ai is a lightweight demo app that tailors a resume to a target job description using Gemini.

The app is session-only (no auth, no database) and currently includes:

- Resume upload and text extraction from PDF or DOCX files
- Job description input via modal
- AI-generated tailored resume in markdown format
- ATS-focused analysis panel (score, skills gap, keyword optimization, feedback)
- In-browser session history of generated applications

## Prerequisites

- Node.js 18+

## Local Development

1. Install dependencies:
   `npm install`
2. Create `.env.local` and set:
   `NEXT_PUBLIC_GEMINI_API_KEY=YOUR_GEMINI_API_KEY`
3. Start the development server:
   `npm run dev`
4. Open:
   `http://localhost:3000`
