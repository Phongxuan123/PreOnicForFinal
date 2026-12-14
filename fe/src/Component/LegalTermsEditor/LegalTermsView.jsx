import { GROUPS, getIn } from "./legalTerms.config";

const formatValue = (field, value) => {
  if (value === undefined || value === null || value === "") return "—";
  if (field.type === "number") return `${value}${field.suffix ? ` ${field.suffix}` : ""}`;
  if (field.type === "select") return field.options.find((o) => o.value === value)?.label || value;
  return String(value);
};

/**
 * Hiển thị điều khoản pháp lý ở chế độ chỉ đọc.
 * `only`: danh sách key nhóm cần hiện (mặc định hiện tất cả). Dùng chung cho trang hợp đồng và trang khiếu nại.
 */
export default function LegalTermsView({ terms, only, compact = false }) {
  if (!terms) return null;
  const groups = GROUPS.filter((g) => !only || only.includes(g.key));
  return (
    <div className={`ltv ${compact ? "compact" : ""}`}>
      {groups.map((g) => (
        <div key={g.key} className="ltv-group">
          <h6>{g.title}</h6>
          <dl>
            {g.fields.map((f) => {
              const v = getIn(terms, f.path);
              return (
                <div key={f.path} className="ltv-row">
                  <dt>{f.label.replace(/\s*\(mỗi dòng.*\)$/, "")}</dt>
                  <dd>
                    {f.type === "lines" ? (
                      (v || []).length ? <ul>{v.map((x, i) => <li key={i}>{x}</li>)}</ul> : "—"
                    ) : formatValue(f, v)}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      ))}
    </div>
  );
}
