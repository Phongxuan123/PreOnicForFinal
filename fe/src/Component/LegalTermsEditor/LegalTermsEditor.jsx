import { useEffect, useState } from "react";
import aiService from "../../services/ai.service";
import { useToast } from "../../contexts/ToastContext";
import {
  AI_DISCLAIMER, GROUPS, TEMPLATES, countChanges, getIn, isSame, setIn,
} from "./legalTerms.config";
import "./LegalTermsEditor.css";

// Ô nhập danh sách: mỗi dòng một mục. Giữ text thô cục bộ để gõ xuống dòng không bị nuốt.
function LinesField({ value, onChange, changed, label }) {
  const [raw, setRaw] = useState((value || []).join("\n"));
  useEffect(() => {
    const parsed = raw.split("\n").map((s) => s.trim()).filter(Boolean);
    if (!isSame(parsed, value || [])) setRaw((value || []).join("\n"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(value)]);
  return (
    <textarea
      aria-label={label}
      className={changed ? "lt-changed" : ""}
      rows={Math.min(6, Math.max(3, (value || []).length + 1))}
      value={raw}
      onChange={(e) => {
        setRaw(e.target.value);
        onChange(e.target.value.split("\n").map((s) => s.trim()).filter(Boolean));
      }}
    />
  );
}

/**
 * Khu vực "Điều khoản pháp lý" trong luồng tạo hợp đồng.
 * value = { template, terms, suggestion, rationale, source }
 *  - terms: bản người dùng chốt (sửa tay được)
 *  - suggestion: bản AI đề xuất kèm chữ ký server (gửi lại khi tạo hợp đồng để truy vết)
 */
export default function LegalTermsEditor({ context, value, onChange }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { template, terms, suggestion, rationale, source, warning } = value;
  const suggested = suggestion?.suggestedTerms;
  const changes = countChanges(terms, suggested);
  const ready = context.productName && context.quantity > 0 && context.pricePerUnit > 0;

  const requestSuggestion = async () => {
    if (terms && changes > 0 && !window.confirm("Các chỗ bạn đã sửa sẽ bị thay bằng đề xuất mới. Tiếp tục?")) return;
    setLoading(true);
    setError("");
    try {
      const res = await aiService.suggestTerms({ ...context, template });
      const d = res.data;
      onChange({
        ...value,
        terms: d.legalTerms,
        suggestion: d.suggestion,
        rationale: d.rationale,
        source: d.source,
        warning: d.warning,
      });
      if (d.clamped?.length) toast.info("Một số mức phạt đã được giới hạn về mức tối đa cho phép.");
    } catch (err) {
      setError(err?.message || "Không lấy được đề xuất. Bạn có thể thử lại.");
    } finally {
      setLoading(false);
    }
  };

  const setField = (field, v) => onChange({ ...value, terms: setIn(terms, field.path, v) });

  const renderField = (f) => {
    const cur = getIn(terms, f.path);
    const changed = suggested && !isSame(cur, getIn(suggested, f.path));
    const cls = changed ? "lt-changed" : "";
    let control;
    if (f.type === "number") {
      control = (
        <div className="lt-input-suffix">
          <input
            type="number" inputMode="decimal" min="0" max={f.max} step="any"
            className={cls} value={cur ?? ""}
            onChange={(e) => {
              let n = e.target.value === "" ? 0 : Number(e.target.value);
              if (f.max !== undefined) n = Math.min(n, f.max);
              setField(f, Math.max(0, n));
            }}
          />
          <span>{f.suffix}</span>
        </div>
      );
    } else if (f.type === "select") {
      control = (
        <select className={cls} value={cur ?? ""} onChange={(e) => setField(f, e.target.value)}>
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    } else if (f.type === "lines") {
      control = <LinesField value={cur} label={f.label} changed={changed} onChange={(arr) => setField(f, arr)} />;
    } else {
      control = <textarea rows={2} className={cls} value={cur ?? ""} onChange={(e) => setField(f, e.target.value)} />;
    }
    return (
      <div key={f.path} className={`cf-field lt-field ${f.full ? "full" : ""}`}>
        <label>
          {f.label}
          {changed && <em className="lt-badge">đã sửa</em>}
        </label>
        {control}
        {f.hint && <small className="lt-hint">{f.hint}</small>}
      </div>
    );
  };

  return (
    <div className="lt-wrap">
      <div className="lt-head">
        <h4>Điều khoản pháp lý</h4>
        <p>Quy định rõ khi giao trễ, thiếu hàng, sai chất lượng hoặc một bên rút lui. Bạn có thể bỏ qua nếu không cần.</p>
      </div>

      <div className="lt-templates" role="radiogroup" aria-label="Mẫu điều khoản">
        {TEMPLATES.map((t) => (
          <button
            key={t.key} type="button" role="radio" aria-checked={template === t.key}
            className={`lt-template ${template === t.key ? "active" : ""}`}
            onClick={() => onChange({ ...value, template: t.key })}
          >
            <strong>{t.label}</strong>
            <span>{t.hint}</span>
          </button>
        ))}
      </div>

      <div className="lt-actions">
        <button type="button" className="cf-btn primary" onClick={requestSuggestion} disabled={loading || !ready}>
          {loading ? "AI đang soạn..." : terms ? "Đề xuất lại" : "AI đề xuất điều khoản"}
        </button>
        {terms && (
          <button type="button" className="cf-btn outline" onClick={() => onChange({ ...value, terms: null, suggestion: null, rationale: null })}>
            Bỏ điều khoản
          </button>
        )}
        {!ready && <small className="lt-hint">Nhập tên sản phẩm, số lượng và đơn giá ở trên để AI đề xuất.</small>}
      </div>

      {error && (
        <div className="lt-alert error" role="alert">
          {error} <button type="button" className="lt-link" onClick={requestSuggestion}>Thử lại</button>
        </div>
      )}
      {warning && <div className="lt-alert warn">{warning}</div>}

      {terms && (
        <>
          <div className="lt-disclaimer">{AI_DISCLAIMER}</div>
          {suggested && <div className="lt-meta">{source === "ai" ? "Do AI đề xuất" : "Điều khoản mẫu mặc định"} · {changes > 0 ? `bạn đã sửa ${changes} mục` : "chưa sửa mục nào"}</div>}
          {GROUPS.map((g) => (
            <fieldset key={g.key} className="lt-group">
              <legend>{g.title}</legend>
              {rationale?.[g.key] && <p className="lt-why"><strong>Vì sao AI đề xuất như vậy: </strong>{rationale[g.key]}</p>}
              <div className="cf-row lt-row">{g.fields.map(renderField)}</div>
            </fieldset>
          ))}
        </>
      )}
    </div>
  );
}
