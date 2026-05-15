'use client';

import { useMemo, useRef, useState } from 'react';
import { Brain, Loader2, Sparkles, Upload, X } from 'lucide-react';
import { GoogleGenAI, Type } from '@google/genai';
import ReactMarkdown from 'react-markdown';

interface ApplicationData {
  id: string;
  jobTitle: string;
  company: string;
  jobDescription: string;
  tailoredResumeMarkdown: string;
  analysis: {
    atsScore: number;
    skillsGap: string[];
    keywordOptimization: string[];
    feedback: string;
  };
  createdAt: string;
}

export default function HomePage() {
  const [file, setFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [resumeText, setResumeText] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [applications, setApplications] = useState<ApplicationData[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isJobModalOpen, setIsJobModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedApplication = useMemo(
    () => applications.find((app) => app.id === selectedId) ?? null,
    [applications, selectedId]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setExtracting(true);
    setError('');

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const response = await fetch('/api/parse-resume', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (data.text) {
        setResumeText(data.text);
      } else {
        setError(data.error || 'Failed to extract text');
      }
    } catch {
      setError('Error uploading and parsing file');
    } finally {
      setExtracting(false);
    }
  };

  const handleTailor = async () => {
    if (!resumeText || !jobDescription) {
      setError('Please provide both resume text and job description');
      return;
    }

    if (!process.env.NEXT_PUBLIC_GEMINI_API_KEY) {
      setError('Missing NEXT_PUBLIC_GEMINI_API_KEY in .env.local');
      return;
    }

    setAnalyzing(true);
    setError('');

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY as string });

      const systemInstruction = `
        You are a career coach and ATS expert.
        Tailor the resume to highlight matching skills.
        Return ONLY valid JSON (no markdown, no code blocks, pure JSON):
        {
          "jobTitle": "string",
          "company": "string",
          "tailoredResumeMarkdown": "Markdown string with clear resume formatting using headings, bullet lists, and bold text where useful",
          "analysis": {
            "atsScore": 0-100,
            "skillsGap": ["string"],
            "keywordOptimization": ["string"],
            "feedback": "string"
          }
        }
        Make the resume easy to read in markdown. Use bullet points for experience and skills. Do not wrap the markdown in code fences.
      `;

      const prompt = `RESUME:\n${resumeText}\n\nJOB:\n${jobDescription}`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              jobTitle: { type: Type.STRING },
              company: { type: Type.STRING },
              tailoredResumeMarkdown: { type: Type.STRING },
              analysis: {
                type: Type.OBJECT,
                properties: {
                  atsScore: { type: Type.NUMBER },
                  skillsGap: { type: Type.ARRAY, items: { type: Type.STRING } },
                  keywordOptimization: { type: Type.ARRAY, items: { type: Type.STRING } },
                  feedback: { type: Type.STRING },
                },
                required: ['atsScore', 'skillsGap', 'keywordOptimization', 'feedback'],
              },
            },
            required: ['jobTitle', 'company', 'tailoredResumeMarkdown', 'analysis'],
          },
        },
      });

      if (!response.text) {
        throw new Error('Model returned no content');
      }

      const result = JSON.parse(response.text) as Omit<ApplicationData, 'id' | 'jobDescription' | 'createdAt'>;
      const nextApplication: ApplicationData = {
        id: crypto.randomUUID(),
        ...result,
        jobDescription,
        createdAt: new Date().toISOString(),
      };

      setApplications((prev) => [nextApplication, ...prev]);
      setSelectedId(nextApplication.id);
      setIsJobModalOpen(false);
      setJobDescription('');
    } catch {
      setError('Analysis failed. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.12),_transparent_24%),linear-gradient(180deg,_#f8fafc_0%,_#eef2ff_100%)] text-slate-900">
      <header className="border-b border-white/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between px-6 py-4 lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-500">DEMO</p>
            <h1 className="text-2xl font-black tracking-tight">QuickResume.ai</h1>
          </div>
          <p className="text-sm text-slate-500"><a href="https://github.com/barnabas-slm" target="_blank" rel="noopener noreferrer">barnabas-slm</a></p>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-6 px-4 py-6 md:px-6 xl:grid-cols-[320px_minmax(0,1fr)_360px] xl:px-8">
        <aside className="xl:sticky xl:top-6 xl:h-[calc(100vh-3rem)] xl:overflow-y-auto">
          <div className="space-y-5 rounded-[2rem] border border-white/70 bg-white/88 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
            <section className="rounded-3xl border border-slate-200 bg-slate-50/80 p-5">
              <h2 className="text-xs font-black uppercase tracking-[0.25em] text-slate-400">Source Resume</h2>
              <p className="mt-2 text-sm text-slate-500">PDF and DOCX are supported.</p>

              <div
                onClick={() => fileInputRef.current?.click()}
                className={`mt-4 flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed p-4 transition-colors ${
                  file ? 'border-indigo-300 bg-indigo-50/60' : 'border-slate-200 bg-white hover:border-indigo-300'
                }`}
              >
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".pdf,.docx" />
                <div className="rounded-xl border border-slate-200 bg-white p-2">
                  <Upload className="h-5 w-5 text-slate-500" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{file ? file.name : 'Choose a resume file'}</p>
                  <p className="text-xs text-slate-500">{extracting ? 'Extracting text...' : 'Click to select a file'}</p>
                </div>
              </div>

              <div
                className={`mt-4 rounded-2xl px-4 py-3 text-xs transition-colors ${
                  resumeText
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                <p className={`font-semibold ${resumeText ? 'text-emerald-800' : 'text-slate-900'}`}>Extracted resume text</p>
                <p className="mt-1">{resumeText ? `${resumeText.length.toLocaleString()} characters ready` : 'No file parsed yet.'}</p>
              </div>
              {error ? (
                <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
              ) : null}
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-[0.2em] text-slate-400">Session Results</h3>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">{applications.length}</span>
              </div>

              <button
                onClick={() => {
                  setError('');
                  setIsJobModalOpen(true);
                }}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-950 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-black"
              >
                <Sparkles className="h-4 w-4" />
                New target job
              </button>

              {applications.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No generated resumes yet in this browser session.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {applications.map((app) => (
                    <li key={app.id}>
                      <button
                        onClick={() => setSelectedId(app.id)}
                        className={`flex w-full items-start justify-between rounded-2xl border px-4 py-3 text-left transition-colors ${
                          selectedId === app.id
                            ? 'border-indigo-300 bg-indigo-50/70 shadow-[inset_0_0_0_1px_rgba(99,102,241,0.08)]'
                            : 'border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">{app.jobTitle}</p>
                          <p className="truncate text-xs text-slate-500">{app.company}</p>
                          <p className="mt-1 text-[11px] text-slate-400">{new Date(app.createdAt).toLocaleString()}</p>
                        </div>
                        <span className="ml-3 rounded-lg bg-slate-900 px-2 py-1 text-xs font-bold text-white">
                          {app.analysis.atsScore}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </aside>

        <section className="min-w-0">
          <div className="overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.10)]">
            {analyzing ? (
              <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 bg-[linear-gradient(180deg,_#ffffff_0%,_#f8fafc_100%)] text-center">
                <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
                <p className="text-sm text-slate-600">Tailoring your resume to this role...</p>
              </div>
            ) : selectedApplication ? (
              <div className="min-h-[70vh] bg-[linear-gradient(180deg,_#ffffff_0%,_#f8fafc_100%)] p-6 md:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-6">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.25em] text-indigo-500">Document Preview</p>
                    <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950">{selectedApplication.jobTitle}</h2>
                    <p className="mt-1 text-sm text-slate-500">Tailored for {selectedApplication.company}</p>
                  </div>
                </div>

                <div className="mt-6 rounded-[1.75rem] border border-slate-200 bg-white p-6 md:p-8 shadow-[0_20px_50px_rgba(15,23,42,0.06)]">
                  <div className="markdown-body max-w-none">
                    <ReactMarkdown>{selectedApplication.tailoredResumeMarkdown}</ReactMarkdown>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 bg-[linear-gradient(180deg,_#ffffff_0%,_#f8fafc_100%)] px-6 text-center">
                <Brain className="h-10 w-10 text-indigo-500" />
                <h2 className="text-2xl font-black text-slate-950">Upload a resume and job description to start</h2>
                <p className="max-w-md text-sm text-slate-600">The tailored resume will render here as markdown so headings and bullet points read like a clean document.</p>
              </div>
            )}
          </div>
        </section>

        <aside className="min-w-0">
          <div className="rounded-[2rem] bg-slate-950 p-5 text-white shadow-[0_24px_90px_rgba(15,23,42,0.35)]">
            {selectedApplication ? (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.25em] text-indigo-300">Analysis</p>
                    <h3 className="mt-2 text-2xl font-black tracking-tight">ATS Compatibility</h3>
                    <p className="mt-1 text-sm text-slate-300">Readability, keyword relevance, and resume-to-role alignment.</p>
                  </div>
                  <AtsDial score={selectedApplication.analysis.atsScore} />
                </div>

                <AnalysisCard title="Skills Gap">
                  <StatusList items={selectedApplication.analysis.skillsGap} tone="amber" emptyLabel="No major gaps identified." />
                </AnalysisCard>

                <AnalysisCard title="Keyword Optimization">
                  <StatusList items={selectedApplication.analysis.keywordOptimization} tone="emerald" emptyLabel="Keywords already align well." />
                </AnalysisCard>

                <AnalysisCard title="AI Feedback">
                  <p className="text-sm leading-6 text-slate-200">{selectedApplication.analysis.feedback}</p>
                </AnalysisCard>
              </div>
            ) : (
              <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 text-center">
                <Brain className="h-10 w-10 text-indigo-300" />
                <div>
                  <h3 className="text-xl font-black">Analysis panel</h3>
                  <p className="mt-2 text-sm text-slate-300">ATS score, skills gap, keyword optimization, and feedback appear here after a run.</p>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {isJobModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl border border-white/40 bg-white p-6 shadow-[0_30px_100px_rgba(15,23,42,0.45)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.25em] text-indigo-500">New Target Job</p>
                <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">Paste the job description</h2>
                <p className="mt-1 text-sm text-slate-500">We will use your uploaded source resume to generate a tailored version.</p>
              </div>
              <button
                onClick={() => setIsJobModalOpen(false)}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-900"
                aria-label="Close new target job popup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job description here..."
              className="mt-5 h-72 w-full resize-none rounded-2xl border border-slate-200 bg-white p-4 text-sm outline-none transition-colors focus:border-indigo-300"
            />

            {error ? <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                onClick={() => setIsJobModalOpen(false)}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleTailor}
                disabled={analyzing || extracting || !resumeText || !jobDescription}
                className="flex items-center justify-center gap-2 rounded-2xl bg-slate-950 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
              >
                {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {analyzing ? 'Analyzing...' : 'Generate Tailored Resume'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function AtsDial({ score }: { score: number }) {
  const clampedScore = Math.max(0, Math.min(100, score));

  return (
    <div className="relative h-28 w-28">
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: `conic-gradient(#818cf8 ${clampedScore * 3.6}deg, rgba(255,255,255,0.12) 0deg)`,
        }}
      />
      <div className="absolute inset-[8px] grid place-items-center rounded-full bg-slate-950 text-center ring-1 ring-white/10">
        <div>
          <p className="text-2xl font-black leading-none">{clampedScore}</p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">ATS</p>
        </div>
      </div>
    </div>
  );
}

function AnalysisCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
      <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">{title}</p>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function StatusList({
  items,
  tone,
  emptyLabel,
}: {
  items: string[];
  tone: 'amber' | 'emerald';
  emptyLabel: string;
}) {
  const dotTone = tone === 'amber' ? 'bg-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.75)]' : 'bg-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.7)]';

  if (items.length === 0) {
    return <p className="text-sm text-slate-300">{emptyLabel}</p>;
  }

  return (
    <ul className="space-y-3">
      {items.map((item, index) => (
        <li key={`${item}-${index}`} className="flex items-start gap-3 text-sm text-slate-200">
          <span className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${dotTone}`} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
