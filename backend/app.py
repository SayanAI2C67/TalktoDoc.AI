import os, json, tempfile
from datetime import datetime
from flask import Flask, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv
from openai import OpenAI

# Load .env locally (on Render, set env var in dashboard)
load_dotenv()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
client = OpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY else None

app = Flask(__name__)
# Allow browser calls (production: restrict to your Vercel domain)
CORS(app, resources={r"/api/*": {"origins": "*"}})

@app.route("/api/health")
def health():
    return jsonify({"status": "ok", "service": "Talk2Doc.AI backend", "time_utc": datetime.utcnow().isoformat()+"Z"})

def extract_from_transcript(transcript: str):
    """
    Use GPT to convert free text into structured clinical JSON.
    Gracefully fallback if parsing fails or API key missing.
    """
    if not client:
        return {"symptoms": [], "medications": [], "red_flags": [], "history": transcript, "summary": transcript[:140]}

    prompt = f"""
You extract clinical info from patient speech and return STRICT JSON.

Keys:
- symptoms: list of objects {{name, onset, duration, severity, modifiers}}
- medications: list of strings
- red_flags: list of strings
- history: string
- summary: one sentence summary
Return ONLY JSON.
Transcript:
"""{transcript}"""
"""
    try:
        msg = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role":"system", "content":"Return only valid JSON with those keys."},
                {"role":"user", "content": prompt}
            ],
            temperature=0
        )
        out = msg.choices[0].message.content
        return json.loads(out)
    except Exception:
        return {"symptoms": [], "medications": [], "red_flags": [], "history": transcript, "summary": transcript[:140]}

def build_markdown(name, age, extracted):
    now = datetime.now().strftime("%Y-%m-%d %H:%M")
    def lines(key):
        arr = extracted.get(key) or []
        if key == "symptoms":
            return "\n".join([f"- {s.get('name','?')} (onset: {s.get('onset','?')}; severity: {s.get('severity','?')}; duration: {s.get('duration','?')}; modifiers: {s.get('modifiers','-')})" for s in arr]) or "- (not provided)"
        return "\n".join([f"- {x}" for x in arr]) or "- (none reported)"
    return f"""# Clinical Note
**Patient:** {name or "Unknown"} — **Age:** {age or "-"} — **Date:** {now}

## Chief Complaint
{extracted.get("summary") or "Patient presents with symptoms as described."}

## History of Present Illness
{extracted.get("history") or "(Add onset, context, relieving/worsening factors.)"}

## Symptoms
{lines("symptoms")}

## Medications
{lines("medications")}

## Red Flags
{lines("red_flags")}

## Suggested Next Steps
- Schedule in-person evaluation
- Basic vitals and physical exam
- Consider labs/imaging as clinically indicated

## Recommended Specialist
General Physician
"""

@app.route("/api/analyze", methods=["POST"])
def analyze():
    """
    Accepts JSON: { transcript, name, age }
    OR multipart/form-data with 'file' (audio webm/mp3/wav) to transcribe (Whisper) then analyze.
    """
    transcript = None
    name = ""
    age = ""

    # JSON input
    if request.content_type and request.content_type.startswith("application/json"):
        data = request.get_json(force=True) or {}
        transcript = data.get("transcript") or ""
        name = data.get("name") or ""
        age = data.get("age") or ""
    else:
        # multipart input
        name = request.form.get("name", "")
        age = request.form.get("age", "")
        transcript = request.form.get("transcript", "")

        # If audio file provided, transcribe with Whisper
        file = request.files.get("file")
        if file:
            if not client:
                return jsonify({"error":"server_missing_openai_key"}), 500
            try:
                with tempfile.NamedTemporaryFile(delete=False) as tmp:
                    file.save(tmp.name)
                    tmp.flush()
                    with open(tmp.name, "rb") as audio_file:
                        tr = client.audio.transcriptions.create(
                            model="whisper-1",
                            file=audio_file
                        )
                    transcript = tr.text or transcript
            except Exception as e:
                return jsonify({"error":"transcription_failed","detail":str(e)}), 500

    if not transcript or not transcript.strip():
        return jsonify({"error":"no_transcript"}), 400

    extracted = extract_from_transcript(transcript)
    report_md = build_markdown(name, age, extracted)
    return jsonify({
        "transcript": transcript,
        "extracted": extracted,
        "report_markdown": report_md
    })

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "8000")), debug=True)
