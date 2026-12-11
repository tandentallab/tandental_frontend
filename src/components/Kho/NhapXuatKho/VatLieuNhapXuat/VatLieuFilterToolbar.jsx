import { useRef, useEffect, useState } from "react";
import SearchIcon from "@mui/icons-material/Search";
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import LocalPrintshopIcon from "@mui/icons-material/LocalPrintshop";
import { MONTH_OPTIONS } from "./constants";

import InventoryFilterModal from "../InventoryFilterModal";

const PRINT_OPTIONS = [
    { key: "vatLieuNhap", label: "Vật liệu nhập" },
    { key: "vatLieuXuat", label: "Vật liệu xuất" },
];

function PrintMenu({ printSelection, onTogglePrintSelection, onPrintConfirm }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        function handleClickOutside(e) {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const hasSelection = Object.values(printSelection).some(Boolean);

    return (
        <div ref={ref} className="relative">
            <button
                title="In danh sách"
                onClick={() => setOpen((o) => !o)}
                className="text-white rounded-full h-10 w-10 flex items-center justify-center bg-sky-500 shadow hover:bg-sky-600 transition"
            >
                <LocalPrintshopIcon sx={{ fontSize: 20 }} />
            </button>

            {open && (
                <div className="absolute right-0 mt-1 w-52 bg-white border border-gray-200 rounded shadow-lg z-50 p-2">
                    <p className="text-base text-gray-400 px-2 pb-1">Chọn nội dung in</p>
                    {PRINT_OPTIONS.map((opt) => (
                        <label
                            key={opt.key}
                            className="flex items-center gap-2 px-2 py-1.5 text-base text-slate-700 rounded hover:bg-gray-50 cursor-pointer"
                        >
                            <input
                                type="checkbox"
                                checked={printSelection[opt.key]}
                                onChange={() => onTogglePrintSelection(opt.key)}
                                className="w-3.5 h-3.5 accent-sky-500"
                            />
                            {opt.label}
                        </label>
                    ))}
                    <div className="border-t border-gray-100 mt-1 pt-2 px-2 pb-1">
                        <button
                            onClick={() => {
                                onPrintConfirm();
                                setOpen(false);
                            }}
                            disabled={!hasSelection}
                            className="w-full text-base bg-sky-500 text-white rounded py-1.5 hover:bg-sky-600 disabled:opacity-40 disabled:cursor-not-allowed transition"
                        >
                            In
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

// Ô search tên vật liệu — debounce, nằm ngoài modal, cạnh icon Lọc
function VatLieuSearchInput({ value, onChange, delay = 400 }) {
    const [localValue, setLocalValue] = useState(value || "");

    useEffect(() => {
        setLocalValue(value || "");
    }, [value]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (localValue !== (value || "")) onChange(localValue);
        }, delay);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [localValue]);

    return (
        <div className="relative">
            <SearchIcon
                sx={{ fontSize: 18 }}
                className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
            <input
                type="text"
                value={localValue}
                onChange={(e) => setLocalValue(e.target.value)}
                placeholder="Nhập tên vật liệu"
                className="h-10 w-[280px] pl-8 pr-3 text-base bg-white shadow rounded-full outline-none hover:border-gray-400 focus:border-sky-400 transition"
            />
        </div>
    );
}

export default function VatLieuFilterToolbar({
    selectedMonth, setSelectedMonth,
    selectedNCC, setSelectedNCC,
    selectedBoPhan, setSelectedBoPhan,
    selectedNhanVien, setSelectedNhanVien,
    selectedTenVatLieu, setSelectedTenVatLieu,
    selectedTrangThai, onToggleTrangThai,
    nccOptions,
    boPhanList,
    nhanVienList,
    onClearFilter,
    // print
    printSelection,
    onTogglePrintSelection,
    onPrintConfirm,
}) {
    const [filterModalOpen, setFilterModalOpen] = useState(false);

    // Tự tính isFiltered từ chính các giá trị filter thật
    const isFiltered = Boolean(
        selectedMonth ||
        selectedNCC ||
        selectedBoPhan ||
        selectedNhanVien ||
        selectedTenVatLieu ||
        (selectedTrangThai && selectedTrangThai.length > 0)
    );

    return (
        <div className="flex justify-between items-center">
            <div className="flex gap-2">
                <div className="relative">
                    <button
                        title="Lọc"
                        onClick={() => setFilterModalOpen((o) => !o)}
                        className="text-white rounded-full h-10 w-10 flex items-center justify-center bg-sky-500 shadow hover:bg-sky-600 transition"
                    >
                        <FilterAltIcon sx={{ fontSize: 20 }} />
                    </button>
                    {isFiltered && (
                        <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-blue-500 rounded-full" />
                    )}

                    <InventoryFilterModal
                        monthOptions={MONTH_OPTIONS}
                        open={filterModalOpen}
                        onClose={() => setFilterModalOpen(false)}
                        selectedMonth={selectedMonth} setSelectedMonth={setSelectedMonth}
                        selectedNCC={selectedNCC} setSelectedNCC={setSelectedNCC}
                        selectedBoPhan={selectedBoPhan} setSelectedBoPhan={setSelectedBoPhan}
                        selectedNhanVien={selectedNhanVien} setSelectedNhanVien={setSelectedNhanVien}
                        selectedTrangThai={selectedTrangThai} onToggleTrangThai={onToggleTrangThai}
                        nccOptions={nccOptions}
                        boPhanList={boPhanList}
                        nhanVienList={nhanVienList}
                        isFiltered={isFiltered}
                        onClearFilter={onClearFilter}
                    />
                </div>

                {/* Search tên vật liệu — ngoài modal, áp dụng ngay khi gõ (debounce) */}
                <VatLieuSearchInput
                    value={selectedTenVatLieu}
                    onChange={setSelectedTenVatLieu}
                />
            </div>

            {/* In vật liệu nhập/xuất — theo bộ lọc hiện tại */}
            <PrintMenu
                printSelection={printSelection}
                onTogglePrintSelection={onTogglePrintSelection}
                onPrintConfirm={onPrintConfirm}
            />
        </div>
    );
}
