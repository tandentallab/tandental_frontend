import { useEffect, useRef, useState } from "react";
import CloseIcon from "@mui/icons-material/Close";

const NHAP_STATUSES = ["Chưa nhận", "Đã nhận"];
const NHAP_THANHTOAN_STATUSES = ["Chưa thanh toán", "Đã thanh toán"];
const XUAT_STATUSES = ["Chưa xuất", "Đã xuất"];
const VAT_STATUSES = ["Có VAT", "Không VAT"];

function StatusCheckboxGroup({ selectedTrangThai, onToggle }) {
    return (
        <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
            <div>
                <div className="text-base font-semibold text-sky-600 uppercase tracking-wide">Nhập kho</div>
                <div className="grid grid-cols-2 gap-1">
                    {NHAP_STATUSES.map((s) => (
                        <label key={s} className="flex items-center gap-2 px-1 py-1.5 text-base text-slate-700 hover:bg-gray-50 rounded cursor-pointer">
                            <input
                                type="checkbox"
                                checked={selectedTrangThai.includes(s)}
                                onChange={() => onToggle(s)}
                                className="w-3.5 h-3.5 accent-sky-500"
                            />
                            {s}
                        </label>
                    ))}
                </div>
            </div>
            <div>
                <div className="text-base font-semibold text-blue-600 uppercase tracking-wide">Thanh toán</div>
                <div className="grid grid-cols-2 gap-1">
                    {NHAP_THANHTOAN_STATUSES.map((s) => (
                        <label key={s} className="flex items-center gap-2 px-1 py-1.5 text-base text-slate-700 hover:bg-gray-50 rounded cursor-pointer">
                            <input
                                type="checkbox"
                                checked={selectedTrangThai.includes(s)}
                                onChange={() => onToggle(s)}
                                className="w-3.5 h-3.5 accent-blue-500"
                            />
                            {s}
                        </label>
                    ))}
                </div>
            </div>
            <div>
                <div className="text-base font-semibold text-green-600 uppercase tracking-wide">Xuất kho</div>
                <div className="grid grid-cols-2 gap-1">
                    {XUAT_STATUSES.map((s) => (
                        <label key={s} className="flex items-center gap-2 px-1 py-1.5 text-base text-slate-700 hover:bg-gray-50 rounded cursor-pointer">
                            <input
                                type="checkbox"
                                checked={selectedTrangThai.includes(s)}
                                onChange={() => onToggle(s)}
                                className="w-3.5 h-3.5 accent-green-500"
                            />
                            {s}
                        </label>
                    ))}
                </div>
            </div>
            <div>
                <div className="text-base font-semibold text-purple-600 uppercase tracking-wide">VAT</div>
                <div className="grid grid-cols-2 gap-1">
                    {VAT_STATUSES.map((s) => (
                        <label key={s} className="flex items-center gap-2 px-1 py-1.5 text-base text-slate-700 hover:bg-gray-50 rounded cursor-pointer">
                            <input
                                type="checkbox"
                                checked={selectedTrangThai.includes(s)}
                                onChange={() => onToggle(s)}
                                className="w-3.5 h-3.5 accent-purple-500"
                            />
                            {s}
                        </label>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default function InventoryFilterModal({
    monthOptions,
    open,
    onClose,
    // filter thật (đã áp dụng)
    selectedMonth, setSelectedMonth,
    selectedNCC, setSelectedNCC,
    selectedBoPhan, setSelectedBoPhan,
    selectedNhanVien, setSelectedNhanVien,
    selectedTrangThai, onToggleTrangThai,
    nccOptions,
    boPhanList,
    nhanVienList,
    isFiltered,
    onClearFilter,
}) {
    const modalRef = useRef(null);

    // State nháp — chỉ đẩy xuống filter thật khi bấm "Áp dụng"
    const [draftMonth, setDraftMonth] = useState(selectedMonth);
    const [draftNCC, setDraftNCC] = useState(selectedNCC);
    const [draftBoPhan, setDraftBoPhan] = useState(selectedBoPhan);
    const [draftNhanVien, setDraftNhanVien] = useState(selectedNhanVien);
    const [draftTrangThai, setDraftTrangThai] = useState(selectedTrangThai);

    // Mỗi khi mở modal, đồng bộ lại state nháp theo filter thật hiện tại
    useEffect(() => {
        if (open) {
            setDraftMonth(selectedMonth);
            setDraftNCC(selectedNCC);
            setDraftBoPhan(selectedBoPhan);
            setDraftNhanVien(selectedNhanVien);
            setDraftTrangThai(selectedTrangThai);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    useEffect(() => {
        function handleClickOutside(e) {
            if (modalRef.current && !modalRef.current.contains(e.target)) onClose();
        }
        if (open) document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [open, onClose]);

    if (!open) return null;

    const toggleDraftTrangThai = (s) => {
        setDraftTrangThai((prev) =>
            prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
        );
    };

    const handleApply = () => {
        setSelectedMonth(draftMonth);
        setSelectedNCC(draftNCC);
        setSelectedBoPhan(draftBoPhan);
        setSelectedNhanVien(draftNhanVien);

        // Đồng bộ trạng thái đã chọn xuống filter thật bằng cách toggle
        // đúng những mục khác nhau giữa draft và filter thật hiện tại
        const toToggle = [
            ...draftTrangThai.filter((s) => !selectedTrangThai.includes(s)),
            ...selectedTrangThai.filter((s) => !draftTrangThai.includes(s)),
        ];
        toToggle.forEach((s) => onToggleTrangThai(s));

        onClose();
    };

    const handleClearAll = () => {
        onClearFilter();
        setDraftMonth("");
        setDraftNCC("");
        setDraftBoPhan("");
        setDraftNhanVien("");
        setDraftTrangThai([]);
        onClose();
    };

    const selectClass =
        "h-8 w-full text-base bg-white border border-gray-300 rounded outline-none hover:border-gray-400 focus:border-sky-400 transition text-slate-700";

    return (
        <div className="fixed inset-x-4 top-1/2 z-50 -translate-y-1/2 sm:absolute sm:left-12 sm:right-auto sm:top-2 sm:translate-y-0">
            <div ref={modalRef} className="flex max-h-[70dvh] w-full flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-xl sm:w-[min(600px,calc(100vw-8rem))]">

                <div className="flex items-center justify-between px-3 py-1 shrink-0 border-b border-gray-100">
                    <h3 className="text-base font-semibold text-slate-800">Bộ lọc</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <CloseIcon sx={{ fontSize: 20 }} />
                    </button>
                </div>

                <div className="grid min-h-0 grid-cols-1 gap-x-4 gap-y-2 overflow-y-auto p-3 sm:grid-cols-2">
                    <div>
                        <label className="block text-base font-medium text-gray-500 mb-1">Tháng</label>
                        <select
                            value={draftMonth}
                            onChange={(e) => setDraftMonth(e.target.value)}
                            className={selectClass}
                        >
                            <option value="">Tất cả</option>
                            {monthOptions.map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-base font-medium text-gray-500 mb-1">Nhà cung cấp</label>
                        <select
                            value={draftNCC}
                            onChange={(e) => setDraftNCC(e.target.value)}
                            className={selectClass}
                        >
                            <option value="">Tất cả</option>
                            {nccOptions.map((ten) => (
                                <option key={ten} value={ten}>{ten}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-base font-medium text-gray-500 mb-1">Bộ phận</label>
                        <select
                            value={draftBoPhan}
                            onChange={(e) => setDraftBoPhan(e.target.value)}
                            className={selectClass}
                        >
                            <option value="">Tất cả</option>
                            {(boPhanList || []).map((bp) => (
                                <option key={bp} value={bp}>{bp}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-base font-medium text-gray-500 mb-1">Nhân viên</label>
                        <select
                            value={draftNhanVien}
                            onChange={(e) => setDraftNhanVien(e.target.value)}
                            className={selectClass}
                        >
                            <option value="">Tất cả</option>
                            {(nhanVienList || []).map((nv) => (
                                <option key={nv} value={nv}>{nv}</option>
                            ))}
                        </select>
                    </div>

                    <div className="sm:col-span-2">
                        <label className="block text-base font-medium text-gray-500 mb-2">Trạng thái</label>
                        <StatusCheckboxGroup
                            selectedTrangThai={draftTrangThai}
                            onToggle={toggleDraftTrangThai}
                        />
                    </div>
                </div>

                <div className="flex items-center justify-between px-3 py-1 shrink-0 border-t border-gray-100">
                    <button
                        onClick={handleClearAll}
                        disabled={!isFiltered}
                        className="text-base text-gray-500 hover:text-red-500 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                        Xóa bộ lọc
                    </button>
                    <button
                        onClick={handleApply}
                        className="text-base bg-sky-500 text-white rounded px-4 py-1.5 hover:bg-sky-600 transition"
                    >
                        Áp dụng
                    </button>
                </div>
            </div>
        </div>
    );
}
