import React, { useRef, useState } from "react";
import { API_BASE } from "./config";

function downloadText(filename, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
  a.download = filename;
  a.click();
}

function useRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [blob, setBlob] = useState(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  const start = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mr = new MediaRecorder(stream);
    mediaRecorderRef.current = mr;
    chunksRef.current = [];
    mr.ondataavailable = (e) => chunksRef.current.push(e.data);
    mr.onstop = () => {
      const b = new Blob(chunksRef.current, { type: "audio/webm" });
      setBlob(b);
    };
    mr.start();
    setIsRecording(true);
  };

  const stop = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  const reset = () => setBlob(null);

  return { isRecording, blob, start, stop, reset };
}

export default function App() {
  const { isRecording, blob, start, stop, reset } = useRecorder();
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [transcript, setTranscript] = useState("");
  const [report, setReport] = useState("");
  const [loading, setLoading] = useState(false);

  const analyzeText = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/analyze`, {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ transcript, name, age })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Backend error");
      setReport(data.report_markdown || "");
    } catch (e) {
      alert(e.message);
    } finally {
      setLoading(false);
    }
  };

  const analyzeAudio = async () => {
    if (!blob) return alert("Record audio first");
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", blob, "recording.webm");
      fd.append("name", name);
      fd.append("age", age);
      const res = await fetch(`${API_BASE}/api/analyze`, { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Backend error");
      setTranscript(data.transcript || "");
      setReport(data.report_markdown || "");
    } catch (e) {
      alert(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50 text-slate-900">
      <header className="border-b bg-white/80 backdrop-blur">
        <div className="container py-4 flex items-center justify-between">
          <div className="font-extrabold tracking-tight text-lg">Talk2Doc<span className="text-rose-600">.AI</span></div>
          <nav className="text-sm hidden sm:flex gap-6">
            <a href="#demo" className="hover:text-rose-600">Demo</a>
            <a href="#how" className="hover:text-rose-600">How it works</a>
          </nav>
        </div>
      </header>

      <main>
        <section className="container py-12 grid md:grid-cols-2 gap-8 items-start" id="demo">
          <div>
            <span className="inline-block text-xs px-2 py-1 rounded bg-slate-100">MVP Demo</span>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight">Turn patient speech into a doctor-ready report.</h1>
            <p className="mt-3 text-slate-600">Record audio or paste text. The backend transcribes (Whisper) and structures your note (GPT).</p>

            <div className="mt-6 grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <input className="border rounded px-3 py-2" placeholder="Patient name" value={name} onChange={e=>setName(e.target.value)} />
                <input className="border rounded px-3 py-2" placeholder="Age" value={age} onChange={e=>setAge(e.target.value)} />
              </div>
              <textarea className="border rounded px-3 py-2 h-32" placeholder="Or type/paste transcript here..." value={transcript} onChange={e=>setTranscript(e.target.value)} />
              <div className="flex gap-3">
                <button className="px-4 py-2 rounded bg-rose-600 text-white disabled:opacity-50" onClick={analyzeText} disabled={loading}>{loading ? "Generating..." : "Generate from Text"}</button>
                <button className="px-4 py-2 rounded border" onClick={()=>setTranscript("Hi doctor, I’ve had a fever for two days, mild cough especially at night, slight headache, and I’m taking paracetamol. No chest pain or shortness of breath.")}>Load sample</button>
              </div>
            </div>

            <div className="mt-8 border rounded p-4">
              <div className="font-semibold mb-2">Record audio</div>
              <div className="flex gap-3 items-center">
                {!isRecording ? (
                  <button className="px-4 py-2 rounded border" onClick={start}>Start</button>
                ) : (
                  <button className="px-4 py-2 rounded bg-red-600 text-white" onClick={stop}>Stop</button>
                )}
                <button className="px-4 py-2 rounded border" onClick={reset}>Reset</button>
                <button className="px-4 py-2 rounded bg-emerald-600 text-white disabled:opacity-50" onClick={analyzeAudio} disabled={loading || !blob}>
                  {loading ? "Uploading..." : "Analyze Audio"}
                </button>
              </div>
              <div className="mt-3">{blob ? <audio controls src={URL.createObjectURL(blob)} /> : <p className="text-sm text-slate-500">No recording yet.</p>}</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border p-4">
            <div className="font-semibold">Doctor-ready report (Markdown)</div>
            {report ? (
              <pre className="mt-3 whitespace-pre-wrap text-sm bg-slate-50 p-3 rounded border max-h-[60vh] overflow-auto">{report}</pre>
            ) : (
              <p className="mt-3 text-slate-500">Generate a report to see it here.</p>
            )}
            <div className="mt-3 flex gap-3">
              <button className="px-4 py-2 rounded border" onClick={()=>navigator.clipboard.writeText(report || "")}>Copy</button>
              <button className="px-4 py-2 rounded bg-sky-600 text-white" onClick={()=>downloadText(`Talk2Doc_Report_${(name||"patient").replace(/\s+/g,"_")}.md`, report || "No report")}>Download .md</button>
            </div>
          </div>
        </section>

        <section className="container py-10" id="how">
          <h2 className="text-2xl font-bold mb-3">How it works</h2>
          <ol className="list-decimal pl-6 space-y-1 text-slate-700">
            <li>Record audio (browser) or paste text.</li>
            <li>Backend transcribes audio with Whisper (if audio).</li>
            <li>GPT extracts structured clinical info and returns a report.</li>
          </ol>
        </section>
      </main>

      <footer className="border-t">
        <div className="container py-6 text-sm text-slate-500">© {new Date().getFullYear()} Talk2Doc.AI</div>
      </footer>
    </div>
  );
}
