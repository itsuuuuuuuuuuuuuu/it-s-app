import { useState, useRef, useEffect, useCallback } from "react";

// ────────────────────────────────────────────────────────────
// CONSTANTS
// ────────────────────────────────────────────────────────────
const TABS = ["ノート", "AI問題", "添削"];

const PEN_SIZES   = [2, 5, 10, 18];
const PEN_COLORS  = ["#ffffff","#f472b6","#fb923c","#facc15","#4ade80","#60a5fa","#c084fc","#000000"];
const ERASER_SIZE = 24;

const sampleQuestions = [
  {
    question: "光合成が行われる細胞小器官はどれか？",
    type: "multiple_choice",
    choices: ["ミトコンドリア", "葉緑体", "リボソーム", "核"],
    answer: "葉緑体",
    explanation: "光合成は葉緑体（クロロプラスト）で行われます。",
    userAnswer: null, revealed: false,
  },
  {
    question: "光合成で生成される有機物は何か？",
    type: "short_answer",
    answer: "グルコース（C₆H₁₂O₆）",
    explanation: "二酸化炭素と水からグルコースが合成されます。",
    userAnswer: null, revealed: false,
  },
];

// ────────────────────────────────────────────────────────────
// HANDWRITING CANVAS COMPONENT
// ────────────────────────────────────────────────────────────
function HandwritingCanvas({ onImageUpdate }) {
  const canvasRef     = useRef(null);
  const overlayRef    = useRef(null); // cursor layer
  const drawing       = useRef(false);
  const lastPos       = useRef(null);
  const historyRef    = useRef([]);   // undo stack
  const redoRef       = useRef([]);

  const [tool,       setTool]       = useState("pen");   // pen | eraser
  const [penSize,    setPenSize]    = useState(5);
  const [penColor,   setPenColor]   = useState("#ffffff");
  const [canUndo,    setCanUndo]    = useState(false);
  const [canRedo,    setCanRedo]    = useState(false);

  // ── canvas setup ──
  useEffect(() => {
    const canvas  = canvasRef.current;
    const ctx     = canvas.getContext("2d");
    ctx.fillStyle = "#1a1a2e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    saveSnapshot();
  }, []);

  const saveSnapshot = () => {
    const canvas = canvasRef.current;
    historyRef.current.push(canvas.toDataURL());
    redoRef.current = [];
    setCanUndo(historyRef.current.length > 1);
    setCanRedo(false);
  };

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width  / rect.width;
    const scaleY = canvas.height / rect.height;
    const src = e.touches ? e.touches[0] : e;
    return {
      x: (src.clientX - rect.left)  * scaleX,
      y: (src.clientY - rect.top)   * scaleY,
    };
  };

  const startDraw = (e) => {
    e.preventDefault();
    drawing.current = true;
    const canvas = canvasRef.current;
    const ctx    = canvas.getContext("2d");
    const pos    = getPos(e, canvas);
    lastPos.current = pos;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, (tool === "eraser" ? ERASER_SIZE : penSize) / 2, 0, Math.PI * 2);
    ctx.fillStyle = tool === "eraser" ? "#1a1a2e" : penColor;
    ctx.fill();
  };

  const draw = (e) => {
    e.preventDefault();
    if (!drawing.current) return;
    const canvas = canvasRef.current;
    const ctx    = canvas.getContext("2d");
    const pos    = getPos(e, canvas);

    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = tool === "eraser" ? "#1a1a2e" : penColor;
    ctx.lineWidth   = tool === "eraser" ? ERASER_SIZE : penSize;
    ctx.lineCap     = "round";
    ctx.lineJoin    = "round";
    ctx.stroke();
    lastPos.current = pos;
  };

  const endDraw = () => {
    if (!drawing.current) return;
    drawing.current = false;
    saveSnapshot();
    onImageUpdate && onImageUpdate(canvasRef.current.toDataURL("image/png").split(",")[1]);
  };

  const undo = () => {
    if (historyRef.current.length <= 1) return;
    redoRef.current.push(historyRef.current.pop());
    const img = new Image();
    img.onload = () => {
      const ctx = canvasRef.current.getContext("2d");
      ctx.drawImage(img, 0, 0);
    };
    img.src = historyRef.current[historyRef.current.length - 1];
    setCanUndo(historyRef.current.length > 1);
    setCanRedo(true);
  };

  const redo = () => {
    if (!redoRef.current.length) return;
    const snapshot = redoRef.current.pop();
    historyRef.current.push(snapshot);
    const img = new Image();
    img.onload = () => {
      const ctx = canvasRef.current.getContext("2d");
      ctx.drawImage(img, 0, 0);
    };
    img.src = snapshot;
    setCanUndo(true);
    setCanRedo(redoRef.current.length > 0);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx    = canvas.getContext("2d");
    ctx.fillStyle = "#1a1a2e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    saveSnapshot();
    onImageUpdate && onImageUpdate(null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>

      {/* ── Toolbar ── */}
      <div style={{
        display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center",
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: "14px", padding: "10px 14px",
      }}>

        {/* Tool toggle */}
        <div style={{ display: "flex", gap: "4px" }}>
          {["pen","eraser"].map(t => (
            <button key={t} onClick={() => setTool(t)} title={t === "pen" ? "ペン" : "消しゴム"}
              style={{
                width: "34px", height: "34px", borderRadius: "10px", border: "none",
                background: tool === t ? "rgba(167,139,250,0.35)" : "rgba(255,255,255,0.06)",
                color: "#fff", fontSize: "17px", cursor: "pointer", display:"flex",
                alignItems:"center", justifyContent:"center",
              }}>
              {t === "pen" ? "✏️" : "🧹"}
            </button>
          ))}
        </div>

        <div style={{ width: "1px", height: "28px", background: "rgba(255,255,255,0.12)" }} />

        {/* Pen sizes */}
        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
          {PEN_SIZES.map(s => (
            <button key={s} onClick={() => { setTool("pen"); setPenSize(s); }}
              style={{
                width: `${Math.max(18, s * 2 + 6)}px`,
                height: `${Math.max(18, s * 2 + 6)}px`,
                borderRadius: "50%", border: penSize === s && tool === "pen"
                  ? "2px solid #a78bfa" : "2px solid rgba(255,255,255,0.15)",
                background: penColor, cursor: "pointer",
                transition: "transform 0.15s",
                transform: penSize === s && tool === "pen" ? "scale(1.2)" : "scale(1)",
              }} />
          ))}
        </div>

        <div style={{ width: "1px", height: "28px", background: "rgba(255,255,255,0.12)" }} />

        {/* Colors */}
        <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
          {PEN_COLORS.map(c => (
            <button key={c} onClick={() => { setTool("pen"); setPenColor(c); }}
              style={{
                width: "22px", height: "22px", borderRadius: "50%", border:
                  penColor === c && tool === "pen" ? "2px solid #fff" : "2px solid rgba(255,255,255,0.2)",
                background: c, cursor: "pointer",
                transform: penColor === c && tool === "pen" ? "scale(1.3)" : "scale(1)",
                transition: "transform 0.15s",
              }} />
          ))}
        </div>

        <div style={{ marginLeft: "auto", display: "flex", gap: "6px" }}>
          <button onClick={undo} disabled={!canUndo} title="元に戻す"
            style={iconBtn(!canUndo)}>↩️</button>
          <button onClick={redo} disabled={!canRedo} title="やり直す"
            style={iconBtn(!canRedo)}>↪️</button>
          <button onClick={clearCanvas} title="全消去"
            style={iconBtn(false)}>🗑️</button>
        </div>
      </div>

      {/* ── Canvas ── */}
      <div style={{ position: "relative", borderRadius: "16px", overflow: "hidden",
        boxShadow: "0 0 0 1px rgba(255,255,255,0.08), 0 8px 32px rgba(0,0,0,0.4)" }}>
        <canvas
          ref={canvasRef}
          width={800} height={500}
          onMouseDown={startDraw} onMouseMove={draw}
          onMouseUp={endDraw}   onMouseLeave={endDraw}
          onTouchStart={startDraw} onTouchMove={draw}
          onTouchEnd={endDraw}
          style={{
            width: "100%", display: "block",
            cursor: tool === "eraser" ? "cell" : "crosshair",
            touchAction: "none",
          }}
        />
        {/* ruled lines overlay */}
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          backgroundImage: "repeating-linear-gradient(transparent, transparent 39px, rgba(255,255,255,0.04) 39px, rgba(255,255,255,0.04) 40px)",
        }} />
      </div>
      <p style={{ margin: 0, fontSize: "11px", color: "rgba(255,255,255,0.25)", textAlign: "center" }}>
        スタイラスまたはマウスで書けます · タッチ対応
      </p>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// IMAGE UPLOAD COMPONENT
// ────────────────────────────────────────────────────────────
function ImageUpload({ label, value, onChange }) {
  const fileRef = useRef(null);

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange({
      dataUrl: reader.result,
      base64: reader.result.split(",")[1],
      type: file.type,
    });
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange({
      dataUrl: reader.result,
      base64: reader.result.split(",")[1],
      type: file.type,
    });
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <label style={labelStyle}>{label}</label>
      {value ? (
        <div style={{ position: "relative", borderRadius: "12px", overflow: "hidden",
          border: "1px solid rgba(255,255,255,0.15)" }}>
          <img src={value.dataUrl} alt="upload" style={{ width: "100%", display: "block", maxHeight: "260px", objectFit: "contain", background: "#111" }} />
          <button onClick={() => onChange(null)}
            style={{
              position: "absolute", top: "8px", right: "8px",
              background: "rgba(0,0,0,0.65)", border: "none", borderRadius: "8px",
              color: "#fff", padding: "4px 10px", cursor: "pointer", fontSize: "12px",
            }}>✕ 削除</button>
        </div>
      ) : (
        <div
          onClick={() => fileRef.current.click()}
          onDragOver={e => e.preventDefault()}
          onDrop={handleDrop}
          style={{
            border: "2px dashed rgba(167,139,250,0.35)",
            borderRadius: "12px", padding: "32px 16px",
            textAlign: "center", cursor: "pointer",
            background: "rgba(167,139,250,0.04)",
            transition: "background 0.2s",
          }}
        >
          <div style={{ fontSize: "28px", marginBottom: "8px" }}>📷</div>
          <div style={{ fontSize: "13px", color: "rgba(255,255,255,0.5)" }}>
            クリックまたはドラッグで画像を追加
          </div>
          <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.25)", marginTop: "4px" }}>
            JPG / PNG / WEBP
          </div>
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleFile} />
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// MAIN APP
// ────────────────────────────────────────────────────────────
export default function ItsApp() {
  const [activeTab, setActiveTab]       = useState(0);
  const [noteMode,  setNoteMode]        = useState("text"); // text | draw
  const [textNote,  setTextNote]        = useState("# 光合成のしくみ\n\n光合成は植物が光エネルギーを使って、二酸化炭素と水からグルコースと酸素を作り出す過程。\n\n## 反応式\n6CO₂ + 6H₂O + 光 → C₆H₁₂O₆ + 6O₂\n\n## 場所\n葉緑体（クロロプラスト）\n- チラコイド膜：光反応\n- ストロマ：カルビン回路");
  const textNoteRef = useRef(textNote); // ← 常に最新値を保持
  const [noteTitle, setNoteTitle]       = useState("光合成のしくみ");
  const [canvasB64, setCanvasB64]       = useState(null);
  const canvasB64Ref = useRef(null);    // ← 同上

  const [questions, setQuestions]       = useState(sampleQuestions);
  const [generating, setGenerating]     = useState(false);
  const [shortInput, setShortInput]     = useState({});

  const [reviewQ,   setReviewQ]         = useState("");
  const [myAnswer,  setMyAnswer]        = useState("");
  const [modelAns,  setModelAns]        = useState("");
  const [qImage,    setQImage]          = useState(null);   // { dataUrl, base64, type }
  const [myImage,   setMyImage]         = useState(null);
  const [modelImage,setModelImage]      = useState(null);
  const [reviewResult, setReviewResult] = useState(null);
  const [reviewing, setReviewing]       = useState(false);

  // ── Quiz generation ──
  const handleGenerateQuiz = async (overrideNote, overrideCanvas, overrideMode) => {
    setGenerating(true);
    const currentMode    = overrideMode  ?? noteMode;
    const currentNote    = overrideNote  ?? textNoteRef.current;
    const currentCanvas  = overrideCanvas ?? canvasB64Ref.current;
    const noteContent    = currentMode === "text" ? currentNote : "[手書きノート（画像）]";
    const contentArr = [];

    if (currentMode === "draw" && currentCanvas) {
      contentArr.push({ type: "image", source: { type: "base64", media_type: "image/png", data: currentCanvas } });
    }
    contentArr.push({
      type: "text",
      text: `以下のノートから3問の問題を作成してください。JSON配列のみ返してください（コードブロック不要）。\n\nノート:\n${noteContent}\n\n形式:\n[{"question":"問題文","type":"multiple_choice","choices":["A","B","C","D"],"answer":"正解","explanation":"解説"},{"question":"問題文","type":"short_answer","answer":"正解","explanation":"解説"}]`,
    });

    try {
      const res  = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514", max_tokens: 1000,
          messages: [{ role: "user", content: contentArr }],
        }),
      });
      const data = await res.json();
      const text = data.content?.[0]?.text || "[]";
      const parsed = JSON.parse(text.replace(/```json|```/g, "").trim());
      setQuestions(parsed.map(q => ({ ...q, userAnswer: null, revealed: false })));
    } catch { alert("問題生成に失敗しました。"); }
    setGenerating(false);
  };

  // ── Review ──
  const handleReview = async () => {
    setReviewing(true);
    const contentArr = [];

    // attach images if present
    [qImage, myImage, modelImage].forEach((img, i) => {
      if (img) {
        contentArr.push({ type: "image", source: { type: "base64", media_type: img.type, data: img.base64 } });
        contentArr.push({ type: "text", text: `↑ ${["テスト問題", "自分の回答", "模範解答"][i]}の画像` });
      }
    });

    contentArr.push({
      type: "text",
      text: `テストを添削してアドバイスをください。\n\n問題: ${reviewQ || "（画像参照）"}\n自分の回答: ${myAnswer || "（画像参照）"}\n模範解答: ${modelAns || "（画像参照）"}\n\n**採点**: 正解/部分正解/不正解\n**良かった点**: \n**改善点**: \n**次回のアドバイス**:`,
    });

    try {
      const res  = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514", max_tokens: 1000,
          messages: [{ role: "user", content: contentArr }],
        }),
      });
      const data = await res.json();
      setReviewResult(data.content?.[0]?.text || "");
    } catch { alert("添削に失敗しました。"); }
    setReviewing(false);
  };

  const handleChoiceSelect = (qi, choice) => {
    setQuestions(prev => prev.map((q, i) =>
      i === qi ? { ...q, userAnswer: choice, revealed: true } : q));
  };
  const handleShortReveal = (qi) => {
    setQuestions(prev => prev.map((q, i) =>
      i === qi ? { ...q, userAnswer: shortInput[qi] || "", revealed: true } : q));
  };

  // ────────────────────────────────────────────────────────
  // RENDER
  // ────────────────────────────────────────────────────────
  return (
    <div style={{
      minHeight: "100vh",
      background: "#0d0d1a",
      fontFamily: "'Hiragino Sans', 'Noto Sans JP', sans-serif",
      color: "#fff",
    }}>
      {/* ── Header ── */}
      <header style={{
        padding: "18px 24px 0",
        display: "flex", alignItems: "center", gap: "14px",
      }}>
        <span style={{
          fontSize: "26px", fontWeight: "800", letterSpacing: "-1px",
          background: "linear-gradient(120deg,#a78bfa,#60a5fa,#f472b6)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        }}>it's</span>
        <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.3)", marginTop: "2px" }}>
          AIで学ぶノートアプリ
        </span>
      </header>

      {/* ── Tabs ── */}
      <div style={{
        display: "flex", padding: "16px 24px 0",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
      }}>
        {TABS.map((tab, i) => (
          <button key={tab} onClick={() => setActiveTab(i)} style={{
            padding: "9px 20px", background: "none", border: "none",
            color: activeTab === i ? "#a78bfa" : "rgba(255,255,255,0.35)",
            fontWeight: activeTab === i ? "700" : "400",
            fontSize: "14px", cursor: "pointer",
            borderBottom: activeTab === i ? "2px solid #a78bfa" : "2px solid transparent",
          }}>{tab}</button>
        ))}
      </div>

      <div style={{ padding: "22px 24px 40px", maxWidth: "720px", margin: "0 auto" }}>

        {/* ══════════════ NOTE TAB ══════════════ */}
        {activeTab === 0 && (
          <div>
            {/* title */}
            <input value={noteTitle} onChange={e => setNoteTitle(e.target.value)}
              placeholder="ノートのタイトル"
              style={{ ...inputBase, fontSize: "17px", fontWeight: "700", marginBottom: "12px" }} />

            {/* mode toggle */}
            <div style={{
              display: "flex", gap: "6px", marginBottom: "14px",
              background: "rgba(255,255,255,0.04)", borderRadius: "12px",
              padding: "4px", width: "fit-content",
            }}>
              {[["text","📝 テキスト"],["draw","✏️ 手書き"]].map(([m, lbl]) => (
                <button key={m} onClick={() => setNoteMode(m)} style={{
                  padding: "7px 18px", borderRadius: "9px", border: "none",
                  background: noteMode === m ? "rgba(167,139,250,0.3)" : "transparent",
                  color: noteMode === m ? "#c4b5fd" : "rgba(255,255,255,0.4)",
                  fontSize: "13px", fontWeight: noteMode === m ? "600" : "400",
                  cursor: "pointer", transition: "all 0.2s",
                }}>{lbl}</button>
              ))}
            </div>

            {noteMode === "text" ? (
              <textarea value={textNote} onChange={e => { setTextNote(e.target.value); textNoteRef.current = e.target.value; }}
                placeholder="ノートを書いてみよう…" rows={14}
                style={{ ...inputBase, lineHeight: "1.8", resize: "vertical", fontSize: "14px" }} />
            ) : (
              <HandwritingCanvas onImageUpdate={b64 => { setCanvasB64(b64); canvasB64Ref.current = b64; }} />
            )}

            <div style={{ display: "flex", gap: "10px", marginTop: "14px" }}>
              <button style={primaryBtn}>💾 保存</button>
              <button onClick={() => {
                const snap = textNoteRef.current;
                const snapCanvas = canvasB64Ref.current;
                const snapMode = noteMode;
                setActiveTab(1);
                handleGenerateQuiz(snap, snapCanvas, snapMode);
              }} style={secondaryBtn}>
                🤖 このノートで問題を作る
              </button>
            </div>
          </div>
        )}

        {/* ══════════════ QUIZ TAB ══════════════ */}
        {activeTab === 1 && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
              <h2 style={{ margin: 0, fontSize: "15px", fontWeight: "700", color: "rgba(255,255,255,0.75)" }}>
                📝 AIが作った問題
              </h2>
              <button onClick={handleGenerateQuiz} disabled={generating}
                style={{ ...primaryBtn, padding: "8px 16px", fontSize: "12px" }}>
                {generating ? "⏳ 生成中…" : "🔄 再生成"}
              </button>
            </div>

            {generating ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "rgba(255,255,255,0.35)" }}>
                <div style={{ fontSize: "34px", marginBottom: "10px" }}>⏳</div>
                AIが問題を考えています…
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {questions.map((q, qi) => (
                  <div key={qi} style={{
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.09)",
                    borderRadius: "16px", padding: "18px",
                  }}>
                    <div style={{ fontSize: "11px", color: "#a78bfa", marginBottom: "8px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      Q{qi + 1} · {q.type === "multiple_choice" ? "選択問題" : "記述問題"}
                    </div>
                    <div style={{ fontSize: "15px", marginBottom: "14px", lineHeight: "1.65" }}>{q.question}</div>

                    {q.type === "multiple_choice" && q.choices && (
                      <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                        {q.choices.map((c, ci) => {
                          const sel = q.userAnswer === c, correct = c === q.answer;
                          return (
                            <button key={ci} onClick={() => !q.revealed && handleChoiceSelect(qi, c)}
                              style={{
                                background: q.revealed ? (correct ? "rgba(52,211,153,0.14)" : sel ? "rgba(248,113,113,0.14)" : "rgba(255,255,255,0.04)") : sel ? "rgba(167,139,250,0.14)" : "rgba(255,255,255,0.04)",
                                border: `1px solid ${q.revealed ? (correct ? "#34d399" : sel ? "#f87171" : "rgba(255,255,255,0.09)") : sel ? "#a78bfa" : "rgba(255,255,255,0.09)"}`,
                                borderRadius: "10px", padding: "11px 14px",
                                color: "#fff", textAlign: "left",
                                cursor: q.revealed ? "default" : "pointer",
                                fontSize: "14px", transition: "all 0.15s",
                              }}>
                              {String.fromCharCode(65 + ci)}. {c}
                              {q.revealed && correct && "  ✅"}
                              {q.revealed && sel && !correct && "  ❌"}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {q.type === "short_answer" && !q.revealed && (
                      <div style={{ display: "flex", gap: "8px" }}>
                        <input placeholder="回答を入力…"
                          value={shortInput[qi] || ""}
                          onChange={e => setShortInput(p => ({ ...p, [qi]: e.target.value }))}
                          style={{ ...inputBase, flex: 1, padding: "9px 14px", fontSize: "14px" }} />
                        <button onClick={() => handleShortReveal(qi)}
                          style={{ ...primaryBtn, padding: "9px 16px", fontSize: "13px" }}>確認</button>
                      </div>
                    )}
                    {q.type === "short_answer" && q.revealed && (
                      <div style={{ background: "rgba(52,211,153,0.1)", border: "1px solid rgba(52,211,153,0.3)", borderRadius: "9px", padding: "10px 14px", fontSize: "14px" }}>
                        ✅ 正解: {q.answer}
                      </div>
                    )}

                    {q.revealed && (
                      <div style={{ marginTop: "11px", padding: "11px 14px", background: "rgba(96,165,250,0.08)", border: "1px solid rgba(96,165,250,0.18)", borderRadius: "10px", fontSize: "13px", color: "rgba(255,255,255,0.65)", lineHeight: "1.6" }}>
                        💡 {q.explanation}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ══════════════ REVIEW TAB ══════════════ */}
        {activeTab === 2 && (
          <div>
            <h2 style={{ margin: "0 0 18px", fontSize: "15px", fontWeight: "700", color: "rgba(255,255,255,0.75)" }}>
              🔍 AIがテストを添削
            </h2>

            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>

              {/* テスト問題 */}
              <div style={sectionCard}>
                <div style={sectionTitle}>📄 テストの問題</div>
                <ImageUpload label="問題用紙の画像（任意）" value={qImage} onChange={setQImage} />
                <textarea value={reviewQ} onChange={e => setReviewQ(e.target.value)}
                  placeholder="問題文をテキストでも入力できます（任意）" rows={2}
                  style={{ ...inputBase, marginTop: "10px", fontSize: "13px" }} />
              </div>

              {/* 自分の回答 */}
              <div style={sectionCard}>
                <div style={sectionTitle}>✍️ 自分の回答</div>
                <ImageUpload label="回答用紙の画像（任意）" value={myImage} onChange={setMyImage} />
                <textarea value={myAnswer} onChange={e => setMyAnswer(e.target.value)}
                  placeholder="自分の回答をテキストでも入力できます（任意）" rows={2}
                  style={{ ...inputBase, marginTop: "10px", fontSize: "13px" }} />
              </div>

              {/* 模範解答 */}
              <div style={sectionCard}>
                <div style={sectionTitle}>📋 模範解答</div>
                <ImageUpload label="模範解答の画像（任意）" value={modelImage} onChange={setModelImage} />
                <textarea value={modelAns} onChange={e => setModelAns(e.target.value)}
                  placeholder="模範解答をテキストでも入力できます（任意）" rows={2}
                  style={{ ...inputBase, marginTop: "10px", fontSize: "13px" }} />
              </div>

              <button onClick={handleReview} disabled={reviewing} style={primaryBtn}>
                {reviewing ? "⏳ AIが分析中…" : "🤖 AIにアドバイスをもらう"}
              </button>
            </div>

            {reviewResult && (
              <div style={{
                marginTop: "22px",
                background: "rgba(167,139,250,0.08)",
                border: "1px solid rgba(167,139,250,0.25)",
                borderRadius: "16px", padding: "20px",
              }}>
                <div style={{ fontSize: "13px", color: "#a78bfa", fontWeight: "700", marginBottom: "12px" }}>
                  🤖 AIからのアドバイス
                </div>
                <div style={{ fontSize: "14px", lineHeight: "1.85", color: "rgba(255,255,255,0.82)", whiteSpace: "pre-wrap" }}>
                  {reviewResult}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// SHARED STYLES
// ────────────────────────────────────────────────────────────
const inputBase = {
  width: "100%", boxSizing: "border-box",
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "12px", padding: "13px 15px",
  color: "#fff", outline: "none",
  fontFamily: "inherit",
};

const primaryBtn = {
  background: "linear-gradient(135deg,#7c3aed,#2563eb)",
  border: "none", borderRadius: "12px",
  padding: "12px 20px", color: "#fff",
  fontSize: "14px", fontWeight: "600",
  cursor: "pointer", transition: "opacity 0.2s",
  whiteSpace: "nowrap",
};

const secondaryBtn = {
  background: "rgba(255,255,255,0.07)",
  border: "1px solid rgba(255,255,255,0.13)",
  borderRadius: "12px", padding: "12px 20px",
  color: "rgba(255,255,255,0.75)", fontSize: "14px",
  fontWeight: "500", cursor: "pointer",
  whiteSpace: "nowrap",
};

const labelStyle = {
  display: "block", fontSize: "11px",
  color: "rgba(255,255,255,0.4)", marginBottom: "6px",
  fontWeight: "600", letterSpacing: "0.06em", textTransform: "uppercase",
};

const sectionCard = {
  background: "rgba(255,255,255,0.03)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "14px", padding: "16px",
};

const sectionTitle = {
  fontSize: "13px", fontWeight: "700",
  color: "rgba(255,255,255,0.6)", marginBottom: "12px",
};

function iconBtn(disabled) {
  return {
    width: "34px", height: "34px", borderRadius: "10px", border: "none",
    background: "rgba(255,255,255,0.06)", color: disabled ? "rgba(255,255,255,0.2)" : "#fff",
    fontSize: "16px", cursor: disabled ? "not-allowed" : "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
  };
}
