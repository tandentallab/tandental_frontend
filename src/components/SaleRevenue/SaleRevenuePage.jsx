import { useEffect, useState } from "react";
import { api } from "../../config/api";

const endpoint = "/quan-ly-sale";
const dayInVietnam = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format();
const formatVnd = new Intl.NumberFormat("vi-VN");
const input = "rounded border border-gray-300 bg-white px-3 py-2";
const action = "rounded bg-sky-600 px-4 py-2 font-medium text-white disabled:opacity-50";
const labelFor = (clinic) => clinic.tenGiaoDich || clinic.hoVaTen || clinic._id;

function periodDates(kind) {
  const today = dayInVietnam();
  if (kind === "month") return { from: `${today.slice(0, 7)}-01`, through: today };
  const [year, month, day] = today.split("-").map(Number);
  const endMonth = day >= 25 ? month : month - 1;
  const date = (monthIndex, dayOfMonth) => new Date(Date.UTC(year, monthIndex, dayOfMonth)).toISOString().slice(0, 10);
  return { from: date(endMonth - 1, 25), through: date(endMonth, 24) };
}

function RevenueTable({ headers, rows }) {
  return (
    <div className="overflow-x-auto rounded border border-gray-200">
      <table className="w-full text-left">
        <thead className="bg-gray-100">
          <tr>{headers.map((header) => <th key={header} scope="col" className="px-3 py-2">{header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={headers.length} className="px-3 py-4 text-gray-600">Không có dữ liệu.</td></tr>}
          {rows.map(({ key, cells }) => (
            <tr key={key} className="border-t border-gray-100">
              {cells.map((cell, index) => <td key={index} className="px-3 py-2 align-top">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function SaleRevenuePage() {
  const [tab, setTab] = useState("assignment");
  const [clinics, setClinics] = useState([]);
  const [search, setSearch] = useState("");
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [selected, setSelected] = useState([]);
  const [crmCustomerCode, setCrmCustomerCode] = useState("");
  const [crmSaleId, setCrmSaleId] = useState("");
  const [effectiveOn, setEffectiveOn] = useState(dayInVietnam);
  const [dates, setDates] = useState(() => periodDates("commission"));
  const [report, setReport] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get(`${endpoint}/nha-khoa`, { signal: controller.signal })
      .then(({ data }) => setClinics(data))
      .catch(() => { if (!controller.signal.aborted) setError("Không tải được danh sách nha khoa."); });
    return () => controller.abort();
  }, []);

  const today = dayInVietnam();
  const currentSale = (clinic) => (clinic.saleAssignments || [])
    .filter(({ effectiveOn: date }) => date <= today)
    .sort((a, b) => b.effectiveOn.localeCompare(a.effectiveOn))[0]?.crmSaleId;
  const visible = clinics.filter((clinic) => {
    const term = search.trim().toLocaleLowerCase("vi");
    return (!unassignedOnly || !clinic.crmCustomerCode || !currentSale(clinic)) &&
      [labelFor(clinic), clinic.crmCustomerCode, clinic.maCrm, currentSale(clinic)]
        .some((value) => value?.toLocaleLowerCase("vi").includes(term));
  });
  const saleCodes = [...new Set(clinics.flatMap((clinic) => (clinic.saleAssignments || []).map((item) => item.crmSaleId)))].sort();

  const toggleClinic = (id) => {
    setCrmCustomerCode("");
    setSelected((prev) => prev.includes(id) ? prev.filter((key) => key !== id) : [...prev, id]);
  };

  const save = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    setSaving(true);
    try {
      await api.patch(`${endpoint}/phan-cong`, {
        rows: selected.map((clinicId) => ({
          clinicId,
          ...(selected.length === 1 && crmCustomerCode.trim() ? { crmCustomerCode: crmCustomerCode.trim() } : {}),
          ...(crmSaleId.trim() ? { crmSaleId: crmSaleId.trim(), effectiveOn } : {}),
        })),
      });
      setSelected([]);
      setCrmCustomerCode("");
      setReport(null);
      setMessage("Đã lưu phân công và mã CRM.");
      const { data } = await api.get(`${endpoint}/nha-khoa`);
      setClinics(data);
    } catch (err) {
      setError(err.response?.data?.message || "Không cập nhật được danh sách.");
    } finally {
      setSaving(false);
    }
  };

  const loadReport = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    setReport(null);
    try {
      const { data } = await api.get(`${endpoint}/doi-soat`, { params: dates });
      setReport(data);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được báo cáo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 p-4 text-sm text-slate-800">
      <h1 className="text-xl font-semibold">Quản lý Sale</h1>
      <div className="flex gap-2 border-b border-gray-200" aria-label="Quản lý Sale">
        {[["assignment", "Phân công khách hàng"], ["report", "Đối soát doanh thu"]].map(([key, title]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => { setTab(key); setError(""); setMessage(""); }}
            className={`px-3 py-2 font-medium ${tab === key ? "border-b-2 border-sky-600 text-sky-700" : ""}`}>{title}</button>
        ))}
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {message && <p role="status" className="text-green-700">{message}</p>}

      {tab === "assignment" ? (
        <section className="space-y-4 rounded-lg bg-white p-4">
          <div className="flex flex-wrap items-center gap-3">
            <input className={input} aria-label="Tìm nha khoa hoặc mã CRM" placeholder="Tìm nha khoa hoặc mã CRM" value={search} onChange={(event) => setSearch(event.target.value)} />
            <label><input type="checkbox" checked={unassignedOnly} onChange={(event) => setUnassignedOnly(event.target.checked)} /> Thiếu mã hoặc chưa phân Sale</label>
            <button type="button" className="text-sky-700" onClick={() => { setSelected(visible.slice(0, 200).map((clinic) => clinic._id)); setCrmCustomerCode(""); }}>
              Chọn kết quả tìm kiếm (tối đa 200)
            </button>
            <button type="button" className="text-sky-700" onClick={() => { setSelected([]); setCrmCustomerCode(""); }}>Bỏ chọn</button>
          </div>
          <form onSubmit={save} className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1">Mã Sale CRM
              <input className={input} list="crm-sales" value={crmSaleId} onChange={(event) => setCrmSaleId(event.target.value)} />
              <datalist id="crm-sales">{saleCodes.map((id) => <option key={id} value={id} />)}</datalist>
            </label>
            <label className="flex flex-col gap-1">Hiệu lực từ
              <input className={input} type="date" required={Boolean(crmSaleId.trim())} value={effectiveOn} onChange={(event) => setEffectiveOn(event.target.value)} />
            </label>
            {selected.length === 1 && (
              <label className="flex flex-col gap-1">Mã khách hàng CRM
                <input className={input} value={crmCustomerCode} onChange={(event) => setCrmCustomerCode(event.target.value)} />
              </label>
            )}
            <button className={action} disabled={saving || selected.length < 1 || selected.length > 200 || !(crmSaleId.trim() || (selected.length === 1 && crmCustomerCode.trim()))}>
              {saving ? "Đang lưu…" : `Lưu (${selected.length} nha khoa)`}
            </button>
          </form>
          <RevenueTable headers={["Chọn", "Nha khoa", "Mã khách CRM", "Sale hiện tại", "Lịch sử hiệu lực"]} rows={visible.map((clinic) => ({
            key: clinic._id,
            cells: [
              <input type="checkbox" aria-label={`Chọn ${labelFor(clinic)}`} checked={selected.includes(clinic._id)} onChange={() => toggleClinic(clinic._id)} />,
              labelFor(clinic), clinic.crmCustomerCode || "Chưa gán", currentSale(clinic) || "Chưa phân",
              clinic.saleAssignments?.length ? <details><summary>{clinic.saleAssignments.length} lần phân công</summary>
                {clinic.saleAssignments.map((item) => <div key={item._id || item.effectiveOn}>{item.effectiveOn} · {item.crmSaleId}</div>)}
              </details> : "—",
            ],
          }))} />
        </section>
      ) : (
        <section className="space-y-4 rounded-lg bg-white p-4">
          <form className="flex flex-wrap items-end gap-3" onSubmit={loadReport}>
            <button type="button" className={input} onClick={() => { setDates(periodDates("commission")); setReport(null); }}>Kỳ hoa hồng 25–24</button>
            <button type="button" className={input} onClick={() => { setDates(periodDates("month")); setReport(null); }}>Từ đầu tháng</button>
            {["from", "through"].map((key) => <label key={key} className="flex flex-col gap-1">{key === "from" ? "Từ ngày" : "Đến hết ngày"}
              <input className={input} type="date" required value={dates[key]} onChange={(event) => { setDates({ ...dates, [key]: event.target.value }); setReport(null); }} />
            </label>)}
            <button className={action} disabled={loading}>{loading ? "Đang tải…" : "Xem báo cáo"}</button>
          </form>
          <p className="text-gray-600">Phát sinh theo ngày xuất hóa đơn. Đã thanh toán theo ngày ghi nhận doanh thu của phiếu thu, hoặc ngày thu khi thiếu ngày ghi nhận.</p>
          {report && <>
            <p className="font-semibold">
              Tổng đội: {formatVnd.format(report.totals.incurredVnd)} ₫ phát sinh · {formatVnd.format(report.totals.paidVnd)} ₫ đã thanh toán
            </p>
            <p>Chưa phân Sale: {formatVnd.format(report.unassignedRevenueVnd)} ₫ phát sinh · {formatVnd.format(report.unassignedPaidVnd)} ₫ đã thanh toán</p>
            <h2 className="font-semibold">Theo Sale</h2>
            <RevenueTable headers={["Mã Sale CRM", "Phát sinh (VND)", "Đã thanh toán (VND)"]} rows={report.sales.map((row) => ({
              key: row.crmSaleId, cells: [row.crmSaleId, formatVnd.format(row.revenueVnd), formatVnd.format(row.paidVnd)],
            }))} />
            <h2 className="font-semibold">Theo khách hàng</h2>
            <RevenueTable headers={["Nha khoa", "Mã khách CRM", "Phát sinh (VND)", "Đã thanh toán (VND)", "Phân bổ theo Sale"]} rows={report.customers.map((row) => ({
              key: row.clinicId || "unknown", cells: [row.name, row.crmCustomerCode || "—", formatVnd.format(row.incurredVnd), formatVnd.format(row.paidVnd),
                row.bySale.map((item) => <div key={item.crmSaleId || "unassigned"}>{item.crmSaleId || "Chưa phân"} · {formatVnd.format(item.incurredVnd)} / {formatVnd.format(item.paidVnd)}</div>)],
            }))} />
            <h2 className="font-semibold">Giao dịch cần đối soát</h2>
            <RevenueTable headers={["Ngày", "Chứng từ", "Số tiền (VND)", "Vấn đề", "Nha khoa"]} rows={report.issues.map((item, index) => ({
              key: index, cells: [item.date, `${item.kind === "invoice" ? "Hóa đơn" : "Phiếu thu"} ${item.number || ""}`, formatVnd.format(item.amount), item.reason,
                clinics.some((clinic) => clinic._id === item.clinicId) ? (
                  <button type="button" className="text-sky-700 underline" onClick={() => {
                    setTab("assignment"); setSelected([item.clinicId]); setSearch(""); setUnassignedOnly(false);
                    setCrmCustomerCode(""); setEffectiveOn(item.date);
                  }}>Mở phân công</button>
                ) : "Kiểm tra chứng từ gốc"],
            }))} />
          </>}
        </section>
      )}
    </div>
  );
}
