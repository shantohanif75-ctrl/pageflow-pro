"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Code2,
  Eye,
  Save,
  Monitor,
  Smartphone,
  Tablet,
  CheckCircle,
} from "lucide-react";
import { getPage, savePage } from "@/lib/storage";

const DEFAULT_CODE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My Landing Page</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      text-align: center;
      padding: 50px 20px;
      background: #f8fafc;
    }
    h1 { color: #2563eb; }
    button {
      padding: 12px 24px;
      background: #2563eb;
      color: white;
      border: none;
      border-radius: 8px;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <h1>Welcome to My Landing Page</h1>
  <p>Your landing page starts here.</p>
  <button>Get Started</button>
</body>
</html>`;

export default function EditorPage() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [pageName, setPageName] = useState("My Landing Page");
  const [pageId, setPageId] = useState("");
  const [device, setDevice] = useState("desktop");
  const [saved, setSaved] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");

    if (id) {
      const page = getPage(id);

      if (page) {
        setPageId(page.id);
        setPageName(page.name);
        setCode(page.code);
        setSaved(true);
      }
    }

    setLoaded(true);
  }, []);

  function updateCode(value: string) {
    setCode(value);
    setSaved(false);
  }

  function saveDraft() {
    try {
      const page = savePage({
        id: pageId || undefined,
        name: pageName,
        code,
      });

      setPageId(page.id);
      setPageName(page.name);
      setSaved(true);

      window.history.replaceState(
        {},
        "",
        `/editor?id=${encodeURIComponent(page.id)}`
      );
    } catch {
      alert("Could not save page. Please try again.");
    }
  }

  return (
    <main className="min-h-screen bg-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-4">
        <div className="flex items-center gap-3">
          <a href="/" className="text-slate-500">
            <ArrowLeft size={21} />
          </a>

          <div>
            <h1 className="font-bold">Landing Page Editor</h1>
            <p className="text-xs text-slate-400">
              Single Code Editor
            </p>
          </div>
        </div>

        <button
          onClick={saveDraft}
          disabled={!loaded}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {saved ? <CheckCircle size={16} /> : <Save size={16} />}
          {saved ? "Saved" : "Save Draft"}
        </button>
      </header>

      <div className="border-b bg-white px-4 py-4">
        <label className="mb-2 block text-sm font-semibold text-slate-700">
          Landing Page Name
        </label>

        <input
          type="text"
          value={pageName}
          onChange={(event) => {
            setPageName(event.target.value);
            setSaved(false);
          }}
          placeholder="Enter landing page name"
          className="w-full max-w-xl rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500"
        />

        <p className="mt-2 text-xs text-slate-400">
          Give your landing page a name before saving.
        </p>
      </div>

      <div className="grid min-h-[calc(100vh-150px)] grid-cols-1 lg:grid-cols-2">
        <section className="flex min-h-[500px] flex-col border-r bg-white">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-2 font-bold">
              <Code2 size={18} className="text-blue-600" />
              HTML / CSS / JavaScript
            </div>

            <span className="text-xs text-slate-400">
              {saved ? "Draft saved" : "Unsaved changes"}
            </span>
          </div>

          <textarea
            value={code}
            onChange={(event) => updateCode(event.target.value)}
            spellCheck={false}
            aria-label="Landing page source code"
            className="min-h-[450px] flex-1 resize-none bg-slate-950 p-5 font-mono text-sm leading-6 text-green-300 outline-none"
          />
        </section>

        <section className="flex min-h-[500px] flex-col bg-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-3">
            <div className="flex items-center gap-2 font-bold">
              <Eye size={18} className="text-blue-600" />
              Live Preview
            </div>

            <div className="flex gap-1">
              {[
                { name: "desktop", icon: Monitor },
                { name: "tablet", icon: Tablet },
                { name: "mobile", icon: Smartphone },
              ].map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.name}
                    onClick={() => setDevice(item.name)}
                    aria-label={`${item.name} preview`}
                    className={`rounded-lg p-2 ${
                      device === item.name
                        ? "bg-blue-50 text-blue-600"
                        : "text-slate-400"
                    }`}
                  >
                    <Icon size={19} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-1 justify-center overflow-auto p-4">
            <div
              className={`h-full min-h-[450px] w-full overflow-hidden rounded-xl border bg-white shadow-sm ${
                device === "mobile"
                  ? "max-w-[375px]"
                  : device === "tablet"
                  ? "max-w-[768px]"
                  : "max-w-full"
              }`}
            >
              <iframe
                title="Landing page preview"
                sandbox="allow-scripts"
                srcDoc={code}
                className="h-full min-h-[450px] w-full border-0"
              />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}