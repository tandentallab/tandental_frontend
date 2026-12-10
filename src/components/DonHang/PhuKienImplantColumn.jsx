import { useEffect, useState } from "react";
import { api } from "../../config/api";

export default function PhuKienImplantColumn({ enabled, selected, reserved, onSelect }) {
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
    const filteredCatalog = catalog?.filter(({ _id, tenVatLieu, maVatLieu }) =>
        !selected.some((item) => item.vatLieu === _id) &&
        `${tenVatLieu} ${maVatLieu || ""}`.toLocaleLowerCase("vi").includes(searchTerm)
    );

    return (
        <section className="flex min-h-0 flex-col border-t bg-gray-50 p-3 lg:border-l lg:border-t-0"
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
                        const stock = available(vatLieu);
                        return (
                            <button key={vatLieu._id} type="button" disabled={stock < 1}
                                aria-label={`Chọn phụ kiện implant ${vatLieu.tenVatLieu}`}
                                onClick={() => onSelect(vatLieu)}
                                className="flex w-full items-center gap-2 border-b py-2 text-left text-sm hover:bg-gray-100 disabled:opacity-60">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-200 text-gray-600">
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2}
                                        stroke="currentColor" className="h-4 w-4 rotate-180" aria-hidden="true">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                                    </svg>
                                </span>
                                <span className="min-w-0 flex-1 break-words">{vatLieu.tenVatLieu}</span>
                                <span className="shrink-0 text-xs text-gray-500">Có thể dùng {stock}</span>
                            </button>
                        );
                    })}
                    {filteredCatalog?.length === 0 && <p className="text-sm text-gray-500">Không có phụ kiện phù hợp.</p>}
                </>
            )}
            {!enabled && <p className="text-sm text-gray-500">Các phụ kiện đang cho mượn được hiển thị ở cột giữa.</p>}
        </section>
    );
}
