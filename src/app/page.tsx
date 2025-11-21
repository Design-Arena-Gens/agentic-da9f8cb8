'use client';

import { useCallback, useEffect, useMemo, useState } from "react";
import { Answer, WorkflowImport, generateArtifacts } from "@/lib/generateArtifacts";
import {
  ArrowRight,
  Copy,
  Download,
  History,
  MessageSquare,
  RefreshCw,
  Sparkles,
  UploadCloud,
} from "lucide-react";

type Question = {
  id: string;
  title: string;
  prompt: string;
  placeholder: string;
  helper: string;
};

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  createdAt: string;
};

type Session = {
  id: string;
  name: string;
  answers: Answer[];
  chat: ChatMessage[];
  createdAt: string;
  updatedAt: string;
  importedWorkflow?: WorkflowImport;
};

const STORAGE_KEY = "n8n-ai-workflow-architect-sessions";

type ArtifactContentKey = "workflowJson" | "documentation" | "instructions";

const QUESTIONS: Question[] = [
  {
    id: "goal",
    title: "Workflow Goal",
    prompt:
      "Great! Tell me the mission for this n8n workflow. What pain point or process do you want to automate?",
    placeholder: "Example: Automate lead capture from Telegram and sync to Airtable.",
    helper: "Describe the overall impact or business process you want to solve.",
  },
  {
    id: "trigger",
    title: "Trigger Event",
    prompt:
      "What should trigger this workflow? Be specific—Telegram message, webhook event, schedule, or something else?",
    placeholder: "Example: When a new message arrives in the Telegram support channel.",
    helper: "Mention the source system and logical conditions that should kick off the automation.",
  },
  {
    id: "dataSources",
    title: "Connected Services",
    prompt:
      "List the data sources or services involved. Include CRMs, databases, APIs, and internal tools.",
    placeholder: "Example: Telegram, Slack, Airtable, Google Sheets, OpenAI API.",
    helper: "Separate items with commas or new lines.",
  },
  {
    id: "actions",
    title: "Automation Actions",
    prompt:
      "Walk me through the actions step-by-step. What should happen after the trigger fires?",
    placeholder:
      "Example:\n1. Detect intent with OpenAI\n2. Create or update lead in Airtable\n3. Notify sales squad in Slack with summary",
    helper: "Use bullet points or separate lines to describe each action in order.",
  },
  {
    id: "notifications",
    title: "Notifications & Outputs",
    prompt:
      "Who needs to know about the result? Describe the notifications, dashboards, or logs that should run.",
    placeholder:
      "Example: Send a Telegram confirmation to the requester and Slack summary to #sales-handoff.",
    helper: "Mention the channel, recipients, and the message format if relevant.",
  },
];

const createId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(16).slice(2)}`;

const createInitialChat = (): ChatMessage[] => [
  {
    id: createId(),
    role: "assistant",
    content:
      "👋 Welcome to the n8n AI Workflow Architect. I’ll walk you through a rapid blueprint for your automation. Ready?",
    createdAt: new Date().toISOString(),
  },
  {
    id: createId(),
    role: "assistant",
    content: QUESTIONS[0].prompt,
    createdAt: new Date().toISOString(),
  },
];

const createInitialSession = (index: number): Session => {
  const now = new Date().toISOString();
  return {
    id: createId(),
    name: `Session ${index}`,
    answers: [],
    chat: createInitialChat(),
    createdAt: now,
    updatedAt: now,
  };
};

const formatTimestamp = (date: string) =>
  new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));

const ensureAnswerOrder = (answers: Answer[]) =>
  QUESTIONS.map((question) =>
    answers.find((answer) => answer.questionId === question.id)
  ).filter(Boolean) as Answer[];

const ARTIFACT_TABS: { id: ArtifactContentKey; label: string }[] = [
  { id: "workflowJson", label: "Workflow JSON" },
  { id: "documentation", label: "Technical Docs" },
  { id: "instructions", label: "Usage Guide" },
];

export default function Home() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [input, setInput] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<ArtifactContentKey>("workflowJson");
  const [isCopying, setIsCopying] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);

      if (raw) {
        const parsed = JSON.parse(raw) as Session[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSessions(parsed);
          setActiveSessionId(parsed[0].id);
          setStep(Math.min(parsed[0].answers.length, QUESTIONS.length));
          setHydrated(true);
          return;
        }
      }
    } catch (error) {
      console.warn("Failed to load stored sessions", error);
    }

    const fresh = createInitialSession(1);
    setSessions([fresh]);
    setActiveSessionId(fresh.id);
    setStep(0);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  }, [sessions, hydrated]);

  const currentSession = useMemo(
    () => sessions.find((session) => session.id === activeSessionId) ?? null,
    [sessions, activeSessionId]
  );

  const currentQuestion =
    step < QUESTIONS.length ? QUESTIONS[step] : null;

  const artifacts = useMemo(() => {
    if (!currentSession) {
      return null;
    }
    return generateArtifacts(
      ensureAnswerOrder(currentSession.answers),
      currentSession.importedWorkflow
    );
  }, [currentSession]);

  const activeContent = artifacts ? artifacts[activeTab] : null;

  const handleSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!currentSession || !currentQuestion) return;
      const trimmed = input.trim();
      if (!trimmed) return;

      const now = new Date().toISOString();
      const existingAnswers = currentSession.answers.filter(
        (answer) => answer.questionId !== currentQuestion.id
      );
      const updatedAnswers = ensureAnswerOrder([
        ...existingAnswers,
        {
          questionId: currentQuestion.id,
          question: currentQuestion.title,
          content: trimmed,
        },
      ]);

      const updatedChat: ChatMessage[] = [
        ...currentSession.chat,
        {
          id: createId(),
          role: "user",
          content: trimmed,
          createdAt: now,
        },
      ];

      if (step + 1 < QUESTIONS.length) {
        updatedChat.push({
          id: createId(),
          role: "assistant",
          content: QUESTIONS[step + 1].prompt,
          createdAt: now,
        });
      } else {
        updatedChat.push({
          id: createId(),
          role: "assistant",
          content:
            "✨ Blueprint captured! You can fine-tune any answer below and export your workflow package whenever you're ready.",
          createdAt: now,
        });
      }

      const updatedSession: Session = {
        ...currentSession,
        answers: updatedAnswers,
        chat: updatedChat,
        updatedAt: now,
      };

      setSessions((prev) =>
        prev.map((session) =>
          session.id === currentSession.id ? updatedSession : session
        )
      );

      setInput("");
      setStep((prevStep) => Math.min(prevStep + 1, QUESTIONS.length));
    },
    [currentSession, currentQuestion, input, step]
  );

  const handleSessionRename = useCallback(
    (name: string) => {
      if (!currentSession) return;
      const nextName = name.trim() || currentSession.name;
      setSessions((prev) =>
        prev.map((session) =>
          session.id === currentSession.id
            ? { ...session, name: nextName, updatedAt: new Date().toISOString() }
            : session
        )
      );
    },
    [currentSession]
  );

  const handleAnswerChange = useCallback(
    (questionId: string, value: string) => {
      if (!currentSession) return;
      const now = new Date().toISOString();
      const filtered = currentSession.answers.filter(
        (answer) => answer.questionId !== questionId
      );
      const question = QUESTIONS.find((item) => item.id === questionId);
      if (!question) return;
      const updatedAnswers = ensureAnswerOrder([
        ...filtered,
        { questionId, question: question.title, content: value },
      ]);
      const updatedSession: Session = {
        ...currentSession,
        answers: updatedAnswers,
        updatedAt: now,
      };
      setSessions((prev) =>
        prev.map((session) =>
          session.id === currentSession.id ? updatedSession : session
        )
      );
    },
    [currentSession]
  );

  const handleSwitchSession = useCallback(
    (sessionId: string) => {
      setActiveSessionId(sessionId);
      const session = sessions.find((item) => item.id === sessionId);
      if (session) {
        setStep(Math.min(session.answers.length, QUESTIONS.length));
        setInput("");
      }
    },
    [sessions]
  );

  const handleNewSession = useCallback(() => {
    const newSession = createInitialSession(sessions.length + 1);
    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
    setStep(0);
    setInput("");
  }, [sessions.length]);

  const handleImport = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      if (!currentSession) return;
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as WorkflowImport;
        const updatedSession: Session = {
          ...currentSession,
          importedWorkflow: parsed,
          updatedAt: new Date().toISOString(),
        };
        setSessions((prev) =>
          prev.map((session) =>
            session.id === currentSession.id ? updatedSession : session
          )
        );
      } catch (error) {
        console.error("Failed to parse workflow file", error);
      } finally {
        event.target.value = "";
      }
    },
    [currentSession]
  );

  const handleCopy = useCallback(async () => {
    if (!artifacts) return;
    try {
      setIsCopying(true);
      const payload = JSON.stringify(
        {
          workflow: artifacts.workflow,
          documentation: artifacts.documentation,
          instructions: artifacts.instructions,
        },
        null,
        2
      );
      await navigator.clipboard.writeText(payload);
      setTimeout(() => setIsCopying(false), 1200);
    } catch (error) {
      console.error("Copy failed", error);
      setIsCopying(false);
    }
  }, [artifacts]);

  const handleDownload = useCallback(() => {
    if (!artifacts || !currentSession) return;
    const bundle = {
      session: {
        id: currentSession.id,
        name: currentSession.name,
        updatedAt: currentSession.updatedAt,
      },
      workflow: artifacts.workflow,
      documentation: artifacts.documentation,
      instructions: artifacts.instructions,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${currentSession.name.replace(/\s+/g, "-").toLowerCase()}-bundle.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [artifacts, currentSession]);

  if (!hydrated || !currentSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
        <div className="rounded-3xl bg-white/10 px-10 py-12 backdrop-blur">
          <div className="flex items-center gap-3 text-lg font-medium tracking-wide">
            <Sparkles className="h-5 w-5 animate-pulse text-sky-300" />
            Spinning up your n8n AI Architect studio…
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-6 pb-20 pt-12 text-white lg:px-12 xl:px-20">
        <header className="rounded-3xl border border-white/10 bg-white/5 p-10 shadow-[0_0_60px_rgba(56,189,248,0.15)] backdrop-blur">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-200/30 bg-sky-500/10 px-4 py-1 text-sm font-medium text-sky-200">
                <Sparkles className="h-4 w-4" />
                Telegram-first AI Agent for n8n
              </div>
              <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                n8n AI Workflow Architect
              </h1>
              <p className="text-lg text-slate-200">
                Craft complete n8n workflow blueprints from conversational prompts.
                This agent builds structured JSON, technical documentation, and usage playbooks ready for your automation team and Telegram ops.
              </p>
            </div>
            <div className="flex flex-col items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-slate-200">
              <div className="flex items-center gap-2 font-medium text-white">
                <MessageSquare className="h-4 w-4 text-sky-300" />
                Active session
              </div>
              <input
                defaultValue={currentSession.name}
                onBlur={(event) => handleSessionRename(event.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-base font-medium text-white outline-none ring-2 ring-transparent transition focus:ring-sky-400/60"
              />
              <div className="text-xs uppercase tracking-wide text-slate-400">
                Last synced {formatTimestamp(currentSession.updatedAt)}
              </div>
              <button
                onClick={handleNewSession}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-100 transition hover:border-sky-300/50 hover:bg-sky-500/20"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                New Session
              </button>
            </div>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
          <aside className="flex h-fit flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-6">
            <div className="flex items-center justify-between text-sm font-medium text-slate-200">
              <span className="flex items-center gap-2">
                <History className="h-4 w-4 text-sky-300" />
                Memory Vault
              </span>
              <span className="text-xs text-slate-400">{sessions.length} sessions</span>
            </div>

            <div className="flex flex-col gap-2">
              {sessions.map((session) => (
                <button
                  key={session.id}
                  onClick={() => handleSwitchSession(session.id)}
                  className={`rounded-2xl border px-4 py-3 text-left transition ${
                    session.id === currentSession.id
                      ? "border-sky-400/60 bg-sky-500/20 text-white"
                      : "border-white/5 bg-white/0 text-slate-200 hover:border-white/20 hover:bg-white/5"
                  }`}
                >
                  <div className="text-sm font-semibold">{session.name}</div>
                  <div className="text-xs text-slate-300">
                    Updated {formatTimestamp(session.updatedAt)}
                  </div>
                </button>
              ))}
            </div>

            <div className="h-px bg-white/10" />

            <div className="space-y-3">
              <div className="text-sm font-medium text-slate-200">
                Import existing workflow
              </div>
              <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm font-medium text-slate-200 transition hover:border-sky-400/60 hover:bg-sky-500/10">
                <span className="flex items-center gap-2">
                  <UploadCloud className="h-4 w-4 text-sky-300" />
                  Upload n8n JSON
                </span>
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleImport}
                />
              </label>
              {currentSession.importedWorkflow && (
                <div className="rounded-2xl border border-sky-400/40 bg-sky-500/10 px-4 py-3 text-xs text-slate-100">
                  Attached workflow:{" "}
                  <span className="font-semibold">
                    {currentSession.importedWorkflow.name ?? "Untitled Workflow"}
                  </span>
                </div>
              )}
            </div>
          </aside>

          <section className="flex flex-col gap-6">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
              <div className="flex h-[32rem] flex-col overflow-hidden rounded-3xl border border-white/10 bg-black/40">
                <div className="border-b border-white/10 px-6 py-4">
                  <div className="text-sm font-semibold uppercase tracking-wide text-slate-300">
                    Guided Telegram Dialogue
                  </div>
                  <p className="text-xs text-slate-400">
                    Answer the assistant prompts to capture workflow requirements.
                  </p>
                </div>
                <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                  {currentSession.chat.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.role === "assistant" ? "justify-start" : "justify-end"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-3xl px-5 py-3 text-sm leading-relaxed ${
                          message.role === "assistant"
                            ? "rounded-bl-none border border-sky-200/20 bg-sky-500/10 text-slate-100"
                            : "rounded-br-none border border-emerald-300/40 bg-emerald-500/20 text-emerald-50"
                        }`}
                      >
                        {message.content}
                      </div>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={handleSubmit}
                  className="border-t border-white/10 bg-black/60 px-6 py-4"
                >
                  {currentQuestion ? (
                    <div className="flex flex-col gap-3">
                      <div className="rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-xs text-slate-300">
                        {currentQuestion.helper}
                      </div>
                      <div className="flex items-end gap-3">
                        <textarea
                          value={input}
                          rows={4}
                          placeholder={currentQuestion.placeholder}
                          onChange={(event) => setInput(event.target.value)}
                          className="h-24 flex-1 resize-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none ring-2 ring-transparent transition focus:ring-sky-400/60"
                        />
                        <button
                          type="submit"
                          className="group flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-700"
                          disabled={!input.trim()}
                          aria-label="Send reply"
                        >
                          <ArrowRight className="h-5 w-5 text-slate-950 transition group-hover:translate-x-0.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-emerald-300/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
                      Workflow briefing complete. Adjust answers below or restart for a new automation.
                    </div>
                  )}
                </form>
              </div>

              <div className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-black/40 p-6">
                <div className="text-sm font-semibold uppercase tracking-wide text-slate-300">
                  Blueprint Editor
                </div>
                <div className="space-y-4 overflow-y-auto">
                  {QUESTIONS.map((question) => {
                    const currentAnswer = currentSession.answers.find(
                      (answer) => answer.questionId === question.id
                    );
                    return (
                      <div
                        key={question.id}
                        className="rounded-2xl border border-white/10 bg-black/30 p-4"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-white">
                            {question.title}
                          </h3>
                          <span className="text-xs text-slate-400 uppercase">
                            /{question.id}
                          </span>
                        </div>
                        <textarea
                          value={currentAnswer?.content ?? ""}
                          placeholder={question.placeholder}
                          rows={3}
                          className="mt-3 w-full resize-none rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none ring-2 ring-transparent transition focus:ring-sky-400/60"
                          onChange={(event) =>
                            handleAnswerChange(question.id, event.target.value)
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-black/50">
              <div className="flex flex-col gap-4 border-b border-white/10 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-semibold uppercase tracking-wide text-slate-300">
                    Deliverables
                  </div>
                  <p className="text-xs text-slate-400">
                    Generated artifacts update in real time as you refine the blueprint.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleCopy}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:border-emerald-300/50 hover:bg-emerald-500/20"
                  >
                    <Copy className="h-4 w-4" />
                    {isCopying ? "Copied" : "Copy Bundle"}
                  </button>
                  <button
                    onClick={handleDownload}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:border-sky-300/50 hover:bg-sky-500/20"
                  >
                    <Download className="h-4 w-4" />
                    Download JSON
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-4 px-6 pb-6 pt-4">
                <div className="flex flex-wrap gap-2">
                  {ARTIFACT_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-2xl px-4 py-2 text-sm font-medium transition ${
                        activeTab === tab.id
                          ? "bg-sky-500 text-slate-950"
                          : "border border-white/10 bg-white/5 text-slate-200 hover:border-sky-400/40 hover:bg-sky-500/10"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/40 p-5">
                  <pre className="max-h-[28rem] overflow-y-auto text-left text-sm text-slate-100">
                    {activeContent ?? "Provide more details to generate artifacts."}
                  </pre>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
