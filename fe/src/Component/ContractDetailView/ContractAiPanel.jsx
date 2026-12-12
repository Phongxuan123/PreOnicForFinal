import { useState } from "react";
import aiService from "../../services/ai.service";
import { AI_DISCLAIMER } from "../LegalTermsEditor/legalTerms.config";
import "./ContractAiPanel.css";

const SEVERITY = {
  high: { label: "Nghiêm trọng", cls: "high" },
  medium: { label: "Cần lưu ý", cls: "medium" },
  low: { label: "Nhẹ", cls: "low" },
};
const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 };

const riskLevel = (n) => (n >= 67 ? "high" : n >= 34 ? "medium" : "low");

function RiskBar({ title, side }) {
  return (
    <div className="aip-risk">
      <div className="aip-risk-head">
        <span>{title}</span>
        <strong className={`aip-score ${riskLevel(side.score)}`}>{Math.round(side.score)}/100</strong>
      </div>
      <div className="aip-bar"><div className={`aip-bar-fill ${riskLevel(side.score)}`} style={{ width: `${Math.min(100, side.score)}%` }} /></div>
      {side.reasons?.length > 0 && <ul>{side.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>}
    </div>
  );
}

/** Hai nút AI ở trang chi tiết hợp đồng: giải thích dễ hiểu + rà soát rủi ro. Chỉ đọc, không sửa hợp đồng. */
export default function ContractAiPanel({ contractId }) {
  const [tab, setTab] = useState(null); // 'summary' | 'review'
  const [state, setState] = useState({ summary: null, review: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const run = async (kind) => {
    setTab(kind);
    setError("");
    if (state[kind]) return; // đã có kết quả, không gọi lại (tiết kiệm lượt AI)
    setLoading(true);
    try {
      const res = kind === "summary" ? await aiService.summarize(contractId) : await aiService.review(contractId);
      setState((s) => ({ ...s, [kind]: res.data }));
    } catch (err) {
      setError(err?.message || "AI chưa phản hồi được. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  const refresh = () => {
    setState((s) => ({ ...s, [tab]: null }));
    setTimeout(() => run(tab), 0);
  };

  const data = tab ? state[tab] : null;

  return (
    <div className="aip">
      <div className="aip-title">Trợ lý AI</div>
      <div className="aip-buttons">
        <button type="button" className={tab === "summary" ? "active" : ""} onClick={() => run("summary")} disabled={loading}>
          Giải thích hợp đồng
        </button>
        <button type="button" className={tab === "review" ? "active" : ""} onClick={() => run("review")} disabled={loading}>
          Rà soát rủi ro
        </button>
      </div>

      {loading && <p className="aip-loading" role="status">AI đang đọc hợp đồng, vui lòng chờ vài giây...</p>}
      {error && (
        <div className="aip-error" role="alert">
          {error} <button type="button" onClick={() => { setError(""); run(tab); }}>Thử lại</button>
        </div>
      )}

      {data && tab === "summary" && (
        <div className="aip-result">
          <p className="aip-overview">{data.overview}</p>
          {data.sections.map((s) => (
            <div key={s.key + s.title} className="aip-section">
              <h6>{s.title}</h6>
              <ul>
                {s.points.map((p, i) => (
                  <li key={i}>
                    {p.text}
                    {p.sources?.length > 0 && <span className="aip-src"> ({p.sources.join(", ")})</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {data && tab === "review" && (
        <div className="aip-result">
          <RiskBar title="Rủi ro với Nông dân" side={data.riskScore.farmer} />
          <RiskBar title="Rủi ro với Doanh nghiệp" side={data.riskScore.enterprise} />
          <h6 className="aip-issues-title">{data.issues.length ? `Phát hiện ${data.issues.length} vấn đề` : "Không phát hiện vấn đề đáng kể"}</h6>
          {[...data.issues].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]).map((it, i) => (
            <div key={i} className={`aip-issue ${SEVERITY[it.severity].cls}`}>
              <span className="aip-sev">{SEVERITY[it.severity].label}</span>
              <p>{it.message}</p>
              <p className="aip-sugg"><strong>Gợi ý:</strong> {it.suggestion}</p>
              <span className="aip-src">Mục liên quan: {it.field}</span>
            </div>
          ))}
        </div>
      )}

      {data && <button type="button" className="aip-refresh" onClick={refresh} disabled={loading}>Phân tích lại</button>}
      <p className="aip-disclaimer">{AI_DISCLAIMER}</p>
    </div>
  );
}
