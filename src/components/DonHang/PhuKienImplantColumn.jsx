import { useEffect, useState } from "react";
import { api } from "../../config/api";

export default function PhuKienImplantColumn({ enabled, selected, reserved, onChange }) {
    const [catalog, setCatalog] = useState(null);
    const [search, setSearch] = useState("");
    const [error, setError] = useState(false);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        if (!enabled) return;
        const controller = new AbortController();
        api.get("/donhang/phu-kien-implant", { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setCatalog(data.data);
            })
            .catch(() => {
                if (!controller.signal.aborted) setError(true);
            });
        return () => controller.abort();
    }, [enabled, retry]);

    const available = (vatLieu) => vatLieu.soLuong + (reserved.find((item) => item.vatLieu === vatLieu._id)?.soLuong || 0);
    const searchTerm = search.trim().toLocaleLowerCase("vi");
    const filteredCatalog = catalog?.filter(({ tenVatLieu, maVatLieu }) =>
        `${tenVatLieu} ${maVatLieu || ""}`.toLocaleLowerCase("vi").includes(searchTerm)
    );
    const update = (id, soLuong) => onChange(selected.map((item) => item.vatLieu === id ? { ...item, soLuong } : item));

    return (
        <section className="flex min-h-0 flex-col border-t bg-gray-50 p-3 lg:w-72 lg:shrink-0 lg:border-l lg:border-t-0"
            aria-label="Phụ kiện implant">
            <h4 className="mb-2 font-semibold text-gray-700">Phụ kiện implant</h4>
            {enabled && (
                <>
                    <input value={search} onChange={(event) => setSearch(event.target.value)}
                        className="mb-2 rounded border px-2 py-1.5 text-sm"
                        aria-label="Tìm phụ kiện implant" placeholder="Tìm phụ kiện implant" />
                    {error && (
                        <p role="alert" className="mb-2 text-sm text-red-700">
                            Không tải được vật liệu.{" "}
                            <button type="button" className="underline" onClick={() => { setError(false); setRetry(retry + 1); }}>Thử lại</button>
                        </p>
                    )}
                    {catalog === null && !error && <p role="status" className="text-sm">Đang tải vật liệu…</p>}
                    {filteredCatalog?.map((vatLieu) => {
                        const isSelected = selected.some((item) => item.vatLieu === vatLieu._id);
                        const canSelect = available(vatLieu) >= 1;
                        return (
                            <label key={vatLieu._id} className="flex items-center gap-2 border-b py-2 text-sm">
                                <input type="checkbox" checked={isSelected} disabled={!isSelected && !canSelect}
                                    onChange={(event) => onChange(event.target.checked
                                        ? [...selected, { vatLieu: vatLieu._id, tenVatLieu: vatLieu.tenVatLieu, donViTinh: vatLieu.donViTinh, soLuong: 1 }]
                                        : selected.filter((item) => item.vatLieu !== vatLieu._id))} />
                                <span className="min-w-0 flex-1 break-words">{vatLieu.tenVatLieu}</span>
                                <span className="shrink-0 text-xs text-gray-500">Có thể dùng {available(vatLieu)}</span>
                            </label>
                        );
                    })}
                    {filteredCatalog?.length === 0 && <p className="text-sm text-gray-500">Không có phụ kiện phù hợp.</p>}
                </>
            )}
            {selected.length > 0 && (
                <div className="mt-3 border-t pt-2">
                    <h5 className="text-sm font-medium text-gray-600">{enabled ? "Đã chọn" : "Đang cho mượn"}</h5>
                    {selected.map((item) => (
                        <div key={item.vatLieu} className="flex items-center gap-2 py-1 text-sm">
                            <span className="min-w-0 flex-1 break-words">{item.tenVatLieu}</span>
                            {enabled ? <>
                                <input type="number" min={1} step={1} value={item.soLuong}
                                    aria-label={`Số lượng implant ${item.tenVatLieu}`}
                                    onChange={(event) => update(item.vatLieu, event.target.value)}
                                    className="w-14 rounded border px-1 text-center" />
                                <button type="button" className="text-red-600 hover:underline"
                                    aria-label={`Bỏ phụ kiện implant ${item.tenVatLieu}`}
                                    onClick={() => onChange(selected.filter((other) => other.vatLieu !== item.vatLieu))}>Bỏ</button>
                            </> : <span>{item.soLuong}</span>}
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}
