import React, {
  useEffect,
  useMemo,
  useState,
  useRef,
  useCallback,
} from "react";
import { useSelector, useDispatch } from "react-redux";
import { api } from "../../config/api";
import {
  fetchDonHang,
  fetchMoreDonHang,
  fetchThongKe,
  setKeHoachGiaoHangPageFilter,
  resetKeHoachGiaoHangPageFilter,
} from "../../redux/slices/donHangSlice";
import { format, isToday, isBefore, startOfDay, parseISO } from "date-fns";
import { useNavigate } from "react-router-dom";
import { exportKeHoachGiaoHangToExcel } from "../../utils/exportToExcel";
import { calcPrintColWidths, fmtPrintDT, printMaDon, printTableCss } from "../../utils/printTable";
import { FiSearch, FiRefreshCw, FiDownload, FiPrinter } from "react-icons/fi";
import { toast } from "sonner";
import FilterAltIcon from "@mui/icons-material/FilterAlt";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import StoreIcon from "@mui/icons-material/Store";
import CloseIcon from "@mui/icons-material/Close";
import RefreshIcon from "@mui/icons-material/Refresh";
import DonHangDetailPanel from "../DonHang/DonHangDetailPanel";
import { fetchNhaKhoa } from "../../redux/slices/nhaKhoaSlice";
import { CircularProgress } from "@mui/material"; // 🔥 Import loading spinner

// 🔥 Import Lịch xịn và dayjs
import CustomDateRangePicker from "../common/CustomDateRangePicker";
import dayjs from "dayjs";

const ROWS_PER_PAGE = 20;
const TRANG_THAI_OPTIONS = [
  "Chờ xử lý",
  "Đang sản xuất",
  "Đang thử",
  "Hoàn thành",
];

// 🔥 Đã giữ lại Tuần trước và Tháng trước
const DATE_PRESETS = [
  { key: "custom", label: "Chọn trên Lịch", isCalendar: true },
  { key: "today", label: "Hôm nay" },
  { key: "yesterday", label: "Hôm qua" },
  { key: "this_week", label: "Tuần này" },
  { key: "this_month", label: "Tháng này" },
  { key: "this_year", label: "Năm nay" },
  { key: "last_week", label: "Tuần trước" },
  { key: "last_month", label: "Tháng trước" },
  { key: "last_7", label: "Trong vòng 7 ngày" },
  { key: "last_10", label: "Trong vòng 10 ngày" },
  { key: "last_30", label: "Trong vòng 30 ngày" },
];

const EMPTY_DATE = { preset: null, customFrom: "", customTo: "" };

const getDateRange = (preset) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + 1
  );
  switch (preset) {
    case "today":
      return { from: today, to: tomorrow };
    case "yesterday": {
      const f = new Date(today);
      f.setDate(f.getDate() - 1);
      return { from: f, to: today };
    }
    case "this_week": {
      const d = today.getDay();
      const f = new Date(today);
      f.setDate(today.getDate() - (d === 0 ? 6 : d - 1));
      return { from: f, to: tomorrow };
    }
    case "this_month":
      return {
        from: new Date(today.getFullYear(), today.getMonth(), 1),
        to: tomorrow,
      };
    case "this_year":
      return { from: new Date(today.getFullYear(), 0, 1), to: tomorrow };
    case "last_week": {
      const d = today.getDay();
      const f = new Date(today);
      f.setDate(today.getDate() - (d === 0 ? 6 : d - 1) - 7);
      const t = new Date(f);
      t.setDate(f.getDate() + 7);
      return { from: f, to: t };
    }
    case "last_month":
      return {
        from: new Date(today.getFullYear(), today.getMonth() - 1, 1),
        to: new Date(today.getFullYear(), today.getMonth(), 1),
      };
    case "last_7": {
      const f = new Date(today);
      f.setDate(f.getDate() - 7);
      return { from: f, to: tomorrow };
    }
    case "last_10": {
      const f = new Date(today);
      f.setDate(f.getDate() - 10);
      return { from: f, to: tomorrow };
    }
    case "last_30": {
      const f = new Date(today);
      f.setDate(f.getDate() - 30);
      return { from: f, to: tomorrow };
    }
    default:
      return { from: null, to: null };
  }
};

const normalizeFilterText = (value = "") =>
  String(value || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ").trim();

function getDeliveryProductRows(order, dapMaiSu) {
  const products = order.danhSachSanPham || [];
  if (dapMaiSu) {
    const status = normalizeFilterText(order.trangThai);
    const trials = products.flatMap((sp) => sp.yeuCauThu || []);
    // Khi quay về sản xuất, chỉ số đã lưu trỏ tới lần thử vừa xong.
    const currentIndex = order.buocThuHienTai;
    let trialIndex;
    if (status === "dang thu") {
      trialIndex = currentIndex ?? 0;
    } else if (status === "cho xu ly" || status === "dang san xuat") {
      trialIndex = (currentIndex ?? -1) + 1;
    }
    if (status === "thu suon" || normalizeFilterText(trials[trialIndex]?.congDoan) === "thu suon") return [];
  }

  if (products.length === 0) return [{ order, sp: null, spIdx: 0 }];
  return products.map((sp, spIdx) => ({ order, sp, spIdx })).filter(({ sp }) =>
    !dapMaiSu || !/\b(?:in mau ham 3d|cui gia|rang tam|suon)\b/.test(
      normalizeFilterText(sp.sanPham?.tenSanPham || sp.sanPham?.ten)
    )
  );
}

function filterDeliveryOrders(orders, dapMaiSu) {
  if (!dapMaiSu) return orders;
  return orders.flatMap((order) => {
    const rows = getDeliveryProductRows(order, true);
    return rows.length ? [{ ...order, danhSachSanPham: rows.map(({ sp }) => sp).filter(Boolean) }] : [];
  });
}

const DEFAULT_COL_WIDTHS = [100, 100, 100, 150, 80, 130, 200, 100, 150];

const KeHoachGiaoHangTable = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { data, loading, loadingMore, pagination } = useSelector(
    (state) => state.donHang
  );
  const { thongKe, loadingThongKe, keHoachGiaoHangPageFilter } = useSelector(
    (state) => state.donHang
  );
  const nhaKhoaState = useSelector((state) => state.nhaKhoa);

  const { giaoHomNay = 0, treHenGiao = 0, guiThu = 0 } = thongKe || {};

  const appliedHenGiao =
    keHoachGiaoHangPageFilter?.appliedHenGiao ?? EMPTY_DATE;
  const appliedNgayNhan =
    keHoachGiaoHangPageFilter?.appliedNgayNhan ?? EMPTY_DATE;
  const appliedNhaKhoa = keHoachGiaoHangPageFilter?.appliedNhaKhoa ?? null;
  const appliedTrangThai = keHoachGiaoHangPageFilter?.appliedTrangThai ?? [];

  const appliedDapMaiSu = keHoachGiaoHangPageFilter?.appliedDapMaiSu ?? true;
  const [draftDapMaiSu, setDraftDapMaiSu] = useState(appliedDapMaiSu);

  const [draftHenGiao, setDraftHenGiao] = useState(EMPTY_DATE);
  const [draftNgayNhan, setDraftNgayNhan] = useState(EMPTY_DATE);
  const [draftNhaKhoa, setDraftNhaKhoa] = useState(null);
  const [draftTrangThai, setDraftTrangThai] = useState([]);

  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [showFilter, setShowFilter] = useState(false);
  const nhaKhoaLoaded = useRef(false);
  const [openDateModal, setOpenDateModal] = useState(null);
  const [openPickerModal, setOpenPickerModal] = useState(null);
  const [nhaKhoaSearch, setNhaKhoaSearch] = useState("");
  const filterRef = useRef(null);

  const [anchorElCustomDate, setAnchorElCustomDate] = useState(null);
  const [activeDateType, setActiveDateType] = useState(null);

  const [page, setPage] = useState(1);
  const [loadingAll, setLoadingAll] = useState(false);
  const [printOrders, setPrintOrders] = useState(null);
  const [selectedDonHangId, setSelectedDonHangId] = useState(null);
  const selectedDonHang = data.find((order) => order._id === selectedDonHangId);
  const sentinelRef = useRef(null);

  const todayStart = useMemo(() => startOfDay(new Date()), []);

  const [colWidths, setColWidths] = useState(DEFAULT_COL_WIDTHS);

  const handleResizeMouseDown = (e, colIndex) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = colWidths[colIndex];
    const onMouseMove = (moveEvent) => {
      const newWidth = Math.max(60, startWidth + moveEvent.clientX - startX);
      setColWidths((prev) => {
        const next = [...prev];
        next[colIndex] = newWidth;
        return next;
      });
    };
    const onMouseUp = () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  };

  useEffect(() => {
    dispatch(fetchThongKe());
  }, [dispatch]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchText);
      setPage(1);
    }, 500);
    return () => clearTimeout(t);
  }, [searchText]);

  useEffect(() => {
    setPage(1);
  }, [appliedHenGiao, appliedNgayNhan, appliedNhaKhoa, appliedTrangThai]);

  const getFilterParams = useCallback((filter, fromKey, toKey) => {
    if (!filter?.preset) return {};
    let from, to;
    if (filter.preset === "custom" || filter.preset === "overdue") {
      from = filter.customFrom ? new Date(filter.customFrom) : null;
      to = filter.customTo ? new Date(filter.customTo + "T23:59:59.999") : null;
    } else {
      const range = getDateRange(filter.preset);
      from = range.from;
      to = range.to;
    }
    const result = {};
    if (from) result[fromKey] = from.toISOString();
    if (to) result[toKey] = to.toISOString();
    return result;
  }, []);

  const loadData = useCallback(() => {
    const params = { page, limit: ROWS_PER_PAGE, sortBy: "henGiao", includeStats: false, view: "table" };

    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
    if (appliedNhaKhoa) params.nhaKhoa = appliedNhaKhoa._id;
    if (appliedTrangThai.length > 0)
      params.trangThai = appliedTrangThai.join(",");

    Object.assign(
      params,
      getFilterParams(appliedHenGiao, "henGiaoFrom", "henGiaoTo")
    );
    Object.assign(
      params,
      getFilterParams(appliedNgayNhan, "ngayNhanFrom", "ngayNhanTo")
    );

    return dispatch(page === 1 ? fetchDonHang(params) : fetchMoreDonHang(params));
  }, [
    dispatch,
    page,
    debouncedSearch,
    appliedNhaKhoa,
    appliedTrangThai,
    appliedHenGiao,
    appliedNgayNhan,
    getFilterParams,
  ]);

  useEffect(() => {
    const request = loadData();
    return () => request.abort();
  }, [loadData]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          page < (pagination?.totalPages || 1) &&
          !loadingMore &&
          !loading
        ) {
          setPage((p) => p + 1);
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [page, pagination?.totalPages, loadingMore, loading]);

  useEffect(() => {
    const handleClick = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) {
        if (
          e.target.closest?.(".MuiPopover-root, .MuiMenu-root, .MuiModal-root")
        )
          return;
        setShowFilter(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const nhaKhoaOptions = useMemo(() => {
    const d = nhaKhoaState?.data || [];
    return Array.isArray(d)
      ? d
        .map((nk) => ({
          _id: nk._id,
          name: nk.tenGiaoDich || nk.hoVaTen || "",
        }))
        .sort((a, b) => a.name.localeCompare(b.name))
      : [];
  }, [nhaKhoaState?.data]);

  const filteredNhaKhoaOpts = useMemo(() => {
    if (!nhaKhoaSearch.trim()) return nhaKhoaOptions;
    const s = nhaKhoaSearch.toLowerCase();
    return nhaKhoaOptions.filter((nk) => nk.name.toLowerCase().includes(s));
  }, [nhaKhoaOptions, nhaKhoaSearch]);

  const handleOpenFilter = () => {
    setDraftHenGiao(appliedHenGiao);
    setDraftNgayNhan(appliedNgayNhan);
    setDraftNhaKhoa(appliedNhaKhoa);
    setDraftTrangThai([...appliedTrangThai]);
    setDraftDapMaiSu(appliedDapMaiSu);
    if (!nhaKhoaLoaded.current) {
      nhaKhoaLoaded.current = true;
      dispatch(fetchNhaKhoa()).unwrap().catch(() => { nhaKhoaLoaded.current = false; });
    }
    setShowFilter(true);
  };

  const handleApplyFilters = () => {
    dispatch(
      setKeHoachGiaoHangPageFilter({
        appliedHenGiao: draftHenGiao,
        appliedNgayNhan: draftNgayNhan,
        appliedNhaKhoa: draftNhaKhoa,
        appliedTrangThai: draftTrangThai,
        appliedDapMaiSu: draftDapMaiSu,
      })
    );
    setPage(1);
    setOpenDateModal(null);
    setOpenPickerModal(null);
    setShowFilter(false);
  };

  const handleResetDraft = () => {
    setDraftHenGiao(EMPTY_DATE);
    setDraftNgayNhan(EMPTY_DATE);
    setDraftNhaKhoa(null);
    setDraftTrangThai([]);
    setDraftDapMaiSu(false);
  };

  const handleRefresh = () => {
    setSearchText("");
    dispatch(resetKeHoachGiaoHangPageFilter());
    setPage(1);
  };

  const toggleDraftTrangThai = (status) => {
    setDraftTrangThai((prev) =>
      prev.includes(status)
        ? prev.filter((s) => s !== status)
        : [...prev, status]
    );
  };

  const getDateLabel = (f) =>
    DATE_PRESETS.find((p) => p.key === f?.preset)?.label || "";

  const isFiltered = !!(
    appliedHenGiao?.preset ||
    appliedNgayNhan?.preset ||
    appliedNhaKhoa ||
    appliedTrangThai.length > 0 || appliedDapMaiSu
  );

  const renderDateDropdown = (cf, scf, filterKey) => (
    <div className="absolute left-5 top-full z-[100] w-[80%] bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden">
      {DATE_PRESETS.map((p) => (
        <div key={p.key}>
          <button
            onClick={(e) => {
              scf((prev) => ({
                ...prev,
                preset: prev.preset === p.key ? null : p.key,
              }));

              if (!p.isCalendar) {
                setOpenDateModal(null);
              } else {
                if (cf.preset !== p.key) {
                  setActiveDateType(filterKey);
                  setAnchorElCustomDate(e.currentTarget);
                }
              }
            }}
            className={`w-full text-left px-4 py-2.5 text-base flex items-center gap-2 border-b border-gray-100 transition ${cf.preset === p.key
              ? "bg-blue-50 text-blue-700 font-semibold"
              : "text-gray-700 hover:bg-gray-50"
              }`}
          >
            {p.isCalendar && <CalendarTodayIcon sx={{ fontSize: 14 }} />}
            {p.label}
          </button>

          {p.isCalendar && cf.preset === "custom" && (
            <div
              className="px-4 py-3 bg-blue-50/30 border-b border-gray-100"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={(e) => {
                  setActiveDateType(filterKey);
                  setAnchorElCustomDate(e.currentTarget);
                }}
                className="w-full h-9 px-2 flex items-center justify-center gap-2 text-base font-semibold text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors shadow-sm"
              >
                {cf.customFrom && cf.customTo
                  ? `${dayjs(cf.customFrom).format("DD/MM/YYYY")} - ${dayjs(
                    cf.customTo
                  ).format("DD/MM/YYYY")}`
                  : "Chọn ngày"}
              </button>
            </div>
          )}
        </div>
      ))}

      {activeDateType === filterKey && (
        <CustomDateRangePicker
          open={Boolean(anchorElCustomDate)}
          anchorEl={anchorElCustomDate}
          onClose={() => {
            setAnchorElCustomDate(null);
            setActiveDateType(null);
          }}
          initialDates={{
            start: cf.customFrom,
            end: cf.customTo,
          }}
          onApply={(dates) => {
            const newNgay = {
              preset: "custom",
              customFrom: dates.start,
              customTo: dates.end,
            };

            setAnchorElCustomDate(null);
            setActiveDateType(null);
            scf(newNgay);

            dispatch(
              setKeHoachGiaoHangPageFilter({
                appliedHenGiao:
                  filterKey === "henGiao" ? newNgay : draftHenGiao,
                appliedNgayNhan:
                  filterKey === "ngayNhan" ? newNgay : draftNgayNhan,
                appliedNhaKhoa: draftNhaKhoa,
                appliedTrangThai: draftTrangThai,
                appliedDapMaiSu: draftDapMaiSu,
              })
            );
            setPage(1);
            setOpenDateModal(null);
            setOpenPickerModal(null);
            setShowFilter(false);
          }}
        />
      )}
    </div>
  );

  const formatViTri = (viTriArr) => {
    if (!viTriArr || viTriArr.length === 0) return "";
    return viTriArr
      .map((v) =>
        v.kieu === "Rời"
          ? v.soRang.join(", ")
          : `${v.soRang[0]}->${v.soRang[v.soRang.length - 1]}`
      )
      .join("; ");
  };

  const formatSingleSanPham = (item) => {
    if (!item) return "";
    const loaiDonMap = {
      Mới: "",
      "Hàng sửa": "Sửa",
      "Hàng bảo hành": "Bảo hành",
      "Hàng làm lại": "Làm lại",
    };
    const loaiDon = loaiDonMap[item.loaiDon] || "";
    const soLuong = item.soLuong || 1;
    const tenSanPham = item.sanPham?.tenSanPham || item.sanPham?.ten || "";
    const viTri = formatViTri(item.viTri);
    const mau = item.mau ? `(${item.mau})` : "";
    return [loaiDon, soLuong, tenSanPham, viTri, mau]
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  };

  const filteredOrders = useMemo(
    // Backend đã trả về đúng thứ tự hẹn giao (sortBy=henGiao) → giữ nguyên thứ tự trang
    () => data,
    [data]
  );

  const expandedRows = useMemo(
    () => filteredOrders.flatMap((order) => getDeliveryProductRows(order, appliedDapMaiSu)),
    [filteredOrders, appliedDapMaiSu]
  );

  const fetchAllFiltered = useCallback(async () => {
    setLoadingAll(true);
    try {
      const params = { page: 1, limit: 5000, sortBy: "henGiao", includeStats: false };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (appliedNhaKhoa) params.nhaKhoa = appliedNhaKhoa._id;
      if (appliedTrangThai.length > 0)
        params.trangThai = appliedTrangThai.join(",");
      Object.assign(
        params,
        getFilterParams(appliedHenGiao, "henGiaoFrom", "henGiaoTo")
      );
      Object.assign(
        params,
        getFilterParams(appliedNgayNhan, "ngayNhanFrom", "ngayNhanTo")
      );

      const firstPage = (await api.get("/donhang", { params })).data;
      if (!Array.isArray(firstPage.data) || !Number.isInteger(firstPage.totalPages)) {
        throw new Error(firstPage.message || "Dữ liệu đơn hàng trả về không hợp lệ");
      }

      const all = [...firstPage.data];
      for (let currentPage = 2; currentPage <= firstPage.totalPages; currentPage += 1) {
        const pageResult = (
          await api.get("/donhang", {
            params: { ...params, page: currentPage },
          })
        ).data;
        if (!Array.isArray(pageResult.data)) {
          throw new Error(pageResult.message || `Không tải được trang đơn hàng ${currentPage}`);
        }
        all.push(...pageResult.data);
      }
      return filterDeliveryOrders(all, appliedDapMaiSu);
    } finally {
      setLoadingAll(false);
    }
  }, [
    debouncedSearch,
    appliedNhaKhoa,
    appliedTrangThai,
    appliedHenGiao,
    appliedNgayNhan,
    appliedDapMaiSu,
    getFilterParams,
  ]);

  const handleExportExcel = async () => {
    try {
      const allFiltered = await fetchAllFiltered();
      await exportKeHoachGiaoHangToExcel(allFiltered, formatSingleSanPham);
    } catch (error) {
      toast.error(`Xuất Excel thất bại: ${error?.response?.data?.message || error?.message || "Lỗi không xác định"}`);
    }
  };

  const handlePrint = async () => {
    try {
      const allFiltered = await fetchAllFiltered();
      setPrintOrders(allFiltered);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          window.print();
          const cleanup = () => {
            setPrintOrders(null);
            window.removeEventListener("afterprint", cleanup);
          };
          window.addEventListener("afterprint", cleanup);
        });
      });
    } catch (error) {
      toast.error(`In danh sách thất bại: ${error?.response?.data?.message || error?.message || "Lỗi không xác định"}`);
    }
  };

  // 🔥 ĐÃ BỎ ĐOẠN CHẶN "LOADING CẢ PAGE" Ở ĐÂY ĐỂ TRÁNH GIẬT/CHỚP GIAO DIỆN

  return (
    <div
      className="px-4 py-3 bg-gray-100 relative flex flex-col overflow-hidden print:block print:h-auto print:p-0 print:overflow-visible"
      style={{ height: "calc(100vh - 70px)" }}
    >
      <div className="max-w-full w-full flex-1 min-h-0 flex flex-col print:block">
        <div className="shrink-0 print:hidden">
          <div className="flex w-full mb-2 rounded-lg overflow-hidden shadow-md">
            <div
              className={`flex-1 cursor-pointer bg-blue-700 hover:bg-blue-600 active:bg-blue-800 text-white px-2 py-3 sm:px-5 flex items-center gap-3 transition-all duration-200 hover:shadow-inner hover:scale-[1.02] hover:z-10 relative ${appliedHenGiao?.preset === "today"
                ? "ring-2 ring-inset ring-white/50"
                : ""
                }`}
              onClick={() => {
                dispatch(
                  setKeHoachGiaoHangPageFilter({
                    appliedHenGiao:
                      appliedHenGiao?.preset === "today"
                        ? EMPTY_DATE
                        : { preset: "today", customFrom: "", customTo: "" },
                    appliedTrangThai:
                      appliedHenGiao?.preset === "today"
                        ? []
                        : ["Chờ xử lý", "Đang sản xuất", "Đang thử"],
                    appliedDapMaiSu: appliedHenGiao?.preset !== "today",
                  })
                );
                setPage(1);
              }}
            >
              <div>
                <div className="text-xl font-extrabold leading-none">
                  {loadingThongKe ? "..." : giaoHomNay}
                </div>
                <div className="text-base font-semibold mt-0.5 opacity-90">
                  Hôm nay
                </div>
              </div>
            </div>

            <div
              className={`flex-1 cursor-pointer bg-red-600 hover:bg-red-500 active:bg-red-700 text-white px-2 py-3 sm:px-5 flex items-center gap-3 transition-all duration-200 hover:shadow-inner hover:scale-[1.02] hover:z-10 relative ${appliedHenGiao?.preset === "overdue"
                ? "ring-2 ring-inset ring-white/50"
                : ""
                }`}
              onClick={() => {
                // "Trễ" = henGiao < hôm nay (không bao gồm hôm nay) + chưa hoàn thành
                // Dùng preset riêng "overdue" để nhận biết trạng thái đang filter
                const alreadyFiltering =
                  appliedHenGiao?.preset === "overdue" &&
                  appliedTrangThai.length === 2 &&
                  appliedTrangThai.includes("Chờ xử lý") &&
                  appliedTrangThai.includes("Đang thử");

                // customTo = ngày hôm qua (henGiao <= hôm qua, tức < hôm nay)
                const yesterday = new Date();
                yesterday.setDate(yesterday.getDate() - 1);
                const yesterdayStr = yesterday.toISOString().split("T")[0];

                dispatch(
                  setKeHoachGiaoHangPageFilter({
                    appliedHenGiao: alreadyFiltering
                      ? EMPTY_DATE
                      : {
                        preset: "overdue",
                        customFrom: "",
                        customTo: yesterdayStr,
                      },
                    appliedTrangThai: alreadyFiltering
                      ? []
                      : ["Chờ xử lý", "Đang sản xuất", "Đang thử"],
                  })
                );
                setPage(1);
              }}
            >
              <div>
                <div className="text-xl font-extrabold leading-none">
                  {loadingThongKe ? "..." : treHenGiao}
                </div>
                <div className="text-base font-semibold mt-0.5 opacity-90">
                  Trễ
                </div>
              </div>
            </div>

            <div
              className={`flex-1 cursor-pointer bg-purple-700 hover:bg-purple-600 active:bg-purple-800 text-white px-2 py-3 sm:px-5 flex items-center gap-3 transition-all duration-200 hover:shadow-inner hover:scale-[1.02] hover:z-10 relative ${appliedTrangThai.length === 1 &&
                appliedTrangThai[0] === "Đang thử"
                ? "ring-2 ring-inset ring-white/50"
                : ""
                }`}
              onClick={() => {
                const isActive =
                  appliedTrangThai.length === 1 &&
                  appliedTrangThai[0] === "Đang thử";
                dispatch(
                  setKeHoachGiaoHangPageFilter({
                    appliedTrangThai: isActive ? [] : ["Đang thử"],
                    appliedHenGiao: EMPTY_DATE,
                  })
                );
                setPage(1);
              }}
            >
              <div>
                <div className="text-xl font-extrabold leading-none">
                  {loadingThongKe ? "..." : guiThu}
                </div>
                <div className="text-base font-semibold mt-0.5 opacity-90">
                  Đang thử
                </div>
              </div>
            </div>
            <button
              type="button"
              aria-pressed={appliedDapMaiSu}
              onClick={() => dispatch(setKeHoachGiaoHangPageFilter({ appliedDapMaiSu: !appliedDapMaiSu }))}
              className={`relative flex flex-1 items-center bg-teal-700 px-2 py-3 text-left text-base font-semibold text-white transition hover:bg-teal-600 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] active:bg-teal-800 sm:px-5 ${appliedDapMaiSu ? "ring-2 ring-inset ring-white/50" : ""}`}
            >
              Đắp mài sứ
            </button>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-2 mb-2 px-1 print:hidden">
          {/* Trái: nút lọc + tag (tag cuộn ngang nếu dài, không xuống hàng) */}
          <div className="flex-1 min-w-0 flex items-center gap-1.5">
            <div className="relative shrink-0" ref={filterRef}>
              <button
                onClick={handleOpenFilter}
                title="Bộ lọc"
                className={`relative p-1.5 rounded transition ${isFiltered
                  ? "text-blue-600 bg-blue-50 hover:bg-blue-100"
                  : "text-gray-500 hover:bg-gray-100"
                  }`}
              >
                <FilterAltIcon sx={{ fontSize: 20 }} />
                {isFiltered && (
                  <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-blue-500 rounded-full" />
                )}
              </button>

              {showFilter && (
                <div
                  className="absolute left-0 top-full mt-1 z-50 w-64 bg-white rounded-xl shadow-2xl border border-gray-200"
                  onClick={() => {
                    setOpenDateModal(null);
                    setOpenPickerModal(null);
                  }}
                >
                  <div
                    className="relative border-b border-gray-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition text-base"
                      onClick={() => {
                        setOpenPickerModal(null);
                        setOpenDateModal(
                          openDateModal === "henGiao" ? null : "henGiao"
                        );
                      }}
                    >
                      <span
                        className={
                          draftHenGiao.preset
                            ? "text-blue-600 font-medium"
                            : "text-gray-600"
                        }
                      >
                        {draftHenGiao.preset
                          ? getDateLabel(draftHenGiao)
                          : "Hẹn giao"}
                      </span>
                      <CalendarTodayIcon
                        sx={{ fontSize: 16, color: "#9ca3af" }}
                      />
                    </button>
                    {openDateModal === "henGiao" &&
                      renderDateDropdown(
                        draftHenGiao,
                        setDraftHenGiao,
                        "henGiao"
                      )}
                  </div>

                  <div
                    className="relative border-b border-gray-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition text-base"
                      onClick={() => {
                        setOpenPickerModal(null);
                        setOpenDateModal(
                          openDateModal === "ngayNhan" ? null : "ngayNhan"
                        );
                      }}
                    >
                      <span
                        className={
                          draftNgayNhan.preset
                            ? "text-blue-600 font-medium"
                            : "text-gray-600"
                        }
                      >
                        {draftNgayNhan.preset
                          ? getDateLabel(draftNgayNhan)
                          : "Ngày nhận"}
                      </span>
                      <CalendarTodayIcon
                        sx={{ fontSize: 16, color: "#9ca3af" }}
                      />
                    </button>
                    {openDateModal === "ngayNhan" &&
                      renderDateDropdown(
                        draftNgayNhan,
                        setDraftNgayNhan,
                        "ngayNhan"
                      )}
                  </div>

                  <div
                    className="relative border-b border-gray-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {openPickerModal === "nhaKhoa" ? (
                      <div className="px-3 py-2">
                        <input
                          type="text"
                          value={nhaKhoaSearch}
                          onChange={(e) => setNhaKhoaSearch(e.target.value)}
                          placeholder="Tìm nha khoa..."
                          autoFocus
                          className="w-full border-b border-blue-400 px-3 py-1.5 text-base focus:outline-none"
                        />
                      </div>
                    ) : (
                      <button
                        className="w-full flex items-start px-4 py-3 hover:bg-gray-50 transition text-base"
                        onClick={() => {
                          setOpenDateModal(null);
                          setNhaKhoaSearch("");
                          setOpenPickerModal("nhaKhoa");
                        }}
                      >
                        <span
                          className={
                            draftNhaKhoa
                              ? "text-blue-600 font-medium truncate"
                              : "text-gray-400"
                          }
                        >
                          {draftNhaKhoa ? draftNhaKhoa.name : "Nha khoa"}
                        </span>
                      </button>
                    )}
                    {openPickerModal === "nhaKhoa" && (
                      <div className="absolute left-2 top-full z-[100] w-[90%] bg-white rounded shadow-xl border border-t-0 border-gray-200 max-h-56 overflow-y-auto">
                        {draftNhaKhoa && (
                          <button
                            onClick={() => {
                              setDraftNhaKhoa(null);
                              setOpenPickerModal(null);
                            }}
                            className="w-full text-left px-4 py-2 text-base text-red-500 hover:bg-red-50 border-b border-gray-100 transition"
                          >
                            Bỏ chọn
                          </button>
                        )}
                        {filteredNhaKhoaOpts.map((item) => (
                          <button
                            key={item._id}
                            onClick={() => {
                              setDraftNhaKhoa(item);
                              setOpenPickerModal(null);
                            }}
                            className={`w-full text-left px-4 py-2 text-base border-b border-gray-50 transition ${draftNhaKhoa?._id === item._id
                              ? "bg-blue-50 text-blue-700 font-semibold"
                              : "text-gray-700 hover:bg-gray-50"
                              }`}
                          >
                            {item.name}
                          </button>
                        ))}
                        {filteredNhaKhoaOpts.length === 0 && (
                          <p className="text-center text-base text-gray-400 py-4">
                            Không tìm thấy
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div
                    className="border-b border-gray-100 px-3 py-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <p className="text-base text-gray-400 mb-1.5">Trạng thái</p>
                    <div className="flex flex-wrap gap-1.5">
                      {TRANG_THAI_OPTIONS.map((status) => {
                        const isActive = draftTrangThai.includes(status);
                        const colorMap = {
                          "Chờ xử lý": isActive
                            ? "bg-yellow-400 text-yellow-900 border-yellow-400"
                            : "bg-white text-yellow-700 border-yellow-300 hover:bg-yellow-50",
                          "Đang thử": isActive
                            ? "bg-purple-500 text-white border-purple-500"
                            : "bg-white text-purple-700 border-purple-300 hover:bg-purple-50",
                          "Đang sản xuất": isActive
                            ? "bg-gray-500 text-white border-gray-500"
                            : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50",
                          "Hoàn thành": isActive
                            ? "bg-green-500 text-white border-green-500"
                            : "bg-white text-green-700 border-green-300 hover:bg-green-50",
                        };
                        return (
                          <button
                            key={status}
                            onClick={() => toggleDraftTrangThai(status)}
                            className={`px-2.5 py-1 rounded-full border text-base font-medium transition-all ${colorMap[status]}`}
                          >
                            {status}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        aria-pressed={draftDapMaiSu}
                        onClick={() => setDraftDapMaiSu((active) => !active)}
                        className={`rounded-full border px-2.5 py-1 text-base font-medium transition-all ${draftDapMaiSu
                          ? "border-teal-600 bg-teal-600 text-white"
                          : "border-teal-300 bg-white text-teal-700 hover:bg-teal-50"}`}
                      >
                        Đắp mài sứ
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-4 py-3">
                    <button
                      onClick={handleResetDraft}
                      className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 transition"
                      title="Reset lọc"
                    >
                      <RefreshIcon sx={{ fontSize: 20 }} />
                    </button>
                    <button
                      onClick={handleApplyFilters}
                      className="flex items-center gap-1 px-4 py-1.5 bg-green-500 hover:bg-green-600 text-white text-base font-semibold rounded-lg transition shadow-sm"
                    >
                      ✓ Lưu
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Tag bộ lọc đang áp dụng — ẩn trên mobile (nút lọc vẫn có chấm xanh báo đang lọc) */}
            <div className="flex-1 min-w-0 hidden min-[900px]:flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden whitespace-nowrap">
              {appliedHenGiao?.preset && (
                <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-700 text-base font-medium px-2.5 py-1 rounded-full">
                  <CalendarTodayIcon sx={{ fontSize: 11 }} />
                  Hẹn giao: {getDateLabel(appliedHenGiao)}
                  {appliedHenGiao.preset === "custom" &&
                    appliedHenGiao.customFrom &&
                    ` ${dayjs(appliedHenGiao.customFrom).format("DD/MM/YYYY")}`}
                  {appliedHenGiao.preset === "custom" &&
                    appliedHenGiao.customTo &&
                    ` → ${dayjs(appliedHenGiao.customTo).format("DD/MM/YYYY")}`}
                  <button
                    onClick={() => {
                      dispatch(
                        setKeHoachGiaoHangPageFilter({
                          appliedHenGiao: EMPTY_DATE,
                        })
                      );
                      setPage(1);
                    }}
                    className="ml-0.5 hover:text-blue-900 flex items-center"
                  >
                    <CloseIcon sx={{ fontSize: 12 }} />
                  </button>
                </span>
              )}
              {appliedNgayNhan?.preset && (
                <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-700 text-base font-medium px-2.5 py-1 rounded-full">
                  <CalendarTodayIcon sx={{ fontSize: 11 }} />
                  Nhận: {getDateLabel(appliedNgayNhan)}
                  {appliedNgayNhan.preset === "custom" &&
                    appliedNgayNhan.customFrom &&
                    ` ${dayjs(appliedNgayNhan.customFrom).format("DD/MM/YYYY")}`}
                  {appliedNgayNhan.preset === "custom" &&
                    appliedNgayNhan.customTo &&
                    ` → ${dayjs(appliedNgayNhan.customTo).format("DD/MM/YYYY")}`}
                  <button
                    onClick={() => {
                      dispatch(
                        setKeHoachGiaoHangPageFilter({
                          appliedNgayNhan: EMPTY_DATE,
                        })
                      );
                      setPage(1);
                    }}
                    className="ml-0.5 hover:text-blue-900 flex items-center"
                  >
                    <CloseIcon sx={{ fontSize: 12 }} />
                  </button>
                </span>
              )}
              {appliedNhaKhoa && (
                <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-700 text-base font-medium px-2.5 py-1 rounded-full">
                  <StoreIcon sx={{ fontSize: 11 }} />
                  {appliedNhaKhoa.name}
                  <button
                    onClick={() => {
                      dispatch(
                        setKeHoachGiaoHangPageFilter({ appliedNhaKhoa: null })
                      );
                      setPage(1);
                    }}
                    className="ml-0.5 hover:text-blue-900 flex items-center"
                  >
                    <CloseIcon sx={{ fontSize: 12 }} />
                  </button>
                </span>
              )}
              {appliedTrangThai.map((status) => (
                <span
                  key={status}
                  className="inline-flex items-center gap-1 bg-blue-100 text-blue-700 text-base font-medium px-2.5 py-1 rounded-full"
                >
                  {status}
                  <button
                    onClick={() => {
                      dispatch(
                        setKeHoachGiaoHangPageFilter({
                          appliedTrangThai: appliedTrangThai.filter(
                            (s) => s !== status
                          ),
                        })
                      );
                      setPage(1);
                    }}
                    className="ml-0.5 hover:text-blue-900 flex items-center"
                  >
                    <CloseIcon sx={{ fontSize: 12 }} />
                  </button>
                </span>
              ))}
              {appliedDapMaiSu && (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-1 text-base font-medium text-blue-700">
                  Đắp mài sứ
                  <button type="button" aria-label="Bỏ bộ lọc Đắp mài sứ"
                    onClick={() => dispatch(setKeHoachGiaoHangPageFilter({ appliedDapMaiSu: false }))}
                    className="ml-0.5 flex items-center hover:text-blue-900">
                    <CloseIcon sx={{ fontSize: 12 }} />
                  </button>
                </span>
              )}
            </div>
          </div>

          {/* Phải: tìm kiếm + thao tác */}
          <div className="shrink-0 flex items-center gap-1">
            <div className="relative w-48 xl:w-60 mr-1">
              <FiSearch
                size={15}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder="Tìm kiếm..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="pl-8 pr-3 py-1.5 border rounded-full md:text-base text-base bg-white w-full focus:outline-none focus:ring-1 focus:ring-blue-400"
              />
              {searchText && (
                <button
                  onClick={() => setSearchText("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <CloseIcon sx={{ fontSize: 15 }} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={handleExportExcel}
                disabled={loadingAll}
                className="p-2 rounded hover:bg-gray-200 text-gray-500 transition disabled:opacity-50"
                title="Xuất Excel"
              >
                <FiDownload size={17} />
              </button>
              <button
                onClick={handlePrint}
                disabled={loadingAll}
                className="p-2 rounded hover:bg-gray-200 text-gray-500 transition disabled:opacity-50"
                title="In danh sách"
              >
                {loadingAll ? (
                  <FiRefreshCw size={17} className="animate-spin" />
                ) : (
                  <FiPrinter size={17} />
                )}
              </button>
              <button
                onClick={handleRefresh}
                className="p-2 rounded hover:bg-gray-200 text-gray-500 transition"
                title="Làm mới"
              >
                <FiRefreshCw size={17} />
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-auto bg-white rounded shadow-sm border print:hidden">
          {/* ── MOBILE: thẻ giống trang Đơn hàng (mỗi sản phẩm 1 thẻ) ── */}
          <div className="sm:hidden p-2 bg-gray-100">
            {loading && page === 1 ? (
              <div className="flex justify-center py-10">
                <CircularProgress size={28} sx={{ color: "#26a69a" }} />
              </div>
            ) : expandedRows.length === 0 ? (
              <p className="text-center py-8 text-gray-500 text-base">
                Không có dữ liệu
              </p>
            ) : (
              expandedRows.map(({ order, sp, spIdx }) => {
                const date = parseISO(order.henGiao);
                const overdue =
                  isBefore(date, todayStart) &&
                  order.trangThai !== "Hoàn thành";
                const maDon =
                  order.maDonHang ||
                  `TAN${order._id
                    .substring(order._id.length - 8)
                    .toUpperCase()}`;
                const nhaKhoa =
                  order.nhaKhoa?.tenGiaoDich || order.nhaKhoa?.hoVaTen || "";
                const benhNhan = order.benhNhan?.hoVaTen || "";
                return (
                  <div
                    key={`${order._id}_${spIdx}`}
                    onClick={() => setSelectedDonHangId(order._id)}
                    className={`mb-3 rounded-md shadow bg-white ${mobileTopBorder(order, date, overdue)} ${selectedDonHang?._id === order._id ? "ring-2 ring-sky-300" : ""}`}
                  >
                    <div className="flex items-center justify-between border-b border-b-gray-100 px-2 py-1 mb-1">
                      <p className="text-gray-400">Số</p>
                      <p>{maDon}</p>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-b border-b-gray-100 px-2 py-1 mb-1">
                      <p className="text-gray-400 shrink-0">Nhận - Hẹn giao</p>
                      <p className="text-right">
                        {order.ngayNhan ? format(parseISO(order.ngayNhan), "HH:mm dd/MM") : "—"}
                        {" - "}
                        <span className={overdue ? "text-red-500 font-medium" : ""}>
                          {format(date, "HH:mm dd/MM")}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-b border-b-gray-100 px-2 py-1 mb-1">
                      <p className="text-gray-400 shrink-0">Nha khoa</p>
                      <p className="text-right">{nhaKhoa}</p>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-b border-b-gray-100 px-2 py-1 mb-1">
                      <p className="text-gray-400 shrink-0">Bệnh nhân</p>
                      <p className="text-right">{benhNhan}</p>
                    </div>
                    {sp && (
                      <div className="flex items-center justify-between gap-3 border-b border-b-gray-100 px-2 py-1 mb-1">
                        <p className="text-gray-400 shrink-0">Sản phẩm</p>
                        <p className="text-right">{formatSingleSanPham(sp)}</p>
                      </div>
                    )}
                    {order.ghiChuChung && (
                      <div className="flex items-center justify-between gap-3 border-b border-b-gray-100 px-2 py-1 mb-1">
                        <p className="text-gray-400 shrink-0">Ghi chú</p>
                        <p className="text-right">{order.ghiChuChung}</p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden sm:block">
            <table
              className="text-base text-left"
              style={{
                tableLayout: "fixed",
                width: colWidths.reduce((a, b) => a + b, 0),
                minWidth: "100%",
              }}
            >
              <colgroup>
                {colWidths.map((w, i) => (
                  <col key={i} style={{ width: w }} />
                ))}
              </colgroup>
              <thead className="text-sky-500 font-medium border-b sticky top-0 bg-white z-10">
                <tr>
                  {[
                    "Nhận lúc",
                    "Số",
                    "Hẹn giao",
                    "Khách hàng",
                    "Bác sĩ",
                    "Bệnh nhân",
                    "Răng",
                    "Trạng thái",
                    "Ghi chú",
                  ].map((label, i) => (
                    <th
                      key={i}
                      className="px-3 py-3.5 select-none relative group overflow-hidden text-base"
                    >
                      {label}
                      <div
                        onMouseDown={(e) => handleResizeMouseDown(e, i)}
                        className="absolute top-0 right-0 h-full w-1.5 cursor-col-resize group-hover:bg-blue-300 hover:bg-blue-400 active:bg-blue-500 z-20 transition-colors"
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {/* 🔥 HIỆU ỨNG LOADING MƯỢT MÀ TRONG BẢNG DESKTOP */}
                {loading && page === 1 ? (
                  <tr>
                    <td colSpan="9" className="text-center py-10">
                      <CircularProgress size={28} sx={{ color: "#26a69a" }} />
                    </td>
                  </tr>
                ) : (
                  <>
                    {expandedRows.map(({ order, sp, spIdx }) => {
                      const date = parseISO(order.henGiao);
                      const overdue =
                        isBefore(date, todayStart) &&
                        order.trangThai !== "Hoàn thành";
                      const today = isToday(date);
                      const maDon =
                        order.maDonHang ||
                        `TAN${order._id
                          .substring(order._id.length - 8)
                          .toUpperCase()}`;
                      return (
                        <tr
                          key={`${order._id}_${spIdx}`}
                          onClick={() => setSelectedDonHangId(order._id)}
                          className={`border-b cursor-pointer transition-colors ${selectedDonHang?._id === order._id
                            ? "bg-sky-100 border-sky-200"
                            : "hover:bg-gray-50"
                            }`}
                        >
                          <td className="px-3 py-2.5 truncate text-base text-gray-600">
                            {order.ngayNhan
                              ? format(
                                parseISO(order.ngayNhan),
                                "HH:mm dd/MM/yyyy"
                              )
                              : "—"}
                          </td>
                          <td className="px-3 py-2.5 truncate">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/donhang/${order._id}/edit`);
                              }}
                              className={`font-medium text-base hover:underline ${overdue
                                ? "text-red-500"
                                : today
                                  ? "text-blue-600"
                                  : "text-gray-700"
                                }`}
                            >
                              {maDon}
                            </button>
                          </td>
                          <td
                            className={`px-3 py-2.5 truncate text-base font-medium ${overdue ? "text-red-500" : "text-gray-700"
                              }`}
                          >
                            {format(date, "HH:mm dd/MM/yyyy")}
                          </td>
                          <td className="px-3 py-2.5 truncate text-base text-gray-800">
                            {order.nhaKhoa?.tenGiaoDich ||
                              order.nhaKhoa?.hoVaTen}
                          </td>
                          <td className="px-3 py-2.5 truncate text-base text-gray-700">
                            {order.bacSi?.hoVaTen}
                          </td>
                          <td className="px-3 py-2.5 truncate text-base text-gray-700">
                            {order.benhNhan?.hoVaTen}
                          </td>
                          <td className="px-3 py-2.5 truncate text-base text-gray-700">
                            {formatSingleSanPham(sp)}
                          </td>
                          <td className="px-3 py-2.5 truncate">
                            <TrangThaiBadge value={order.trangThai} />
                          </td>
                          <td
                            className="px-3 py-2.5 truncate text-base text-gray-700"
                            title={order.ghiChuChung || ""}
                          >
                            {order.ghiChuChung}
                          </td>
                        </tr>
                      );
                    })}

                    {filteredOrders.length === 0 && (
                      <tr>
                        <td
                          colSpan="9"
                          className="text-center py-10 text-gray-400 text-base"
                        >
                          Không có dữ liệu
                        </td>
                      </tr>
                    )}
                  </>
                )}
              </tbody>
            </table>
          </div>
          <div ref={sentinelRef} className="h-4" />
          {loadingMore && (
            <div className="text-center py-3 text-gray-400 text-base print:hidden">
              Đang tải thêm...
            </div>
          )}
        </div>

        <div id="print-section" className="hidden print:block w-full">
          <style>{`
            @media print {
              @page { size: A4 landscape; margin: 5mm; }
              html, body, #root, #root > div, main, .bg-gray-100, .max-w-full {
                position: static !important; margin: 0 !important; padding: 0 !important;
                width: 100% !important; max-width: 100% !important; min-width: 0 !important;
                display: block !important; box-shadow: none !important; background: white !important;
              }
              body * { visibility: hidden; }
              #print-section, #print-section * { visibility: visible; }
              #print-section {
                position: absolute !important; left: 0 !important; top: 0 !important;
                width: 100% !important; max-width: 100% !important; background-color: white !important;
                padding: 0 !important; margin: 0 !important; box-shadow: none !important;
                overflow: visible !important; display: block !important;
              }
              #print-section h2 { margin: 0 0 6px 0 !important; padding: 0 !important; text-align: center !important; font-size: 16px !important; font-weight: bold !important; text-transform: uppercase !important; }
              #print-section h3 { margin: 10px 0 4px 0 !important; padding: 0 !important; font-size: 13px !important; font-weight: bold !important; }
              ${printTableCss("#print-section")}
            }
          `}</style>
          <h2 className="text-xl font-bold text-center mb-4 uppercase">
            Kế Hoạch Giao Hàng
          </h2>
          {(() => {
            // In 1 bảng duy nhất (đơn hẹn lại đã có tab "Đơn hẹn lại" riêng)
            const allPrintOrders = printOrders ?? filterDeliveryOrders(filteredOrders, appliedDapMaiSu);
            const headers = ["Nhận lúc", "Số", "Khách hàng", "Bệnh nhân", "Răng", "Hẹn giao", "Ghi chú"];

            const renderTable = (orders) => {
              // Mỗi sản phẩm 1 dòng; giá trị định dạng sẵn để vừa in vừa đo độ rộng cột
              const rows = orders.flatMap((order) => {
                const dssp = order.danhSachSanPham || [];
                const products = dssp.length > 0 ? dssp : [null];
                return products.map((sp, spIdx) => ({
                  key: `${order._id}_${spIdx}`,
                  values: [
                    fmtPrintDT(order.ngayNhan),
                    printMaDon(order),
                    order.nhaKhoa?.tenGiaoDich || order.nhaKhoa?.hoVaTen || "",
                    order.benhNhan?.hoVaTen || "",
                    formatSingleSanPham(sp),
                    fmtPrintDT(order.henGiao),
                    order.ghiChuChung || "",
                  ],
                }));
              });
              // nowrap: luôn 1 hàng; số: cột chữ (tối đa px, vượt mới xuống hàng); flex: cột Răng
              // Ưu tiên chỗ cho các cột chữ (mức tối đa rộng), cột Răng chỉ lấy phần còn lại (tối thiểu 160px)
              const colTypes = ["nowrap", "nowrap", 280, 220, "flex", "nowrap", 360];
              const colWidths = calcPrintColWidths(headers, rows.map((r) => r.values), colTypes, 160);
              const centerCols = [0, 1, 5];
              return (
                <table>
                  <colgroup>
                    {colWidths.map((w, i) => (
                      <col key={i} style={w ? { width: w } : undefined} />
                    ))}
                  </colgroup>
                  <thead>
                    <tr>
                      {headers.map((h, i) => (
                        <th key={h} className={`text-center ${colTypes[i] === "nowrap" ? "nowrap" : ""}`}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ key, values }) => (
                      <tr key={key}>
                        {values.map((v, i) => (
                          <td
                            key={i}
                            className={[
                              colTypes[i] === "nowrap" ? "nowrap" : "",
                              centerCols.includes(i) ? "text-center" : "",
                              i === 1 ? "font-semibold" : "",
                            ].join(" ")}
                          >
                            {v}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={headers.length} className="text-center py-4">
                          Không có dữ liệu
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              );
            };

            return renderTable(allPrintOrders);
          })()}
        </div>
      </div>

      {selectedDonHang && (
        <DonHangDetailPanel
          donHang={selectedDonHang}
            printInDialog
          onClose={() => setSelectedDonHangId(null)}
        />
      )}
    </div>
  );
};

const TrangThaiBadge = ({ value }) => {
  const map = {
    "Chờ xử lý": "bg-yellow-100 text-yellow-800",
    "Đang thử": "bg-purple-100 text-purple-800",
    "Đang sản xuất": "bg-gray-100 text-gray-800",
    "Hoàn thành": "bg-green-100 text-green-800",
  };
  return (
    <span
      className={`px-2 py-1 rounded font-medium text-base ${map[value] || "bg-gray-100 text-gray-600"
        }`}
    >
      {value || "Chờ xử lý"}
    </span>
  );
};

// Viền trên thẻ mobile: cùng màu với 3 nút lọc nhanh phía trên
// Ưu tiên: Trễ (đỏ) → Đang thử (tím) → Giao hôm nay (xanh dương); còn lại viền xám
const mobileTopBorder = (order, henGiaoDate, overdue) => {
  if (overdue) return "border-t-4 border-red-600";
  if (order.trangThai === "Đang thử") return "border-t-4 border-purple-700";
  if (isToday(henGiaoDate) && order.trangThai !== "Hoàn thành") return "border-t-4 border-blue-700";
  return "border-t-4 border-gray-200";
};

export default KeHoachGiaoHangTable;
