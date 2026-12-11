import { useRef, useEffect, useState } from "react";
import RefreshIcon from "@mui/icons-material/Refresh";
import AddIcon from "@mui/icons-material/Add";
import DownloadIcon from "@mui/icons-material/Download";
import LocalPrintshopIcon from "@mui/icons-material/LocalPrintshop";
import SearchIcon from "@mui/icons-material/Search";
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import { MONTH_OPTIONS } from "./constants";

import InventoryFilterModal from "../InventoryFilterModal";

const PRINT_OPTIONS = [
    { key: "phieuNhap", label: "Phiếu nhập" },
    { key: "phieuXuat", label: "Phiếu xuất" },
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

// Ô search chung — debounce, tìm đồng thời số phiếu / nhà cung cấp / bộ phận / nhân viên
function GlobalSearchInput({ value, onChange, delay = 400 }) {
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
                placeholder="Nhập Số/NCC/Vật liệu/Bộ phận/Nhân viên"
                className="h-10 w-[334px] pl-8 pr-3 text-base bg-white shadow rounded-full outline-none hover:border-gray-400 focus:border-sky-400 transition"
            />
        </div>
    );
}

export default function FilterToolbar({
    // filter state
    selectedMonth, setSelectedMonth,
    selectedNCC, setSelectedNCC,
    selectedBoPhan, setSelectedBoPhan,
    selectedNhanVien, setSelectedNhanVien,
    selectedTimKiem, setSelectedTimKiem,
    selectedTrangThai, onToggleTrangThai,
    nccOptions,
    boPhanList,
    nhanVienList,
    onClearFilter,
    // toolbar actions
    isLoading,
    onRefresh,
    onExport,
    isExporting,
    onOpenNhapModal,
    onOpenXuatModal,
    addMenuOpen,
    setAddMenuOpen,
    // print
    printSelection,
    onTogglePrintSelection,
    onPrintConfirm,
}) {
    const addMenuRef = useRef(null);
    const [filterModalOpen, setFilterModalOpen] = useState(false);

    // Tự tính isFiltered từ chính các giá trị filter thật — không phụ thuộc prop từ component cha
    const isFiltered = Boolean(
        selectedMonth ||
        selectedNCC ||
        selectedBoPhan ||
        selectedNhanVien ||
        (selectedTrangThai && selectedTrangThai.length > 0)
    );

    useEffect(() => {
        function handleClickOutside(e) {
            if (addMenuRef.current && !addMenuRef.current.contains(e.target)) {
                setAddMenuOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [setAddMenuOpen]);

    return (
        <div className="mb-3 flex flex-wrap justify-end gap-3 md:flex-nowrap md:gap-0 md:justify-between md:items-center">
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
                {/* Search chung — số phiếu / NCC / bộ phận / nhân viên */}
                <GlobalSearchInput value={selectedTimKiem} onChange={setSelectedTimKiem} />
            </div>

            <div className="flex items-center gap-2">
                {/* Add button với dropdown */}
                <div ref={addMenuRef} className="relative">
                    <button
                        title="Tạo phiếu nhập/xuất"
                        onClick={() => setAddMenuOpen((o) => !o)}
                        className="text-white rounded-full h-10 w-10 flex items-center justify-center bg-sky-500 shadow hover:bg-sky-600 transition"
                    >
                        <AddIcon sx={{ fontSize: 20 }} />
                    </button>
                    {addMenuOpen && (
                        <div className="absolute right-0 mt-1 w-44 bg-white border border-gray-200 rounded shadow-lg z-50">
                            <button
                                onClick={() => { onOpenNhapModal(); setAddMenuOpen(false); }}
                                className="w-full text-left px-4 py-2.5 text-base text-slate-700 hover:bg-sky-50 hover:text-sky-700 transition"
                            >
                                Phiếu nhập kho
                            </button>
                            <button
                                onClick={() => { onOpenXuatModal(); setAddMenuOpen(false); }}
                                className="w-full text-left px-4 py-2.5 text-base text-slate-700 hover:bg-green-50 hover:text-green-700 transition"
                            >
                                Phiếu xuất kho
                            </button>
                        </div>
                    )}
                </div>

                {/* Print button với dropdown chọn nội dung */}
                <PrintMenu
                    printSelection={printSelection}
                    onTogglePrintSelection={onTogglePrintSelection}
                    onPrintConfirm={onPrintConfirm}
                />

                <button
                    title="Xuất Excel"
                    onClick={onExport}
                    disabled={isExporting || isLoading}
                    className="text-white rounded-full h-10 w-10 flex items-center justify-center bg-sky-500 shadow hover:bg-sky-600 transition disabled:opacity-50"
                >
                    <div>
                        <DownloadIcon sx={{ fontSize: 20 }} />
                    </div>
                </button>

                <button
                    title="Tải lại"
                    onClick={() => {
                        onClearFilter();
                        onRefresh();
                    }}
                    disabled={isLoading}
                    className="text-white rounded-full h-10 w-10 flex items-center justify-center bg-sky-500 shadow hover:bg-sky-600 transition disabled:opacity-50"
                >
                    <div className={isLoading ? "animate-spin" : ""}>
                        <RefreshIcon sx={{ fontSize: 20 }} />
                    </div>
                </button>
            </div>
        </div>
    );
}
