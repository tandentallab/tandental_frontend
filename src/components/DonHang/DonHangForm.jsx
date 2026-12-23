import React, { useState, useEffect, useRef, useCallback } from "react";
import ReactDOM from "react-dom";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { api } from "../../config/api";
import dayjs from "dayjs";
import useMediaQuery from "@mui/material/useMediaQuery";
import { FileText } from "lucide-react";
import "./DonHangForm.css";
import "./OrderMobileDialogs.css";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { TimePicker } from "@mui/x-date-pickers/TimePicker";
import CustomDateRangePicker from "../common/CustomDateRangePicker";
import { createDonHang, updateDonHang, refreshSavedOrderInList } from "../../redux/slices/donHangSlice";
import DanhSachPhuKien from "./DanhSachPhuKien";
import ChonViTriRangModal from "./ChonViTriRangModal";
import ChonViTriHamModal from "./ChonViTriHamModal";
import SanPhamModal from "../SanPham/SanPhamModal";
import ChonDonHangCuModal from "./ChonDonHangCuModal";
import DonHangDetailPanel from "./DonHangDetailPanel";
import PhieuBaoHanhModal from "./PhieuBaoHanhModal";
import PhieuBaoHanhList from "./PhieuBaoHanhList";
import WarrantyCardPrint from "./WarrantyCardPrint";
import { toast } from "sonner";
import { hasExplicitPermission, hasRouteAccess, ORDER_DELIVERY_TIME_PERMISSION } from "../../config/permissions";
import GhiChuAddModal from "../GhiChu/GhiChuAddModal";
import PlaylistAddIcon from "@mui/icons-material/PlaylistAdd";
import { NHOM_MUA_GIUM } from "../../data/sanPhamConfig";

// ===== QUICK ADD MODALS =====
const QuickAddModal = ({ open, onClose, title, children, onSubmit, loading }) => {
  if (!open) return null;
  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm mx-4">
        <h3 className="font-bold text-base mb-4 text-blue-700">{title}</h3>
        <div className="flex flex-col gap-3">{children}</div>
        <div className="flex gap-2 mt-5 justify-end">
          <button onClick={onClose} className="px-4 py-1.5 text-base rounded border border-gray-300 text-gray-600 hover:bg-gray-50">Hủy</button>
          <button onClick={onSubmit} disabled={loading} className="px-4 py-1.5 text-base rounded bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-50">
            {loading ? "Đang lưu..." : "Thêm"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

// ===== LOADING SPINNER =====
const LoadingSpinner = ({ label = "Đang tải..." }) => (
  <div className="flex-1 flex flex-col items-center justify-center gap-3 py-16 text-gray-500">
    <div className="w-10 h-10 border-4 border-gray-200 border-t-blue-500 rounded-full animate-spin" />
    <span className="text-base">{label}</span>
  </div>
);

const QuickAddField = ({ label, value, onChange, placeholder, type = "text" }) => (
  <div>
    <label className="text-base text-gray-500">{label}</label>
    {type === "select" ? (
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full border-b border-gray-300 outline-none py-1 text-base mt-1 bg-transparent">
        {placeholder}
      </select>
    ) : type === "textarea" ? (
      <textarea value={value} onChange={e => onChange(e.target.value)} rows={2}
        className="w-full border border-gray-200 rounded outline-none py-1 px-2 text-base mt-1 resize-none" placeholder={placeholder} />
    ) : (
      <input type="text" value={value} onChange={e => onChange(e.target.value)}
        className="w-full border-b border-gray-300 outline-none py-1 text-base mt-1" placeholder={placeholder} />
    )}
  </div>
);

const CONTACT_PAGE_SIZE = 40;

const toContactOption = (item) => ({
  ...item,
  nameDisplay: item.tenGiaoDich || item.hoVaTen,
});

const loadContactOptions = async (url, params, signal, legacyLists) => {
  const { nhaKhoa, q, offset } = params;
  let legacyRows = legacyLists.get(url);
  if (!legacyRows) {
    let data;
    try {
      ({ data } = await api.get(url, { params: { view: "order-lookup", ...params }, signal }));
    } catch (error) {
      const status = error.response?.status;
      if (signal.aborted || !(status === 400 || status === 404 || status >= 500)) throw error;
      ({ data } = await api.get(url, { signal }));
    }
    if (Array.isArray(data?.data) && typeof data.hasMore === "boolean") {
      return { rows: data.data.map(toContactOption), hasMore: data.hasMore };
    }
    legacyRows = Array.isArray(data) ? data : data?.data;
    if (!Array.isArray(legacyRows)) throw new Error("Định dạng danh sách không hợp lệ.");
    if (!signal.aborted) legacyLists.set(url, legacyRows);
  }

  const term = q.toLocaleLowerCase("vi");
  const rows = legacyRows.filter((item) =>
    (!nhaKhoa || String(item.nhaKhoa?._id || item.nhaKhoa) === nhaKhoa) &&
    [item.tenGiaoDich, item.hoVaTen, item.soHoSo].some((value) =>
      typeof value === "string" && value.toLocaleLowerCase("vi").includes(term)
    )
  );
  return {
    rows: rows.slice(offset, offset + CONTACT_PAGE_SIZE).map(toContactOption),
    hasMore: rows.length > offset + CONTACT_PAGE_SIZE,
  };
};

const SearchInput = ({
  value,
  onChange,
  options = [],
  placeholder,
  label,
  showAddNew = false,
  onAddNew,
  lookup,
  onPickLocal,
  lookupEnabled = true,
  searchLoadedOptions = false,
  // Tìm thêm ở nguồn ngoài (vd CRM) khi danh sách có sẵn không khớp:
  // remoteSearch(term) -> Promise<[{ key, label, sub }]>, onPickRemote(item) -> Promise
  remoteSearch,
  onPickRemote,
  remoteLabel = "Nguồn ngoài",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [remoteResults, setRemoteResults] = useState(null); // null = chưa tìm
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [pickingRemote, setPickingRemote] = useState(null);
  const wrapperRef = useRef(null);
  const [matches, setMatches] = useState(null);
  const [initialOptions, setInitialOptions] = useState(null);
  const [initialError, setInitialError] = useState(false);
  const [lookupError, setLookupError] = useState(false);
  const [offset, setOffset] = useState(0);
  const [retry, setRetry] = useState(0);
  const term = value ? "" : searchTerm.trim();
  const canSearchLocally = searchLoadedOptions && initialOptions && !initialOptions.hasMore;
  const shouldLoadOptions = Boolean(lookup && lookupEnabled && (isOpen || !term) &&
    (!searchLoadedOptions || offset > 0 || (term && (initialOptions?.hasMore || initialError))));

  useEffect(() => {
    if (!searchLoadedOptions || !lookupEnabled) return;
    const controller = new AbortController();
    setInitialError(false);
    lookup("", 0, controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setInitialOptions({ ...result, term: "", offset: 0 });
      }
    }).catch(() => {
      if (!controller.signal.aborted) setInitialError(true);
    });
    return () => controller.abort();
  }, [lookup, lookupEnabled, searchLoadedOptions, retry]);

  useEffect(() => {
    if (!shouldLoadOptions) return;
    const controller = new AbortController();
    setLookupError(false);
    const timer = setTimeout(async () => {
      try {
        const result = await lookup(term, offset, controller.signal);
        if (controller.signal.aborted) return;
        setMatches((previous) => ({
          term,
          offset,
          rows: offset ? [...(previous?.term === term ? previous.rows : initialOptions?.rows || []), ...result.rows] : result.rows,
          hasMore: result.hasMore,
        }));
      } catch {
        if (!controller.signal.aborted) setLookupError(true);
      }
    }, term && !offset ? 180 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [lookup, shouldLoadOptions, term, offset, retry, initialOptions]);

  const currentMatches = canSearchLocally
    ? {
        ...initialOptions,
        rows: [...new Map([...initialOptions.rows, ...options].map((item) => [item._id, item])).values()]
          .filter((item) => (item.nameDisplay || "").toLocaleLowerCase("vi").includes(term.toLocaleLowerCase("vi"))),
      }
    : matches?.term === term ? matches : (!term ? initialOptions : null);
  const hasLookupError = lookupError || (searchLoadedOptions && !term && initialError && !currentMatches);
  const loading = Boolean(lookup && lookupEnabled && !hasLookupError && !currentMatches);

  useEffect(() => {
    if (value && options.length > 0) {
      const selectedOpt = options.find((o) => o._id === value);
      if (selectedOpt) setSearchTerm(selectedOpt.nameDisplay || "");
    } else if (!value && !lookup) {
      setSearchTerm("");
    }
  }, [value, options, lookup]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target))
        setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const openDropdown = () => {
    setIsOpen(true);

  };

  const filteredOptions = lookup ? currentMatches?.rows || [] : options.filter((opt) =>
    (opt?.nameDisplay || "")
      .toLowerCase()
      .includes((searchTerm || "").toLowerCase())
  );

  // Chỉ tìm nguồn ngoài khi danh sách có sẵn đã tải xong mà không có kết quả
  const remoteTerm = (searchTerm || "").trim();
  const shouldSearchRemote =
    Boolean(remoteSearch) && isOpen && !value && !loading && !lookupError && filteredOptions.length === 0 && remoteTerm.length >= 2;

  useEffect(() => {
    if (!shouldSearchRemote) {
      setRemoteResults(null);
      setRemoteLoading(false);
      return;
    }
    const controller = new AbortController();
    setRemoteLoading(true);
    const timer = setTimeout(async () => {
      try {
        const results = await remoteSearch(remoteTerm, controller.signal);
        if (!controller.signal.aborted) setRemoteResults(results || []);
      } catch (err) {
        if (!controller.signal.aborted) setRemoteResults([]);
      } finally {
        if (!controller.signal.aborted) setRemoteLoading(false);
      }
    }, 200);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldSearchRemote, remoteTerm]);

  const pickRemote = async (item) => {
    if (pickingRemote) return;
    setPickingRemote(item.key);
    try {
      await onPickRemote(item);
      setIsOpen(false);
    } finally {
      setPickingRemote(null);
    }
  };

  const avatarChar = searchTerm ? searchTerm.charAt(0).toUpperCase() : "?";

  return (
    <div className="order-search flex items-center gap-3 relative" ref={wrapperRef}>
      <div className="order-avatar w-8 h-8 rounded-full bg-gray-300 text-white flex items-center justify-center font-bold text-base shrink-0 uppercase">
        {avatarChar}
      </div>
      <div className="flex-1 relative">
        {label && (
          <label className="text-[11px] text-gray-500 absolute -top-3 left-0">
            {label}
          </label>
        )}
        <input
          type="text"
          aria-label={label || placeholder}
          className="w-full border-b border-gray-300 outline-none pb-1 text-base bg-transparent focus:border-blue-500"
          placeholder={placeholder}
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setOffset(0);
            setLookupError(false);
            openDropdown();
            if (value) onChange("");
          }}
          onFocus={openDropdown}
        />
        {searchTerm && (
          <button
            onClick={() => {
              setSearchTerm("");
              setOffset(0);
              setLookupError(false);
              onChange("");
            }}
            aria-label={`Xóa lựa chọn ${label || placeholder}`}
            className="order-clear absolute right-0 top-0 text-gray-400 hover:text-gray-600 font-bold"
          >
            &times;
          </button>
        )}
        {isOpen && (
          <div className="order-options absolute top-full left-0 w-full mt-1 bg-white border shadow-lg rounded z-[100] max-h-60 overflow-y-auto">
            {loading ? (
              <div className="px-3 py-2 text-base text-gray-500 italic">
                Đang tải...
              </div>
            ) : hasLookupError ? (
              <button type="button" className="px-3 py-2 text-sm text-blue-600" onClick={() => setRetry((attempt) => attempt + 1)}>
                Không tải được danh sách. Thử lại
              </button>
            ) : filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => (
                <div
                  key={opt._id}
                  className="px-3 py-2 text-base hover:bg-gray-100 cursor-pointer"
                  onClick={() => {
                    setSearchTerm(opt.nameDisplay);
                    setOffset(0);
                    onPickLocal?.(opt);
                    onChange(opt._id);
                    setIsOpen(false);
                  }}
                >
                  {opt.nameDisplay}
                </div>
              ))
            ) : !remoteSearch || remoteTerm.length < 2 ? (
              <div className="px-3 py-2 text-base text-gray-500 italic">
                Không tìm thấy kết quả
              </div>
            ) : remoteLoading || remoteResults === null ? (
              <div className="px-3 py-2 text-base text-gray-500 italic">
                Không có sẵn, đang tìm bên {remoteLabel}...
              </div>
            ) : remoteResults.length === 0 ? (
              <div className="px-3 py-2 text-base text-gray-500 italic">
                Không tìm thấy, kể cả bên {remoteLabel}
              </div>
            ) : (
              <>
                <div className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase text-gray-400">
                  Từ {remoteLabel} — chọn để thêm
                </div>
                {remoteResults.map((item) => (
                  <div
                    key={item.key}
                    className={`px-3 py-2 text-base hover:bg-blue-50 cursor-pointer ${pickingRemote ? "opacity-60 pointer-events-none" : ""}`}
                    onClick={() => pickRemote(item)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{item.label}</span>
                      {pickingRemote === item.key ? (
                        <span className="text-[11px] text-blue-500">Đang thêm...</span>
                      ) : (
                        <span className="text-[11px] text-blue-500 shrink-0">{remoteLabel}</span>
                      )}
                    </div>
                    {item.sub && <div className="order-option-detail text-[12px] text-gray-400">{item.sub}</div>}
                  </div>
                ))}
              </>
            )}
            {lookup && currentMatches?.hasMore && !hasLookupError && (
              <button type="button" disabled={currentMatches.offset !== offset}
                className="w-full border-t px-3 py-2 text-sm text-blue-600 disabled:opacity-50"
                onClick={() => setOffset(currentMatches.rows.length)}>
                {currentMatches.offset === offset ? "Xem thêm" : "Đang tải..."}
              </button>
            )}
            {showAddNew && (
              <div
                onClick={() => {
                  setIsOpen(false);
                  if (onAddNew) onAddNew(searchTerm);
                }}
                className="px-3 py-2 border-t text-green-600 font-medium hover:bg-gray-50 cursor-pointer flex items-center gap-2"
              >
                <span>+</span> Thêm mới
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// Convert Date to local datetime string for date/time inputs (YYYY-MM-DDTHH:mm)
const toLocalDT = (date) => {
  if (!date) return "";
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const NOTE_FIELDS = [
  { name: "chiDinhBacSi", label: "Chỉ định của bác sĩ", tab: "Chỉ định BS", placeholder: "Nhập chỉ định bác sĩ..." },
  { name: "ghiChuChung", label: "Ghi chú", tab: "Ghi chú chung", placeholder: "Nhập ghi chú..." },
  { name: "ghiChuTaiChinh", label: "Ghi chú về tài chính", tab: "Tài chính", placeholder: "Nhập ghi chú tài chính..." },
  { name: "ghiChuSanXuat", label: "Ghi chú sản xuất", tab: "Sản xuất", placeholder: "Nhập ghi chú sản xuất..." },
];

function OrderNotes({ compact, formData, onChange }) {
  // Chỉ lưu tab đang xem. Nội dung cả bốn ô luôn lấy từ formData.
  const [activeTab, setActiveTab] = useState(0);
  const id = React.useId();

  const handleTabKey = (event) => {
    const next = {
      ArrowRight: (activeTab + 1) % NOTE_FIELDS.length,
      ArrowLeft: (activeTab + NOTE_FIELDS.length - 1) % NOTE_FIELDS.length,
      Home: 0,
      End: NOTE_FIELDS.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActiveTab(next);
    event.currentTarget.children[next].focus();
  };

  return (
    <div className={compact ? "order-notes" : "flex-1 flex flex-col min-w-0"}>
      {compact && (
        <div role="tablist" aria-label="Ghi chú đơn hàng" onKeyDown={handleTabKey}>
          {NOTE_FIELDS.map(({ name, tab }, index) => (
            <button
              key={name}
              type="button"
              role="tab"
              id={`${id}-tab-${name}`}
              aria-selected={activeTab === index}
              aria-controls={`${id}-panel-${name}`}
              tabIndex={activeTab === index ? 0 : -1}
              data-filled={Boolean(formData[name]?.trim())}
              onClick={() => setActiveTab(index)}
            >
              {tab}
            </button>
          ))}
        </div>
      )}
      {[0, 2].map((start) => (
        <div key={start} className={compact ? "contents" : `flex flex-col sm:flex-row border-gray-100 ${start === 0 ? "border-b" : ""}`}>
          {NOTE_FIELDS.slice(start, start + 2).map(({ name, label, placeholder }, column) => (
            <div
              key={name}
              id={`${id}-panel-${name}`}
              role={compact ? "tabpanel" : undefined}
              aria-labelledby={compact ? `${id}-tab-${name}` : undefined}
              hidden={compact && activeTab !== start + column}
              className={compact ? undefined : `flex-1 min-w-0 p-4 flex flex-col gap-1 ${column === 0 ? "border-b sm:border-b-0 sm:border-r border-gray-100 sm:flex-none sm:w-[calc((100%_+_clamp(350px,30cqw,500px)_-_350px)/2)]" : ""}`}
            >
              {!compact && <label className="text-base text-gray-400 font-medium uppercase tracking-wide">{label}</label>}
              <textarea
                name={name}
                aria-label={label}
                value={formData[name] || ""}
                onChange={onChange}
                rows={start === 0 ? 4 : 3}
                className="w-full min-h-20 md:min-h-36 outline-none text-base text-gray-700 bg-transparent placeholder-gray-300"
                placeholder={placeholder}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

const DonHangForm = ({ inDialog = false, active = true, refreshOrderList = false, onCreated }) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const desktop = useMediaQuery("(min-width: 768px)");
  const compactCreate = !isEditMode && !desktop;
  const timePickerSlots = {
    textField: {
      size: "small",
      variant: "standard",
      ...(!compactCreate && { inputProps: { style: { fontSize: "0.875rem", width: "6rem" } } }),
    },
  };
  const formDialogRef = useRef(null);
  useEffect(() => {
    if (inDialog && active) formDialogRef.current?.focus({ preventScroll: true });
  }, [inDialog, active]);

  // Current user for nhật ký
  const { user } = useSelector((state) => state.auth);
  const nguoiThuc = user?.HoTenNV || "Điều Phối";
  const canEditDeliveryTime = !isEditMode || hasExplicitPermission(user, ORDER_DELIVERY_TIME_PERMISSION);

  const [nhaKhoasList, setNhaKhoasList] = useState([]);
  const [allBacSi, setAllBacSi] = useState([]);
  const [allBenhNhan, setAllBenhNhan] = useState([]);
  const [sanPhamList, setSanPhamList] = useState([]);
  const [selectedNhaKhoaInfo, setSelectedNhaKhoaInfo] = useState(null);

  // Quick-add modal states
  const [yeuCauThuModal, setYeuCauThuModal] = useState({ open: false, spIndex: null });
  const [quickAddBacSi, setQuickAddBacSi] = useState({ open: false, loading: false, form: { hoVaTen: "", email: "", soDienThoai: "", tieuDe: "", moTa: "" } });
  const [quickAddBenhNhan, setQuickAddBenhNhan] = useState({ open: false, loading: false, form: { hoVaTen: "", soHoSo: "", gioiTinh: "", tinh: "", quanHuyen: "" } });

  const [isViewOnly, setIsViewOnly] = useState(false);
  const [isInvoiced, setIsInvoiced] = useState(false);
  const [isDelivered, setIsDelivered] = useState(false);
  const isInvoiceTimeOnly = isInvoiced && !isDelivered;
  const canSaveOrder = !isViewOnly || (isInvoiceTimeOnly && canEditDeliveryTime);
  // Khi ở chế độ sửa đơn, trang cần gọi API lấy dữ liệu đơn hàng trước khi hiển thị form
  const [isPageLoading, setIsPageLoading] = useState(isEditMode);
  const [isDirty, setIsDirty] = useState(false);
  const [showExitWarning, setShowExitWarning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [implantLoan, setImplantLoan] = useState(null);
  const [implantSelection, setImplantSelection] = useState([]);
  const [originalImplantIds, setOriginalImplantIds] = useState([]);
  const [implantDecision, setImplantDecision] = useState(null);
  const markDirty = (field) => {
    if (!isViewOnly || (isInvoiceTimeOnly && field === "henGiao" && canEditDeliveryTime)) {
      setIsDirty(true);
    }
  };

  const [isViTriModalOpen, setIsViTriModalOpen] = useState(false);
  const [editingSpIndex, setEditingSpIndex] = useState(null);
  const [isSanPhamModalOpen, setIsSanPhamModalOpen] = useState(false);
  const [sanPhamModalIndex, setSanPhamModalIndex] = useState(null);
  const [quickAddSanPhamName, setQuickAddSanPhamName] = useState("");
  const [viTriHamModal, setViTriHamModal] = useState({ open: false, index: null });
  const [donHangGocView, setDonHangGocView] = useState(null); // { _id } để xem detail panel đơn gốc

  // <-- THÊM MỚI: State quản lý Modal Chọn Đơn Cũ
  const [modalDonHangCuInfo, setModalDonHangCuInfo] = useState({
    isOpen: false,
    index: null,
    loaiDon: "",
  });

  // State cho Modal Phiếu Bảo Hành
  const [isPhieuBaoHanhModalOpen, setIsPhieuBaoHanhModalOpen] = useState(false);
  const [phieuBaoHanhList, setPhieuBaoHanhList] = useState([]);
  const [openPrintWarranty, setOpenPrintWarranty] = useState(false);
  const [selectedWarranty, setSelectedWarranty] = useState(null);
  const [isAddTodoOpen, setIsAddTodoOpen] = useState(false);
  const [tempGhiChuIds, setTempGhiChuIds] = useState([]);

  // Date picker anchor elements
  const [ngayNhanAnchor, setNgayNhanAnchor] = useState(null);
  const [yeuCauHoanThanhAnchor, setYeuCauHoanThanhAnchor] = useState(null);
  const [henGiaoAnchor, setHenGiaoAnchor] = useState(null);

  // Hẹn giao gốc khi tải đơn – dùng để phát hiện dời ngày hẹn về sau
  const originalHenGiaoRef = useRef("");
  const [lyDoHenLaiModal, setLyDoHenLaiModal] = useState({ open: false, value: "" });

  const [formData, setFormData] = useState({
    nhaKhoa: "",
    bacSi: "",
    benhNhan: "",
    ngayNhan: toLocalDT(new Date()),
    yeuCauHoanThanh: (() => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);
      return toLocalDT(tomorrow);
    })(),
    henGiao: (() => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);
      return toLocalDT(tomorrow);
    })(),
    danhSachSanPham: [
      {
        loaiDon: "Mới",
        sanPham: "",
        viTri: [],
        viTriText: "",
        soLuong: 0,
        mau: "",
        ghiChu: "",
        donGia: null,
        yeuCauThu: [],
      },
    ],
    danhSachPhuKien: [],
    chiDinhBacSi: "",
    ghiChuChung: "",
    ghiChuTaiChinh: "",
    ghiChuSanXuat: "",
  });

  const hasImplant = formData.danhSachSanPham.some(({ sanPham }) =>
    sanPhamList.find((product) => product._id === sanPham)?.laSanPhamImplant ?? originalImplantIds.includes(sanPham)
  );
  const reservedImplant = implantLoan?.items || [];

  const fetchSanPhamData = async () => {
    try {
      const res = await api.get("/sanpham");
      setSanPhamList(
        (res.data.data || res.data || []).map((sp) => ({
          ...sp,
          nameDisplay: sp.tenSanPham,
        }))
      );
    } catch (err) {
      console.log(err);
    }
  };

  // Gộp danh sách cũ + danh sách mới fetch về, loại trùng theo _id
  // (dùng để giữ lại các bản ghi đã "seed" tạm từ dữ liệu populate khi sửa đơn)
  const mergeById = (prev, incoming) => {
    const map = new Map(prev.map((x) => [x._id, x]));
    incoming.forEach((item) => map.set(item._id, item));
    return Array.from(map.values());
  };

  const legacyContactLists = useRef(new Map());
  const lookupNhaKhoa = useCallback((q, offset, signal) =>
    loadContactOptions("/nhakhoa", { q, offset }, signal, legacyContactLists.current), []);
  const clinicId = formData.nhaKhoa;
  const lookupBacSi = useCallback((q, offset, signal) =>
    loadContactOptions("/nguoilienhe", { nhaKhoa: clinicId, q, offset }, signal, legacyContactLists.current), [clinicId]);
  const lookupBenhNhan = useCallback((q, offset, signal) =>
    loadContactOptions("/benhnhan", { nhaKhoa: clinicId, q, offset }, signal, legacyContactLists.current), [clinicId]);

  // Nha khoa chỉ được thêm mới bên CRM: gõ tên không có sẵn thì tìm bên CRM,
  // chọn thì lab tạo nha khoa từ thông tin CRM rồi gán vào đơn.
  const timNhaKhoaBenCrm = async (term, signal) => {
    const res = await api.get("/nhakhoa/crm", { params: { q: term }, signal });
    return (res.data || []).map((kh) => ({
      key: kh.crmId,
      label: kh.ten,
      sub: [kh.giaiDoan, kh.diaChi, kh.tinh, kh.soDienThoai].filter(Boolean).join(" · "),
    }));
  };

  const chonNhaKhoaTuCrm = async (item) => {
    try {
      const res = await api.post("/nhakhoa/tu-crm", { crmId: item.key });
      const nk = { ...res.data, nameDisplay: res.data.tenGiaoDich || res.data.hoVaTen };
      setNhaKhoasList((prev) => mergeById(prev, [nk]));
      setFormData((f) => ({ ...f, nhaKhoa: nk._id, bacSi: "", benhNhan: "" }));
      toast.success(`Đã lấy nha khoa "${nk.nameDisplay}" từ CRM`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Không lấy được nha khoa từ CRM");
    }
  };

  useEffect(() => {
    fetchSanPhamData();
  }, []);

  const bacSiList = formData.nhaKhoa
    ? allBacSi.filter(
      (bs) => (bs.nhaKhoa?._id || bs.nhaKhoa) === formData.nhaKhoa
    )
    : [];
  const benhNhanList = formData.nhaKhoa
    ? allBenhNhan.filter(
      (bn) => (bn.nhaKhoa?._id || bn.nhaKhoa) === formData.nhaKhoa
    )
    : [];

  useEffect(() => {
    if (isEditMode) {
      api
        .get(`/donhang/${id}`)
        .then((res) => {
          const dh = res.data.data;
          const isDeliveredOrder = dh.trangThai === "Đã giao";
          setIsDelivered(isDeliveredOrder);
          setIsInvoiced(!!dh.daXuatHoaDon);
          setIsViewOnly(isDeliveredOrder || !!dh.daXuatHoaDon);

          // Seed tạm nha khoa/bác sĩ/bệnh nhân đang chọn từ dữ liệu populate sẵn có
          // của đơn hàng, để hiển thị đúng tên mà KHÔNG cần fetch cả danh sách lớn.
          // Danh sách đầy đủ (để tìm kiếm/đổi lựa chọn) vẫn sẽ chỉ fetch khi mở dropdown.
          if (dh.nhaKhoa && typeof dh.nhaKhoa === "object") {
            setNhaKhoasList((prev) =>
              mergeById(prev, [
                { ...dh.nhaKhoa, nameDisplay: dh.nhaKhoa.tenGiaoDich || dh.nhaKhoa.hoVaTen },
              ])
            );
          }
          if (dh.bacSi && typeof dh.bacSi === "object") {
            const nhaKhoaId = dh.nhaKhoa?._id || dh.nhaKhoa;
            setAllBacSi((prev) =>
              mergeById(prev, [
                {
                  ...dh.bacSi,
                  nhaKhoa: dh.bacSi.nhaKhoa ?? nhaKhoaId,
                  nameDisplay: dh.bacSi.hoVaTen,
                },
              ])
            );
          }
          if (dh.benhNhan && typeof dh.benhNhan === "object") {
            const nhaKhoaId = dh.nhaKhoa?._id || dh.nhaKhoa;
            setAllBenhNhan((prev) =>
              mergeById(prev, [
                {
                  ...dh.benhNhan,
                  nhaKhoa: dh.benhNhan.nhaKhoa ?? nhaKhoaId,
                  nameDisplay: dh.benhNhan.hoVaTen,
                },
              ])
            );
          }

          originalHenGiaoRef.current = dh.henGiao ? toLocalDT(dh.henGiao) : "";
          const { phuKienImplant, ...order } = dh;
          setImplantLoan(phuKienImplant || null);
          setImplantSelection(phuKienImplant?.items || []);
          setOriginalImplantIds((dh.danhSachSanPham || [])
            .filter(({ sanPham }) => sanPham?.laSanPhamImplant)
            .map(({ sanPham }) => sanPham._id));
          setFormData({
            ...order,
            nhaKhoa: dh.nhaKhoa?._id || dh.nhaKhoa,
            bacSi: dh.bacSi?._id || dh.bacSi,
            benhNhan: dh.benhNhan?._id || dh.benhNhan,
            ngayNhan: dh.ngayNhan ? toLocalDT(dh.ngayNhan) : "",
            yeuCauHoanThanh: dh.yeuCauHoanThanh ? toLocalDT(dh.yeuCauHoanThanh) : "",
            henGiao: dh.henGiao ? toLocalDT(dh.henGiao) : "",
            danhSachSanPham: (dh.danhSachSanPham || []).map((sp) => ({
              ...sp,
              sanPham: sp.sanPham?._id || sp.sanPham || "",
              donHangCu: sp.donHangCu?._id || sp.donHangCu || null,
              yeuCauThu: sp.yeuCauThu || [],
              viTriText: sp.viTriText || "",
            })),
          });
        })
        .catch(() => toast.error("Không thể tải thông tin đơn hàng"))
        .finally(() => setIsPageLoading(false));
    }
  }, [id, isEditMode]);

  // Fetch phiếu bảo hành
  useEffect(() => {
    if (isEditMode && id) {
      api
        .get(`/phieu-bao-hanh/don-hang/${id}`)
        .then((res) => {
          const warranty = res.data?.data || res.data;
          // Convert single warranty to array
          const warrantyArray = warranty ? (Array.isArray(warranty) ? warranty : [warranty]) : [];
          setPhieuBaoHanhList(warrantyArray);
        })
        .catch((err) => {
          console.error("Lỗi fetch phiếu bảo hành:", err);
          setPhieuBaoHanhList([]);
        });
    }
  }, [id, isEditMode]);

  useEffect(() => {
    if (formData.nhaKhoa) {
      setSelectedNhaKhoaInfo(
        nhaKhoasList.find((nk) => nk._id === formData.nhaKhoa)
      );
    } else {
      setSelectedNhaKhoaInfo(null);
    }
  }, [formData.nhaKhoa, nhaKhoasList]);

  // Keyboard shortcuts: F3 = Save, F4 = Print
  const openPrint = (type) => navigate(`/donhang/${id}/${type}`, {
    state: inDialog ? { orderFormPrint: true, keepOrderForm: true } : undefined,
  });

  useEffect(() => {
    if (!active) return;
    const handleKeyDown = (e) => {
      if (e.key === "F3") {
        e.preventDefault();
        if (canSaveOrder && !lyDoHenLaiOpenRef.current) handleSaveRef.current();
      } else if (e.key === "F4" && isEditMode) {
        e.preventDefault();
        openPrint("print");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isEditMode, id, active, inDialog, canSaveOrder]);

  const handleInputChange = (e) => {
    markDirty();
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // ===== QUICK-ADD HANDLERS =====
  const handleQuickAddBacSi = async () => {
    const { form } = quickAddBacSi;
    if (!form.hoVaTen) { toast.error("Vui lòng nhập tên bác sĩ"); return; }
    if (!formData.nhaKhoa) { toast.error("Vui lòng chọn nha khoa trước"); return; }
    setQuickAddBacSi(s => ({ ...s, loading: true }));
    try {
      const res = await api.post("/nguoilienhe", { ...form, nhaKhoa: formData.nhaKhoa });
      const newItem = { ...(res.data?.data || res.data), nameDisplay: (res.data?.data || res.data).hoVaTen };
      setAllBacSi(prev => [...prev, newItem]);
      setFormData(f => ({ ...f, bacSi: newItem._id }));
      setQuickAddBacSi({ open: false, loading: false, form: { hoVaTen: "", email: "", soDienThoai: "", tieuDe: "", moTa: "" } });
      toast.success("Đã thêm bác sĩ");
    } catch (err) { toast.error(err.response?.data?.message || "Lỗi thêm bác sĩ"); setQuickAddBacSi(s => ({ ...s, loading: false })); }
  };

  const handleQuickAddBenhNhan = async () => {
    const { form } = quickAddBenhNhan;
    if (!form.hoVaTen) { toast.error("Vui lòng nhập tên bệnh nhân"); return; }
    if (!formData.nhaKhoa) { toast.error("Vui lòng chọn nha khoa trước"); return; }
    setQuickAddBenhNhan(s => ({ ...s, loading: true }));
    try {
      const res = await api.post("/benhnhan", { ...form, nhaKhoa: formData.nhaKhoa });
      const newItem = { ...(res.data?.data || res.data), nameDisplay: (res.data?.data || res.data).hoVaTen };
      setAllBenhNhan(prev => [...prev, newItem]);
      setFormData(f => ({ ...f, benhNhan: newItem._id }));
      setQuickAddBenhNhan({ open: false, loading: false, form: { hoVaTen: "", soHoSo: "", gioiTinh: "", tinh: "", quanHuyen: "" } });
      toast.success("Đã thêm bệnh nhân");
    } catch (err) { toast.error(err.response?.data?.message || "Lỗi thêm bệnh nhân"); setQuickAddBenhNhan(s => ({ ...s, loading: false })); }
  };

  // <-- THÊM MỚI: Xử lý bật Modal khi chọn Hàng sửa/Làm lại
  const handleSanPhamChange = (index, field, value) => {
    // SearchInput gọi onChange("") khi người dùng bấm nút x hoặc bắt đầu gõ lại để tìm sản phẩm khác
    // (chỉ là thao tác xoá tạm ô tìm kiếm, chưa phải chọn sản phẩm mới) -> bỏ qua, không đụng tới formData,
    // để tránh xoá mất vị trí/số lượng/... trước khi người dùng thực sự chọn xong sản phẩm B.
    if (field === "sanPham" && !value) return;

    markDirty();
    const newDsSp = [...formData.danhSachSanPham];
    const oldRow = newDsSp[index]; // giữ lại dòng cũ để so sánh loaiTinh trước khi ghi đè
    // FIX: Clone object con để tránh mutate state trực tiếp
    newDsSp[index] = { ...oldRow, [field]: value };

    // Khi thực sự chọn 1 sản phẩm mới → chỉ reset các trường phụ thuộc nếu loaiTinh thay đổi.
    // Nếu sản phẩm mới cùng loaiTinh với sản phẩm cũ, giữ nguyên vị trí/số lượng/màu/ghi chú/yêu cầu thử.
    if (field === "sanPham") {
      const oldLoaiTinh = getLoaiTinh(oldRow.sanPham);
      const newLoaiTinh = getLoaiTinh(value);
      const sameLoaiTinh = Boolean(oldRow.sanPham) && oldLoaiTinh != null && oldLoaiTinh === newLoaiTinh
        && isMuaGium(oldRow.sanPham) === isMuaGium(value);

      if (!sameLoaiTinh) {
        newDsSp[index].viTri = [];
        newDsSp[index].viTriText = "";
        newDsSp[index].soLuong = 1;
        newDsSp[index].mau = "";
        newDsSp[index].ghiChu = "";
        newDsSp[index].yeuCauThu = [];
        newDsSp[index].donGia = null;
      }
      // else: cùng loaiTinh → giữ nguyên toàn bộ các trường khác
    }

    // Nếu đổi loại đơn sang Sửa/Bảo hành/Làm lại
    if (field === "loaiDon" && ["Hàng sửa", "Hàng làm lại", "Hàng bảo hành"].includes(value)) {
      if (!formData.benhNhan) {
        toast.error("Vui lòng chọn Bệnh nhân ở cột trái trước để hệ thống tìm đơn hàng cũ!");
        // Tự động trả UI về "Mới" một cách an toàn
        newDsSp[index].loaiDon = "Mới";
        setFormData({ ...formData, danhSachSanPham: newDsSp });
        return;
      }

      // Nếu đã có bệnh nhân -> Cập nhật state và bật Modal
      setFormData({ ...formData, danhSachSanPham: newDsSp });
      setModalDonHangCuInfo({ isOpen: true, index: index, loaiDon: value });
      return;
    }

    // Trường hợp cập nhật các field khác (sanPham, soLuong, mau, ghiChu...)
    setFormData({ ...formData, danhSachSanPham: newDsSp });
  };

  // <-- THÊM MỚI: Đắp dữ liệu từ đơn cũ sang dòng hiện tại
  const handleApplyOldOrder = (oldOrder) => {
    markDirty();
    const index = modalDonHangCuInfo.index;
    const newDsSp = [...formData.danhSachSanPham];
    const spCu = oldOrder.danhSachSanPham || [];

    // Lỡ đơn cũ lỗi không có sản phẩm nào thì đóng Modal luôn
    if (spCu.length === 0) {
      setModalDonHangCuInfo({ isOpen: false, index: null, loaiDon: "" });
      return;
    }

    // Map toàn bộ sản phẩm của đơn cũ thành mảng các dòng mới
    const mappedProducts = spCu.map(sp => ({
      loaiDon: modalDonHangCuInfo.loaiDon, // 🔥 ÉP CỨNG loại đơn (Sửa/Bảo hành/Làm lại) cho TẤT CẢ
      donHangCu: oldOrder._id,             // Map ID đơn hàng gốc cho TẤT CẢ
      sanPham: sp.sanPham?._id || sp.sanPham || "",
      viTri: sp.viTri || [],
      viTriText: sp.viTriText || "",
      soLuong: sp.soLuong || 1,
      mau: sp.mau || "",
      ghiChu: sp.ghiChu || "",
      donGia: sp.donGia ?? null,
    }));

    // XÓA dòng hiện tại (nơi user vừa bấm mở Modal) 
    // VÀ CHÈN toàn bộ mảng sản phẩm vừa map được vào đúng vị trí đó
    newDsSp.splice(index, 1, ...mappedProducts);

    setFormData({
      ...formData,
      danhSachSanPham: newDsSp,
      // Tự động copy ghi chú từ đơn gốc nếu hiện tại đang trống
      chiDinhBacSi: formData.chiDinhBacSi || oldOrder.chiDinhBacSi || "",
      ghiChuChung: formData.ghiChuChung || oldOrder.ghiChuChung || "",
      ghiChuTaiChinh: formData.ghiChuTaiChinh || oldOrder.ghiChuTaiChinh || "",
      ghiChuSanXuat: formData.ghiChuSanXuat || oldOrder.ghiChuSanXuat || "",
    });
    setModalDonHangCuInfo({ isOpen: false, index: null, loaiDon: "" });
  };

  const handleRemoveSanPham = (index) => {
    markDirty();
    const newDsSp = [...formData.danhSachSanPham];
    newDsSp.splice(index, 1);
    setFormData({ ...formData, danhSachSanPham: newDsSp });
  };

  const handleClose = () => {
    if (isDirty && canSaveOrder) {
      setShowExitWarning(true);
    } else {
      navigate(-1);
    }
  };

  const handleViewDonHangGoc = async (donHangCuId) => {
    const id = typeof donHangCuId === 'object' ? donHangCuId._id : donHangCuId;
    if (!id) return;
    try {
      const res = await api.get(`/donhang/${id}`);
      setDonHangGocView(res.data?.data || res.data);
    } catch {
      toast.error("Không thể tải đơn hàng gốc");
    }
  };

  const handleDateChange = (field, date, time) => {
    if (field === "henGiao" && (!canEditDeliveryTime || (isViewOnly && !isInvoiceTimeOnly))) return;
    markDirty(field);
    if (!date) { setFormData(f => ({ ...f, [field]: "" })); return; }
    setFormData(f => ({ ...f, [field]: `${date}T${time || "00:00"}` }));
  };

  const handleSaveViTri = (dataViTri) => {
    markDirty();
    const newDsSp = [...formData.danhSachSanPham];
    newDsSp[editingSpIndex] = { ...newDsSp[editingSpIndex], viTri: dataViTri };

    const loaiTinh = getLoaiTinh(newDsSp[editingSpIndex].sanPham);
    if (loaiTinh !== "Răng (không đếm)") {
      let totalTeeth = 0;
      dataViTri.forEach((item) => { totalTeeth += item.soRang.length; });
      if (totalTeeth > 32) totalTeeth = 32;
      if (totalTeeth === 0) totalTeeth = 1;
      newDsSp[editingSpIndex].soLuong = totalTeeth;
    }

    setFormData({ ...formData, danhSachSanPham: newDsSp });
    setIsViTriModalOpen(false);
  };

  const handleSave = () => {
    if (!canSaveOrder) return;
    if (isSubmitting || implantDecision) return;
    const errors = [];

    if (!formData.nhaKhoa) errors.push("Chưa chọn Nha Khoa");
    if (!formData.benhNhan) errors.push("Chưa chọn Bệnh Nhân");

    if (!formData.ngayNhan) {
      errors.push("Chưa nhập Ngày nhận");
    }
    if (!formData.henGiao) {
      errors.push("Chưa nhập Hẹn giao");
    } else if (formData.ngayNhan && new Date(formData.henGiao) < new Date(formData.ngayNhan)) {
      errors.push("Hẹn giao không được trước Ngày nhận");
    }
    if (
      formData.yeuCauHoanThanh &&
      formData.ngayNhan &&
      new Date(formData.yeuCauHoanThanh) < new Date(formData.ngayNhan)
    ) {
      errors.push("Y/c hoàn thành không được trước Ngày nhận");
    }
    if (
      formData.yeuCauHoanThanh &&
      formData.henGiao &&
      new Date(formData.henGiao) < new Date(formData.yeuCauHoanThanh)
    ) {
      errors.push("Hẹn giao không được trước Y/c hoàn thành");
    }

    if (formData.danhSachSanPham.length === 0) {
      errors.push("Chưa có sản phẩm nào trong đơn hàng");
    } else {
      formData.danhSachSanPham.forEach((sp, i) => {
        if (!sp.sanPham) errors.push(`Dòng ${i + 1}: Chưa chọn sản phẩm`);
        else if (isMuaGium(sp.sanPham)) {
          if (!(sp.ghiChu || "").trim()) errors.push(`Dòng ${i + 1}: Mua giùm nha khoa — nhập tên món hàng ở ô Ghi chú`);
          if (sp.donGia === null || sp.donGia === undefined || sp.donGia === "") errors.push(`Dòng ${i + 1}: Mua giùm nha khoa — chưa nhập đơn giá`);
        }
      });
    }

    if (errors.length > 0) {
      toast.error(errors[0], { duration: 4000 });
      return;
    }

    // Sửa đơn: dời ngày Hẹn giao về sau (so theo phần ngày) → bắt buộc nhập lý do
    const oldHenGiaoDate = (originalHenGiaoRef.current || "").split("T")[0];
    const newHenGiaoDate = (formData.henGiao || "").split("T")[0];
    if (isEditMode && oldHenGiaoDate && newHenGiaoDate > oldHenGiaoDate) {
      setLyDoHenLaiModal({ open: true, value: formData.lyDoHenLai || "" });
      return;
    }

    prepareSubmit();
  };

  const handleConfirmLyDoHenLai = () => {
    const lyDo = lyDoHenLaiModal.value.trim();
    if (!lyDo) {
      toast.error("Vui lòng nhập lý do hẹn lại");
      return;
    }
    setLyDoHenLaiModal({ open: false, value: "" });
    prepareSubmit({ lyDoHenLai: lyDo });
  };

  const implantVersion = () => ({
    id: implantLoan?.id ?? null,
    version: implantLoan?.version,
  });

  const prepareSubmit = (extraData = {}) => {
    if (!isInvoiceTimeOnly && originalImplantIds.length > 0 && !hasImplant && implantLoan) {
      setImplantDecision(extraData);
      return;
    }
    const changed = implantSelection.length !== reservedImplant.length ||
      implantSelection.some((item) => !reservedImplant.some((saved) =>
        saved.vatLieu === item.vatLieu && saved.soLuong === item.soLuong
      ));
    if (!isInvoiceTimeOnly && hasImplant && changed) {
      submitDonHang({
        ...extraData,
        phuKienImplant: {
          ...implantVersion(),
          items: implantSelection.map(({ vatLieu, soLuong }) => ({ vatLieu, soLuong })),
        },
      });
    } else {
      submitDonHang(extraData);
    }
  };

  const chooseImplantAction = (xuLy) => {
    const extraData = implantDecision;
    setImplantDecision(null);
    submitDonHang({ ...extraData, phuKienImplant: { ...implantVersion(), xuLy } });
  };

  const submitDonHang = (extraData = {}) => {
    if (isSubmitting) return;
    // Convert date strings to ISO format for backend; strip read-only nhật ký from payload
    const { nhatKyChinhSua: _nk, ...formBase } = formData;
    const dataToSend = isInvoiceTimeOnly
      ? {
          henGiao: formData.henGiao ? new Date(formData.henGiao).toISOString() : null,
          ...extraData,
          nhatKyLogEntry: { nguoiThuc, hanhDong: "Chỉnh sửa giờ hẹn giao" },
        }
      : {
          ...formBase,
          ...extraData,
          // Strip empty ObjectId fields to avoid Mongoose cast errors
          bacSi: formData.bacSi || undefined,
          ngayNhan: formData.ngayNhan ? new Date(formData.ngayNhan).toISOString() : null,
          yeuCauHoanThanh: formData.yeuCauHoanThanh ? new Date(formData.yeuCauHoanThanh).toISOString() : null,
          henGiao: formData.henGiao ? new Date(formData.henGiao).toISOString() : null,
          // Nhật ký: create adds initial entry; update appends a new entry
          ...(isEditMode
            ? { nhatKyLogEntry: { nguoiThuc: nguoiThuc, hanhDong: "Chỉnh sửa đơn hàng" } }
            : { nguoiThucDuyet: nguoiThuc }),
          ...(!isEditMode && tempGhiChuIds.length > 0 ? { ghiChuIds: tempGhiChuIds } : {}),
        };

    setIsSubmitting(true);
    const action = isEditMode
      ? updateDonHang({ id, data: dataToSend, refreshList: refreshOrderList })
      : createDonHang(dataToSend);
    const promise = dispatch(action).unwrap();
    toast.promise(promise, {
      loading: isEditMode ? "Đang lưu thay đổi..." : "Đang tạo đơn hàng...",
      success: (result) =>
        isEditMode
          ? `Cập nhật đơn hàng thành công!`
          : `Tạo đơn hàng thành công! Mã: ${result?.maDonHang || ""}`,
      error: (err) =>
        typeof err === "string"
          ? err
          : isEditMode
            ? "Cập nhật thất bại"
            : "Tạo đơn hàng thất bại",
    });
    promise.then((result) => {
      if (refreshOrderList && result?._id) {
        dispatch(refreshSavedOrderInList({ id: result._id, created: !isEditMode })).unwrap()
          .catch(() => toast.error("Đã lưu đơn hàng nhưng chưa cập nhật được danh sách."));
      }
      if (!isEditMode && result?._id) {
        onCreated(result._id);
      } else {
        navigate(-1);
      }
    }).catch(() => { }).finally(() => { setIsSubmitting(false); });
  };

  const handleSaveRef = useRef(null);
  handleSaveRef.current = handleSave;
  const lyDoHenLaiOpenRef = useRef(false);
  lyDoHenLaiOpenRef.current = lyDoHenLaiModal.open;

  const getLoaiTinh = (sanPhamId) => {
    if (!sanPhamId) return null;
    const sp = sanPhamList.find((s) => s._id === sanPhamId);
    return sp?.loaiTinh || null;
  };

  // Sản phẩm đại diện "Mua giùm nha khoa": nhập tay đơn giá, ghi chú = tên món hàng
  const isMuaGium = (sanPhamId) => {
    if (!sanPhamId) return false;
    const sp = sanPhamList.find((s) => s._id === sanPhamId);
    return sp?.nhomSanPham === NHOM_MUA_GIUM;
  };

  const formatDonGiaInput = (value) =>
    value === null || value === undefined || value === "" ? "" : Number(value).toLocaleString("vi-VN");

  const parseDonGiaInput = (raw) => {
    const digits = String(raw || "").replace(/\D/g, "");
    return digits === "" ? null : Number(digits);
  };

  const renderViTriText = (spRow) => {
    if (spRow?.viTriText) return spRow.viTriText;
    const viTriArr = spRow?.viTri;
    if (!viTriArr || viTriArr.length === 0) return "";
    return viTriArr
      .map((v) =>
        v.kieu === "Rời"
          ? v.soRang.join(", ")
          : `${v.soRang[0]}->${v.soRang[v.soRang.length - 1]}`
      )
      .join("; ");
  };
  // Filter only valid warranties for print button
  const validWarranties = (phieuBaoHanhList || []).filter(
    (pbh) => pbh && pbh.danhSachBaoHanh && Array.isArray(pbh.danhSachBaoHanh) && pbh.danhSachBaoHanh.length > 0
  );
  return (
    <div
      ref={formDialogRef}
      tabIndex={inDialog ? -1 : undefined}
      role={inDialog ? "dialog" : undefined}
      aria-modal={inDialog || undefined}
      aria-label={inDialog ? (isEditMode ? "Sửa đơn hàng" : "Tạo đơn hàng") : undefined}
      hidden={!active}
      className={`fixed inset-0 z-[1299] bg-white flex-col w-full h-full overflow-hidden ${active ? "flex" : "hidden"} ${compactCreate ? "order-mobile" : ""}`}
    >
      {/* Top bar */}
      <div className="order-header h-10 bg-[#00a8ff] flex justify-between items-center px-4 shrink-0">
        <span className="text-white font-medium text-base flex items-center gap-2">
          {compactCreate && <FileText aria-hidden="true" size={19} />}
          {isInvoiceTimeOnly
            ? "Chỉnh sửa giờ hẹn giao (đã xuất hóa đơn)"
            : isViewOnly
              ? "Xem đơn hàng (chỉ đọc)"
              : isEditMode
                ? "Chỉnh sửa đơn hàng"
                : "Tạo đơn hàng mới"}
          {formData.maDonHang && (
            <span className="bg-white/20 text-white text-base font-bold px-2 py-0.5 rounded">
              {formData.maDonHang}
            </span>
          )}
        </span>
        <button
          onClick={handleClose}
          aria-label="Đóng đơn hàng"
          className="text-white text-2xl font-bold leading-none hover:text-gray-200 transition"
        >
          &times;
        </button>
      </div>

      {/* Body: main form */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {isPageLoading ? (
          <LoadingSpinner label="Đang tải thông tin đơn hàng..." />
        ) : (
          <>
            {/* Main form (scrollable) */}
            <div
              className="order-body flex-1 overflow-y-auto pb-4"
              style={isInvoiceTimeOnly ? { pointerEvents: "none" } : undefined}
            >
              <div className="w-full flex flex-col">
                {/* Section 1: Customer info + clinic info + dates */}
                <div className={compactCreate ? "order-info" : "flex flex-col sm:flex-row gap-0 w-full border-b border-gray-200"}>
                  <div className={compactCreate ? "order-contacts" : "w-full sm:w-[30%] p-4 flex flex-col gap-6 border-b sm:border-b-0"}>
                    <SearchInput
                      label={compactCreate ? "Tên nha khoa" : "Nha khoa"}
                      placeholder={compactCreate ? "Tìm nha khoa..." : undefined}
                      options={nhaKhoasList}
                      value={formData.nhaKhoa}
                      onChange={(val) => {
                        setFormData({
                          ...formData,
                          nhaKhoa: val,
                          bacSi: "",
                          benhNhan: "",
                        });
                      }}
                      lookup={lookupNhaKhoa}
                      lookupEnabled={active}
                      onPickLocal={(item) => setNhaKhoasList((prev) => mergeById(prev, [item]))}
                      remoteSearch={timNhaKhoaBenCrm}
                      onPickRemote={chonNhaKhoaTuCrm}
                      remoteLabel="CRM"
                    />
                    <SearchInput
                      key={`doctor-${clinicId}`}
                      label="Bác sĩ"
                      placeholder={compactCreate ? "Chọn / nhập BS..." : undefined}
                      options={bacSiList}
                      value={formData.bacSi}
                      onChange={(val) => setFormData({ ...formData, bacSi: val })}
                      showAddNew={true}
                      onAddNew={(term) => setQuickAddBacSi(s => ({ ...s, open: true, form: { ...s.form, hoVaTen: term || "" } }))}
                      lookup={lookupBacSi}
                      searchLoadedOptions
                      lookupEnabled={active && Boolean(clinicId)}
                      onPickLocal={(item) => setAllBacSi((prev) => mergeById(prev, [item]))}
                    />
                    <SearchInput
                      key={`patient-${clinicId}`}
                      label="Bệnh nhân"
                      placeholder={compactCreate ? "Tên bệnh nhân..." : undefined}
                      options={benhNhanList}
                      value={formData.benhNhan}
                      onChange={(val) =>
                        setFormData({ ...formData, benhNhan: val })
                      }
                      showAddNew={true}
                      onAddNew={(term) => setQuickAddBenhNhan(s => ({ ...s, open: true, form: { ...s.form, hoVaTen: term || "" } }))}
                      lookup={lookupBenhNhan}
                      lookupEnabled={active && Boolean(clinicId)}
                      onPickLocal={(item) => setAllBenhNhan((prev) => mergeById(prev, [item]))}
                    />
                  </div>
                  {!compactCreate && (
                    <div className="w-full sm:w-[40%] p-4 flex flex-col gap-2">
                      <div className="bg-[#d7f3ff] w-full h-full p-3 rounded-xl">
                        <div>
                          <span className="text-gray-600">Tên nha khoa:</span>
                          <span className="font-bold text-gray-800 ml-1">
                            {selectedNhaKhoaInfo?.nameDisplay || ""}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600">Địa chỉ:</span>
                          <span className="font-bold text-gray-800 ml-1">
                            {selectedNhaKhoaInfo?.diaChiCuThe || ""}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600">Điện thoại:</span>
                          <span className="font-bold text-gray-800 ml-1">
                            {selectedNhaKhoaInfo?.soDienThoai || ""}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600">Mô tả:</span>
                          <span className="font-bold text-gray-800 ml-1">
                            {selectedNhaKhoaInfo?.moTa || ""}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className={compactCreate ? "order-dates" : "w-full sm:w-[30%] p-4 flex flex-col gap-4 border-t sm:border-t-0"}>
                    {/* Ngày nhận */}
                    <div className="flex items-center gap-2">
                      <label className="text-gray-500 inline-block w-32">{compactCreate ? "Ngày nhận" : "Ngày nhận:"}</label>
                      <button
                        type="button"
                        onClick={(e) => setNgayNhanAnchor(e.currentTarget)}
                        aria-label={`Ngày nhận ${dayjs(formData.ngayNhan).format("DD/MM/YYYY")}`}
                        className="border-b border-gray-400 px-1 py-1 min-w-[90px] text-left hover:border-blue-500 transition-colors"
                      >
                        {formData.ngayNhan?.split("T")[0]
                          ? dayjs(formData.ngayNhan.split("T")[0]).format(compactCreate ? "DD/MM" : "DD/MM/YYYY")
                          : "--/--/----"}
                      </button>
                      <CustomDateRangePicker
                        open={Boolean(ngayNhanAnchor)}
                        anchorEl={ngayNhanAnchor}
                        onClose={() => setNgayNhanAnchor(null)}
                        initialDates={{ start: formData.ngayNhan?.split("T")[0] || "", end: "" }}
                        onApply={(dates) => {
                          if (dates.start) handleDateChange("ngayNhan", dates.start, formData.ngayNhan?.split("T")[1] || "00:00");
                          setNgayNhanAnchor(null);
                        }}
                      />
                      <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <TimePicker
                          ampm={false}
                          value={formData.ngayNhan?.split("T")[1] ? dayjs(`2000-01-01T${formData.ngayNhan.split("T")[1]}`) : null}
                          onChange={val => handleDateChange("ngayNhan", formData.ngayNhan?.split("T")[0] || "", val ? val.format("HH:mm") : "00:00")}
                          slotProps={timePickerSlots}
                        />
                      </LocalizationProvider>
                    </div>
                    {/* Y/c hoàn thành */}
                    <div className="flex items-center gap-2">
                      <label className="text-gray-500 inline-block w-32">{compactCreate ? "Y/c hoàn thành" : "Y/c hoàn thành:"}</label>
                      <button
                        type="button"
                        onClick={(e) => setYeuCauHoanThanhAnchor(e.currentTarget)}
                        aria-label={`Y/c hoàn thành ${dayjs(formData.yeuCauHoanThanh).format("DD/MM/YYYY")}`}
                        className="border-b border-gray-400 px-1 py-1 min-w-[90px] text-left hover:border-blue-500 transition-colors"
                      >
                        {formData.yeuCauHoanThanh?.split("T")[0]
                          ? dayjs(formData.yeuCauHoanThanh.split("T")[0]).format(compactCreate ? "DD/MM" : "DD/MM/YYYY")
                          : "--/--/----"}
                      </button>
                      <CustomDateRangePicker
                        open={Boolean(yeuCauHoanThanhAnchor)}
                        anchorEl={yeuCauHoanThanhAnchor}
                        onClose={() => setYeuCauHoanThanhAnchor(null)}
                        initialDates={{ start: formData.yeuCauHoanThanh?.split("T")[0] || "", end: "" }}
                        onApply={(dates) => {
                          if (dates.start) handleDateChange("yeuCauHoanThanh", dates.start, formData.yeuCauHoanThanh?.split("T")[1] || "00:00");
                          setYeuCauHoanThanhAnchor(null);
                        }}
                      />
                      <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <TimePicker
                          ampm={false}
                          value={formData.yeuCauHoanThanh?.split("T")[1] ? dayjs(`2000-01-01T${formData.yeuCauHoanThanh.split("T")[1]}`) : null}
                          onChange={val => handleDateChange("yeuCauHoanThanh", formData.yeuCauHoanThanh?.split("T")[0] || "", val ? val.format("HH:mm") : "00:00")}
                          slotProps={timePickerSlots}
                        />
                      </LocalizationProvider>
                    </div>
                    {/* Hẹn giao */}
                    <div
                      className="flex items-center gap-2"
                      data-delivery-time-controls
                      style={isInvoiceTimeOnly ? { pointerEvents: "auto" } : undefined}
                    >
                      <label className="text-gray-500 inline-block w-32">{compactCreate ? "Hẹn giao" : "Hẹn giao:"}</label>
                      <button
                        type="button"
                        onClick={(e) => setHenGiaoAnchor(e.currentTarget)}
                        aria-label={`Hẹn giao ${dayjs(formData.henGiao).format("DD/MM/YYYY")}`}
                        disabled={!canEditDeliveryTime || (isViewOnly && !isInvoiceTimeOnly)}
                        className="border-b border-gray-400 px-1 py-1 min-w-[90px] text-left hover:border-blue-500 transition-colors"
                      >
                        {formData.henGiao?.split("T")[0]
                          ? dayjs(formData.henGiao.split("T")[0]).format(compactCreate ? "DD/MM" : "DD/MM/YYYY")
                          : "--/--/----"}
                      </button>
                      <CustomDateRangePicker
                        open={Boolean(henGiaoAnchor)}
                        anchorEl={henGiaoAnchor}
                        onClose={() => setHenGiaoAnchor(null)}
                        initialDates={{ start: formData.henGiao?.split("T")[0] || "", end: "" }}
                        onApply={(dates) => {
                          if (dates.start) handleDateChange("henGiao", dates.start, formData.henGiao?.split("T")[1] || "00:00");
                          setHenGiaoAnchor(null);
                        }}
                      />
                      <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <TimePicker
                          ampm={false}
                          disabled={!canEditDeliveryTime || (isViewOnly && !isInvoiceTimeOnly)}
                          value={formData.henGiao?.split("T")[1] ? dayjs(`2000-01-01T${formData.henGiao.split("T")[1]}`) : null}
                          onChange={val => handleDateChange("henGiao", formData.henGiao?.split("T")[0] || "", val ? val.format("HH:mm") : "00:00")}
                          slotProps={timePickerSlots}
                        />
                      </LocalizationProvider>
                    </div>
                  </div>
                </div>

                {/* Section 2: Products table */}
                <div className={compactCreate ? "order-products" : "w-full bg-white shadow-sm border-t border-b border-gray-200"}>

                  {/* ── Desktop table (md+) ── */}
                  <div className="hidden md:block">
                    <table className="w-full min-w-[600px] text-base text-left">
                      <thead className="bg-[#f0f9ff] text-gray-600 border-b">
                        <tr>
                          <th className="p-3 w-32 font-medium">Loại</th>
                          <th className="p-3 w-[30%] font-medium">Sản phẩm</th>
                          <th className="p-3 w-52 font-medium">
                            {formData.danhSachSanPham.some((sp) => isMuaGium(sp.sanPham)) ? "Vị trí / Đơn giá" : "Vị trí"}
                          </th>
                          <th className="p-3 w-52 text-center font-medium">
                            Số lượng
                          </th>
                          <th className="p-3 w-52 font-medium">Màu</th>
                          <th className="p-3 font-medium">Ghi chú</th>
                          <th className="p-3 w-32 text-center font-medium">Yêu cầu thử</th>
                          <th className="p-3 w-12 text-center"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {formData.danhSachSanPham.map((sp, index) => (
                          <React.Fragment key={index}>
                            <tr className="border-b bg-[#e1f5fe]">
                              <td className="p-2">
                                <select
                                  value={sp.loaiDon}
                                  onChange={(e) =>
                                    handleSanPhamChange(
                                      index,
                                      "loaiDon",
                                      e.target.value
                                    )
                                  }
                                  className="w-full border-b border-blue-200 p-1 outline-none bg-transparent"
                                >
                                  <option value="Mới">Mới</option>
                                  <option value="Hàng sửa">Hàng sửa</option>
                                  <option value="Hàng làm lại">Hàng làm lại</option>
                                  <option value="Hàng bảo hành">Hàng bảo hành</option>
                                </select>
                                {["Hàng sửa", "Hàng làm lại", "Hàng bảo hành"].includes(sp.loaiDon) && sp.donHangCu && (
                                  <button
                                    type="button"
                                    onClick={() => handleViewDonHangGoc(sp.donHangCu)}
                                    className="text-base text-blue-600 px-3 py-1 underline"
                                  >
                                    Xem đh gốc
                                  </button>
                                )}
                              </td>
                              <td className="p-2 align-top pt-3">
                                <SearchInput
                                  placeholder="Tìm sản phẩm..."
                                  options={sanPhamList}
                                  value={sp.sanPham}
                                  onChange={(val) =>
                                    handleSanPhamChange(index, "sanPham", val)
                                  }
                                  showAddNew={true}
                                  onAddNew={(term) => {
                                    setSanPhamModalIndex(index);
                                    setQuickAddSanPhamName(term || "");
                                    setIsSanPhamModalOpen(true);
                                  }}
                                />
                              </td>
                              <td className="p-2">
                                {(() => {
                                  if (isMuaGium(sp.sanPham)) {
                                    return (
                                      <div className="flex items-center gap-1">
                                        <input
                                          type="text"
                                          inputMode="numeric"
                                          value={formatDonGiaInput(sp.donGia)}
                                          onFocus={(e) => e.target.select()}
                                          onChange={(e) => handleSanPhamChange(index, "donGia", parseDonGiaInput(e.target.value))}
                                          placeholder="Đơn giá..."
                                          className="w-full border-b border-blue-200 p-1 outline-none bg-transparent text-right font-semibold text-gray-700"
                                        />
                                        <span className="text-gray-500">đ</span>
                                      </div>
                                    );
                                  }
                                  const loaiTinh = getLoaiTinh(sp.sanPham);
                                  if (loaiTinh === "Bán hàm" || loaiTinh === "Hàm") {
                                    return (
                                      <div
                                        onClick={() => setViTriHamModal({ open: true, index })}
                                        className="w-full border-b border-blue-200 p-1 bg-transparent cursor-pointer text-blue-600 hover:text-blue-800 min-h-[30px] flex items-center"
                                      >
                                        {sp.viTriText || (
                                          <span className="text-blue-400 italic font-medium">Chọn vị trí...</span>
                                        )}
                                      </div>
                                    );
                                  }
                                  if (loaiTinh === "Khác") {
                                    return (
                                      <input
                                        type="text"
                                        value={sp.viTriText || ""}
                                        onChange={(e) => handleSanPhamChange(index, "viTriText", e.target.value)}
                                        placeholder="Nhập vị trí..."
                                        className="w-full border-b border-blue-200 p-1 outline-none bg-transparent text-base"
                                      />
                                    );
                                  }
                                  return (
                                    <div
                                      onClick={() => {
                                        setEditingSpIndex(index);
                                        setIsViTriModalOpen(true);
                                      }}
                                      className="w-full border-b border-blue-200 p-1 bg-transparent cursor-pointer text-blue-600 hover:text-blue-800 min-h-[30px] flex items-center"
                                    >
                                      {renderViTriText(sp) || (
                                        <span className="text-blue-400 italic font-medium">
                                          Chọn răng...
                                        </span>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>
                              <td className="p-2">
                                <input
                                  type="number"
                                  min="0"
                                  value={sp.soLuong}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) =>
                                    handleSanPhamChange(index, "soLuong", parseInt(e.target.value))
                                  }
                                  className="w-full border-b border-blue-200 p-1 outline-none bg-transparent text-center font-bold text-gray-700"
                                />
                              </td>
                              <td className="p-2">
                                {isMuaGium(sp.sanPham) ? (
                                  <span className="block text-center text-gray-400">—</span>
                                ) : (
                                  <input
                                    type="text"
                                    value={sp.mau}
                                    onChange={(e) =>
                                      handleSanPhamChange(index, "mau", e.target.value)
                                    }
                                    className="w-full border-b border-blue-200 p-1 outline-none bg-transparent"
                                  />
                                )}
                              </td>
                              <td className="p-2">
                                <input
                                  type="text"
                                  value={sp.ghiChu}
                                  onChange={(e) =>
                                    handleSanPhamChange(index, "ghiChu", e.target.value)
                                  }
                                  placeholder={isMuaGium(sp.sanPham) ? "Tên món hàng (bắt buộc)..." : ""}
                                  className={`w-full border-b p-1 outline-none bg-transparent ${isMuaGium(sp.sanPham) && !(sp.ghiChu || "").trim() ? "border-orange-400" : "border-blue-200"}`}
                                />
                              </td>
                              <td className="p-2 text-center">
                                {isMuaGium(sp.sanPham) ? (
                                  <span className="text-gray-400">—</span>
                                ) : (
                                <button
                                  type="button"
                                  onClick={() => setYeuCauThuModal({ open: true, spIndex: index })}
                                  className={`text-base rounded px-2 py-1 whitespace-nowrap transition font-medium border ${(sp.yeuCauThu || []).length > 0
                                    ? "bg-blue-500 text-white border-blue-500 hover:bg-blue-600"
                                    : "bg-white text-blue-500 border-blue-300 hover:bg-blue-50"
                                    }`}
                                >
                                  {(sp.yeuCauThu || []).length > 0
                                    ? `Yêu cầu thử (${sp.yeuCauThu.length})`
                                    : "Yêu cầu thử"}
                                </button>
                                )}
                              </td>
                              <td className="p-2 text-center">
                                <button
                                  onClick={() => handleRemoveSanPham(index)}
                                  className="text-gray-400 hover:text-red-500 transition"
                                >
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    strokeWidth={2}
                                    stroke="currentColor"
                                    className="w-5 h-5 mx-auto"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
                                    />
                                  </svg>
                                </button>
                              </td>
                            </tr>
                          </React.Fragment>
                        ))}
                        <tr>
                          <td colSpan="8" className="p-0 bg-[#f0f9ff]">
                            <button
                              onClick={() => {
                                markDirty();
                                setFormData({
                                  ...formData,
                                  danhSachSanPham: [
                                    ...formData.danhSachSanPham,
                                    {
                                      loaiDon: "Mới",
                                      sanPham: "",
                                      viTri: [],
                                      viTriText: "",
                                      soLuong: 1,
                                      mau: "",
                                      ghiChu: "",
                                      donGia: null,
                                      yeuCauThu: [],
                                    },
                                  ],
                                });
                              }}
                              className="w-full py-4 px-6 text-green-600 font-bold hover:bg-blue-100 cursor-pointer flex items-center justify-start gap-2 transition"
                            >
                              <span className="text-3xl leading-none font-black">+</span>
                              <span className="text-base mt-1">Thêm sản phẩm</span>
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* ── Mobile card layout (< md) ── */}
                  <div className="block md:hidden" role="group" aria-label="Sản phẩm">
                    {formData.danhSachSanPham.map((sp, index) => (
                      <div key={index} className={compactCreate ? "order-product" : "border-b border-blue-100 bg-[#e1f5fe] p-3 space-y-2"}>
                        {/* Card header */}
                        <div className={compactCreate ? "order-product-heading" : "flex flex-wrap items-center justify-between gap-y-2"}>
                          <span className="text-base font-semibold text-blue-700 uppercase tracking-wide">
                            Sản phẩm #{index + 1}
                          </span>
                          <button
                            aria-label={`Xóa sản phẩm #${index + 1}`}
                            onClick={() => handleRemoveSanPham(index)}
                            className="text-gray-400 hover:text-red-500 transition"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                              strokeWidth={2}
                              stroke="currentColor"
                              className="w-5 h-5"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
                              />
                            </svg>
                          </button>
                          {/* Loại */}
                          <div className={compactCreate ? "order-type" : "w-full"}>
                            <label className="block text-base text-gray-500 mb-1">Loại</label>
                            <select
                              aria-label="Loại"
                              value={sp.loaiDon}
                              onChange={(e) => handleSanPhamChange(index, "loaiDon", e.target.value)}
                              className="w-full border border-blue-200 rounded p-2 text-base outline-none bg-white"
                            >
                              <option value="Mới">Mới</option>
                              <option value="Hàng sửa">Hàng sửa</option>
                              <option value="Hàng làm lại">Hàng làm lại</option>
                              <option value="Hàng bảo hành">Hàng bảo hành</option>
                            </select>
                            {["Hàng sửa", "Hàng làm lại", "Hàng bảo hành"].includes(sp.loaiDon) && sp.donHangCu && (
                              <button
                                type="button"
                                onClick={() => handleViewDonHangGoc(sp.donHangCu)}
                                className="text-base text-blue-600 underline mt-1"
                              >
                                Xem đh gốc
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Sản phẩm */}
                        <div className={compactCreate ? "order-product-name" : undefined}>
                          <label className="block text-base text-gray-500 mb-1">Sản phẩm</label>
                          <SearchInput
                            placeholder="Tìm sản phẩm..."
                            options={sanPhamList}
                            value={sp.sanPham}
                            onChange={(val) => handleSanPhamChange(index, "sanPham", val)}
                            showAddNew={true}
                            onAddNew={(term) => {
                              setSanPhamModalIndex(index);
                              setQuickAddSanPhamName(term || "");
                              setIsSanPhamModalOpen(true);
                            }}
                          />
                        </div>

                        {/* Vị trí (hoặc Đơn giá nếu Mua giùm nha khoa) */}
                        <div className={compactCreate ? (isMuaGium(sp.sanPham) ? "order-unit-price" : "order-position") : undefined}>
                          <label className="block text-base text-gray-500 mb-1">
                            {isMuaGium(sp.sanPham) ? "Đơn giá" : "Vị trí"}
                          </label>
                          {(() => {
                            if (isMuaGium(sp.sanPham)) {
                              return (
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    aria-label="Đơn giá"
                                    value={formatDonGiaInput(sp.donGia)}
                                    onFocus={(e) => e.target.select()}
                                    onChange={(e) => handleSanPhamChange(index, "donGia", parseDonGiaInput(e.target.value))}
                                    placeholder="Nhập đơn giá..."
                                    className="w-full border border-blue-200 rounded p-2 outline-none bg-white text-right font-semibold text-gray-700 text-base"
                                  />
                                  <span className="text-gray-500">đ</span>
                                </div>
                              );
                            }
                            const loaiTinh = getLoaiTinh(sp.sanPham);
                            if (loaiTinh === "Bán hàm" || loaiTinh === "Hàm") {
                              return (
                                <div
                                  onClick={() => setViTriHamModal({ open: true, index })}
                                  className="w-full border border-blue-200 rounded p-2 bg-white cursor-pointer text-blue-600 hover:text-blue-800 min-h-[38px] flex items-center text-base"
                                >
                                  {sp.viTriText || (
                                    <span className="text-blue-400 italic">Chọn vị trí...</span>
                                  )}
                                </div>
                              );
                            }
                            if (loaiTinh === "Khác") {
                              return (
                                <input
                                  type="text"
                                  aria-label="Vị trí"
                                  value={sp.viTriText || ""}
                                  onChange={(e) => handleSanPhamChange(index, "viTriText", e.target.value)}
                                  placeholder="Nhập vị trí..."
                                  className="w-full border border-blue-200 rounded p-2 outline-none bg-white text-base"
                                />
                              );
                            }
                            return (
                              <div
                                onClick={() => {
                                  setEditingSpIndex(index);
                                  setIsViTriModalOpen(true);
                                }}
                                className="w-full border border-blue-200 rounded p-2 bg-white cursor-pointer text-blue-600 hover:text-blue-800 min-h-[38px] flex items-center text-base"
                              >
                                {renderViTriText(sp) || (
                                  <span className="text-blue-400 italic">Chọn răng...</span>
                                )}
                              </div>
                            );
                          })()}
                        </div>

                        {/* Số lượng + Màu */}
                        <div className={compactCreate ? "contents" : "grid grid-cols-2 gap-2"}>
                          <div>
                            <label className="block text-base text-gray-500 mb-1">Số lượng</label>
                            <input
                              type="number"
                              aria-label="Số lượng"
                              min="0"
                              value={sp.soLuong}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) =>
                                handleSanPhamChange(index, "soLuong", parseInt(e.target.value))
                              }
                              className="w-full border border-blue-200 rounded p-2 outline-none bg-white text-center font-bold text-gray-700 text-base"
                            />
                          </div>
                          {!isMuaGium(sp.sanPham) && (
                          <div>
                            <label className="block text-base text-gray-500 mb-1">Màu</label>
                            <input
                              type="text"
                              aria-label="Màu"
                              placeholder={compactCreate ? "Màu" : undefined}
                              value={sp.mau}
                              onChange={(e) => handleSanPhamChange(index, "mau", e.target.value)}
                              className="w-full border border-blue-200 rounded p-2 outline-none bg-white text-base"
                            />
                          </div>
                          )}
                        </div>

                        {/* Ghi chú (Mua giùm nha khoa: tên món hàng) */}
                        <div className={compactCreate ? "order-product-note" : undefined}>
                          <label className="block text-base text-gray-500 mb-1">
                            {isMuaGium(sp.sanPham) ? "Ghi chú (tên món hàng) *" : "Ghi chú"}
                          </label>
                          <input
                            type="text"
                            aria-label={isMuaGium(sp.sanPham) ? "Ghi chú (tên món hàng)" : "Ghi chú sản phẩm"}
                            value={sp.ghiChu}
                            onChange={(e) => handleSanPhamChange(index, "ghiChu", e.target.value)}
                            placeholder={isMuaGium(sp.sanPham) ? "Tên món hàng..." : compactCreate ? "Ghi chú riêng cho sản phẩm..." : ""}
                            className={`w-full border rounded p-2 outline-none bg-white text-base ${isMuaGium(sp.sanPham) && !(sp.ghiChu || "").trim() ? "border-orange-400" : "border-blue-200"}`}
                          />
                        </div>

                        {/* Yêu cầu thử */}
                        {!isMuaGium(sp.sanPham) && (
                        <div className={compactCreate ? "order-try" : undefined}>
                          <button
                            type="button"
                            aria-label="Yêu cầu thử"
                            onClick={() => setYeuCauThuModal({ open: true, spIndex: index })}
                            className={`w-full text-base rounded px-3 py-2 transition font-medium border ${(sp.yeuCauThu || []).length > 0
                              ? "bg-blue-500 text-white border-blue-500 hover:bg-blue-600"
                              : "bg-white text-blue-500 border-blue-300 hover:bg-blue-50"
                              }`}
                          >
                            {compactCreate ? "Thử" : "Yêu cầu thử"}
                            {(sp.yeuCauThu || []).length > 0 && ` (${sp.yeuCauThu.length})`}
                          </button>
                        </div>
                        )}
                      </div>
                    ))}

                    {/* Add product button (mobile) */}
                    <button
                      onClick={() => {
                        markDirty();
                        setFormData({
                          ...formData,
                          danhSachSanPham: [
                            ...formData.danhSachSanPham,
                            {
                              loaiDon: "Mới",
                              sanPham: "",
                              viTri: [],
                              viTriText: "",
                              soLuong: 1,
                              mau: "",
                              ghiChu: "",
                              donGia: null,
                              yeuCauThu: [],
                            },
                          ],
                        });
                      }}
                      className={compactCreate ? "order-add-product" : "w-full py-4 px-6 bg-[#f0f9ff] text-green-600 font-bold hover:bg-blue-100 cursor-pointer flex items-center justify-start gap-2 transition"}
                    >
                      <span className="text-3xl leading-none font-black">+</span>
                      <span className="text-base mt-1">Thêm sản phẩm</span>
                    </button>
                  </div>

                </div>

                {/* Section 3: Notes + accessories */}
                <div className={compactCreate ? "order-notes-area" : "w-full border-t border-gray-200 shadow-sm"}>
                  <div className={compactCreate ? "" : "flex flex-col sm:flex-row sm:[container-type:inline-size]"}>
                    <OrderNotes compact={compactCreate} formData={formData} onChange={handleInputChange} />
                    {/* Right: phụ kiện */}
                    <div className={compactCreate ? "order-accessories" : "sm:w-[clamp(350px,30cqw,500px)] border-t sm:border-t-0 sm:border-l border-gray-200 p-4 shrink-0"}>
                      <DanhSachPhuKien
                        compactCreate={compactCreate}
                        phuKienDaChon={formData.danhSachPhuKien}
                        applyCatalogOrder={!isEditMode}
                        implantEnabled={hasImplant && !isViewOnly}
                        implant={implantSelection}
                        reservedImplant={reservedImplant}
                        readOnly={isViewOnly}
                        setPhuKienDaChon={(data, implant) => {
                          markDirty();
                          setFormData((prev) => ({ ...prev, danhSachPhuKien: data }));
                          setImplantSelection(implant);
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Footer save bar */}
      {!isPageLoading && (
        <div className={compactCreate ? "order-actions" : "bg-gray-100 px-4 sm:px-6 py-3 flex flex-wrap justify-between items-center gap-2 border-t z-10 shadow-lg shrink-0"}>
          <div className="flex flex-wrap gap-2">
            {isEditMode && (
              <button
                onClick={() => openPrint("print")}
                className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-1.5 rounded text-base flex items-center gap-1"
                title="In đơn hàng (F4)"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 9V2m12 0v7M6 13H2v8a2 2 0 002 2h16a2 2 0 002-2v-8h-4m0 0V9m0 4v8m-6-8h4" />
                </svg>
                In đơn hàng (F4)
              </button>
            )}
            {isEditMode && (
              <button
                onClick={() => openPrint("delivery-note")}
                className="bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-1.5 rounded text-base"
              >
                In Phiếu giao hàng
              </button>
            )}
            {isEditMode && !isViewOnly && formData.danhSachSanPham?.some(sp => sp.loaiDon === "Mới") && (
              <button
                onClick={() => {
                  if (!formData._id) { toast.error("Vui lòng lưu đơn hàng trước khi thêm thẻ bảo hành"); return; }
                  setIsPhieuBaoHanhModalOpen(true);
                }}
                className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-1.5 rounded text-base"
              >
                + Thêm thẻ bảo hành
              </button>
            )}
            {isEditMode && validWarranties.length > 0 && (
              <button
                onClick={() => { setSelectedWarranty(validWarranties[0]); setOpenPrintWarranty(true); }}
                className="bg-purple-500 hover:bg-purple-600 text-white px-4 py-1.5 rounded text-base flex items-center gap-1"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 9V2m12 0v7M6 13H2v8a2 2 0 002 2h16a2 2 0 002-2v-8h-4m0 0V9m0 4v8m-6-8h4" />
                </svg>
                In thẻ bảo hành
              </button>
            )}
            {!isViewOnly && hasRouteAccess(user, "/ghi-chu") && (
              <button
                type="button"
                onClick={() => setIsAddTodoOpen(true)}
                className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-1.5 rounded text-base flex items-center"
              >
                Thêm ghi chú
              </button>
            )}

          </div>
          <button
            onClick={handleSave}
            disabled={isSubmitting}
            className="bg-[#4CAF50] hover:bg-green-600 text-white px-8 py-2 rounded shadow-md font-medium disabled:opacity-60 disabled:cursor-not-allowed"
            style={{ display: canSaveOrder ? undefined : "none" }}
          >
            {isSubmitting ? "Đang lưu..." : "Lưu (F3)"}
          </button>
        </div>
      )}

      <>
        {isAddTodoOpen && (
          <GhiChuAddModal
            open={isAddTodoOpen}
            onClose={() => setIsAddTodoOpen(false)}
            initialMaDonHang={formData.maDonHang || (id ? `TAN${id.substring(id.length - 8).toUpperCase()}` : "")}
            initialDonHangId={id}
            onSuccess={(newGhiChu) => {
              if (!isEditMode && newGhiChu && newGhiChu._id) {
                setTempGhiChuIds((prev) => [...prev, newGhiChu._id]);
              }
            }}
          />
        )}

        <ChonViTriRangModal
          compactCreate={compactCreate}
          isOpen={isViTriModalOpen}
          onClose={() => setIsViTriModalOpen(false)}
          initialViTri={formData.danhSachSanPham[editingSpIndex]?.viTri || []}
          onSave={handleSaveViTri}
        />

        {isSanPhamModalOpen && (
          <SanPhamModal
            open={isSanPhamModalOpen}
            initialName={quickAddSanPhamName}
            onCreated={(newProduct) => {
              const newItem = { ...newProduct, nameDisplay: newProduct.tenSanPham };
              setSanPhamList((prev) => [...prev, newItem]);
              if (sanPhamModalIndex !== null) {
                handleSanPhamChange(sanPhamModalIndex, "sanPham", newProduct._id);
              }
              setIsSanPhamModalOpen(false);
              setQuickAddSanPhamName("");
              setSanPhamModalIndex(null);
            }}
            handleClose={() => {
              setIsSanPhamModalOpen(false);
              setQuickAddSanPhamName("");
              setSanPhamModalIndex(null);
            }}
          />
        )}

        <ChonDonHangCuModal
          isOpen={modalDonHangCuInfo.isOpen}
          onClose={() =>
            setModalDonHangCuInfo({ isOpen: false, index: null, loaiDon: "" })
          }
          onSelect={handleApplyOldOrder}
          patientId={formData.benhNhan}
          nhaKhoaName={selectedNhaKhoaInfo?.nameDisplay}
          bacSiName={bacSiList.find((b) => b._id === formData.bacSi)?.nameDisplay}
          benhNhanName={
            benhNhanList.find((b) => b._id === formData.benhNhan)?.nameDisplay
          }
          loaiDon={modalDonHangCuInfo.loaiDon}
        />

        <ChonViTriHamModal
          open={viTriHamModal.open}
          onClose={() => setViTriHamModal({ open: false, index: null })}
          loaiTinh={viTriHamModal.index !== null ? getLoaiTinh(formData.danhSachSanPham[viTriHamModal.index]?.sanPham) : ""}
          initialValue={viTriHamModal.index !== null ? (formData.danhSachSanPham[viTriHamModal.index]?.viTriText || "") : ""}
          onSave={(val) => {
            if (viTriHamModal.index !== null) {
              markDirty();
              const loaiTinh = getLoaiTinh(formData.danhSachSanPham[viTriHamModal.index]?.sanPham);
              const newDsSp = [...formData.danhSachSanPham];
              newDsSp[viTriHamModal.index] = { ...newDsSp[viTriHamModal.index], viTriText: val };
              if (loaiTinh === "Bán hàm" || loaiTinh === "Hàm") {
                const count = val ? val.split(", ").filter(Boolean).length : 0;
                newDsSp[viTriHamModal.index].soLuong = count || 1;
              }
              setFormData({ ...formData, danhSachSanPham: newDsSp });
            }
          }}
        />
      </>

      <PhieuBaoHanhModal
        open={isPhieuBaoHanhModalOpen}
        onClose={() => setIsPhieuBaoHanhModalOpen(false)}
        donHang={formData}
        onSuccess={() => {
          setIsPhieuBaoHanhModalOpen(false);
          if (id) {
            api.get(`/phieu-bao-hanh/don-hang/${id}`)
              .then((res) => {
                const warranty = res.data?.data || res.data;
                const warrantyArray = warranty ? (Array.isArray(warranty) ? warranty : [warranty]) : [];
                setPhieuBaoHanhList(warrantyArray);
              })
              .catch(() => { });
          }
        }}
      />
      {selectedWarranty && (
        <WarrantyCardPrint
          open={openPrintWarranty}
          onClose={() => setOpenPrintWarranty(false)}
          warranty={selectedWarranty}
          donHang={formData}
        />
      )}

      {/* Modal cảnh báo thoát chưa lưu */}
      {showExitWarning && ReactDOM.createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-xl mx-4">
            <div className="flex items-center gap-3 mb-3">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-7 h-7 text-yellow-500 shrink-0">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
              <h3 className="font-bold text-base text-gray-800">Thoát mà chưa lưu?</h3>
            </div>
            <p className="text-base text-gray-600 mb-5">Bạn có thay đổi chưa được lưu. Nếu thoát, các thay đổi sẽ bị mất.</p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowExitWarning(false)}
                className="px-4 py-1.5 text-base rounded border border-gray-300 text-gray-600 hover:bg-gray-50"
              >
                Ở lại
              </button>
              <button
                onClick={() => navigate(-1)}
                className="px-4 py-1.5 text-base rounded bg-red-500 text-white hover:bg-red-600"
              >
                Thoát không lưu
              </button>
              <button
                onClick={() => { setShowExitWarning(false); handleSaveRef.current(); }}
                className="px-4 py-1.5 text-base rounded bg-blue-500 text-white hover:bg-blue-600"
              >
                Lưu và thoát
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Overlay xem đơn hàng gốc */}
      {donHangGocView && ReactDOM.createPortal(
        <DonHangDetailPanel donHang={donHangGocView} onClose={() => setDonHangGocView(null)} fullscreen />,
        document.body
      )}

      {/* Yêu cầu thử modal */}
      {yeuCauThuModal.open && yeuCauThuModal.spIndex !== null && (() => {
        const spIdx = yeuCauThuModal.spIndex;
        const sp = formData.danhSachSanPham[spIdx];
        const items = sp?.yeuCauThu || [];
        const addItem = (congDoan) => {
          const newDsSp = [...formData.danhSachSanPham];
          newDsSp[spIdx] = { ...newDsSp[spIdx], yeuCauThu: [...items, { congDoan, ngayTao: new Date().toISOString() }] };
          setFormData(f => ({ ...f, danhSachSanPham: newDsSp }));
        };
        const removeItem = (i) => {
          const newDsSp = [...formData.danhSachSanPham];
          newDsSp[spIdx] = { ...newDsSp[spIdx], yeuCauThu: items.filter((_, idx) => idx !== i) };
          setFormData(f => ({ ...f, danhSachSanPham: newDsSp }));
        };
        return ReactDOM.createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40" onClick={() => setYeuCauThuModal({ open: false, spIndex: null })}>
            <div className="bg-white rounded-xl shadow-2xl w-[420px] max-w-[95vw] overflow-hidden" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between bg-[#00a8ff] px-4 py-3">
                <span className="text-white font-semibold text-base">Yêu cầu thử</span>
                <button type="button" onClick={() => setYeuCauThuModal({ open: false, spIndex: null })} className="text-white hover:text-blue-200 transition text-xl leading-none">&times;</button>
              </div>
              <div className="px-4 pt-4 pb-2">
                <table className="w-full text-base border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-500 text-base">
                      <th className="text-left pb-2 w-10">STT</th>
                      <th className="text-left pb-2">Công đoạn</th>
                      <th className="text-left pb-2">Ngày tạo</th>
                      <th className="w-8"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 && (
                      <tr><td colSpan={4} className="py-4 text-center text-gray-400 text-base italic">Chưa có yêu cầu nào</td></tr>
                    )}
                    {items.map((item, i) => (
                      <tr key={i} className="border-b border-gray-100">
                        <td className="py-2 text-gray-500 text-base">{i + 1}</td>
                        <td className="py-2 font-medium text-gray-800">{item.congDoan}</td>
                        <td className="py-2 text-gray-500 text-base">{new Date(item.ngayTao).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })}</td>
                        <td className="py-2 text-center">
                          <button type="button" onClick={() => removeItem(i)} className="text-orange-400 hover:text-red-500 transition">
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex gap-2 px-4 pb-3">
                <button type="button" onClick={() => addItem("Thử Sườn")} className="flex-1 bg-[#00a8ff] hover:bg-blue-600 text-white text-base font-semibold rounded-full py-2 transition">+ Thử Sườn</button>
                <button type="button" onClick={() => addItem("Thử sứ thô")} className="flex-1 bg-[#00a8ff] hover:bg-blue-600 text-white text-base font-semibold rounded-full py-2 transition">+ Thử sứ thô</button>
              </div>
              <div className="flex justify-end px-4 pb-4">
                <button type="button" onClick={() => setYeuCauThuModal({ open: false, spIndex: null })} className="bg-gray-200 hover:bg-gray-300 text-gray-700 text-base font-medium rounded px-5 py-1.5 transition">Xác nhận</button>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}

      {/* Quick-add: Bác Sĩ */}
      <QuickAddModal
        open={quickAddBacSi.open}
        onClose={() => setQuickAddBacSi(s => ({ ...s, open: false }))}
        title="+ Thêm Bác Sĩ"
        onSubmit={handleQuickAddBacSi}
        loading={quickAddBacSi.loading}
      >
        <QuickAddField label="Họ và tên *" value={quickAddBacSi.form.hoVaTen} placeholder="Tên bác sĩ..." onChange={v => setQuickAddBacSi(s => ({ ...s, form: { ...s.form, hoVaTen: v } }))} />
        <QuickAddField label="Email" value={quickAddBacSi.form.email} placeholder="Email..." onChange={v => setQuickAddBacSi(s => ({ ...s, form: { ...s.form, email: v } }))} />
        <QuickAddField label="SĐT" value={quickAddBacSi.form.soDienThoai} placeholder="Số điện thoại..." onChange={v => setQuickAddBacSi(s => ({ ...s, form: { ...s.form, soDienThoai: v } }))} />
        <QuickAddField label="Tiêu đề" value={quickAddBacSi.form.tieuDe} placeholder="Bác sĩ / Nha sĩ..." onChange={v => setQuickAddBacSi(s => ({ ...s, form: { ...s.form, tieuDe: v } }))} />
        <QuickAddField label="Mô tả" type="textarea" value={quickAddBacSi.form.moTa} placeholder="Mô tả..." onChange={v => setQuickAddBacSi(s => ({ ...s, form: { ...s.form, moTa: v } }))} />
        {!formData.nhaKhoa && <p className="text-base text-orange-500">⚠ Vui lòng chọn nha khoa trước</p>}
      </QuickAddModal>

      {/* Quick-add: Bệnh Nhân */}
      <QuickAddModal
        open={quickAddBenhNhan.open}
        onClose={() => setQuickAddBenhNhan(s => ({ ...s, open: false }))}
        title="+ Thêm Bệnh Nhân"
        onSubmit={handleQuickAddBenhNhan}
        loading={quickAddBenhNhan.loading}
      >
        <QuickAddField label="Tên *" value={quickAddBenhNhan.form.hoVaTen} placeholder="Tên bệnh nhân..." onChange={v => setQuickAddBenhNhan(s => ({ ...s, form: { ...s.form, hoVaTen: v } }))} />
        <QuickAddField label="Số hồ sơ" value={quickAddBenhNhan.form.soHoSo} placeholder="Số hồ sơ..." onChange={v => setQuickAddBenhNhan(s => ({ ...s, form: { ...s.form, soHoSo: v } }))} />
        <div>
          <label className="text-base text-gray-500">Giới tính</label>
          <select value={quickAddBenhNhan.form.gioiTinh} onChange={e => setQuickAddBenhNhan(s => ({ ...s, form: { ...s.form, gioiTinh: e.target.value } }))}
            className="w-full border-b border-gray-300 outline-none py-1 text-base mt-1 bg-transparent">
            <option value="">-- Chọn --</option>
            <option value="Nam">Nam</option>
            <option value="Nữ">Nữ</option>
          </select>
        </div>
        <QuickAddField label="Tỉnh / Thành phố" value={quickAddBenhNhan.form.tinh} placeholder="Hồ Chí Minh..." onChange={v => setQuickAddBenhNhan(s => ({ ...s, form: { ...s.form, tinh: v } }))} />
        <QuickAddField label="Quận / Huyện" value={quickAddBenhNhan.form.quanHuyen} placeholder="Bình Thạnh..." onChange={v => setQuickAddBenhNhan(s => ({ ...s, form: { ...s.form, quanHuyen: v } }))} />
        {!formData.nhaKhoa && <p className="text-base text-orange-500">⚠ Vui lòng chọn nha khoa trước</p>}
      </QuickAddModal>

      {implantDecision && ReactDOM.createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40">
          <div role="alertdialog" aria-modal="true" aria-labelledby="implant-removal-title"
            className="mx-4 w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
            <h3 id="implant-removal-title" className="mb-2 font-bold text-blue-700">Xử lý phụ kiện implant</h3>
            <p className="text-sm text-gray-600">
              Đơn hàng không còn sản phẩm implant. Bạn muốn giữ phụ kiện đang cho nha khoa mượn hay xóa và hoàn kho?
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" autoFocus onClick={() => setImplantDecision(null)}
                className="rounded border px-3 py-1.5 text-sm">Hủy</button>
              <button type="button" onClick={() => chooseImplantAction("giu")}
                className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white">Giữ phụ kiện</button>
              <button type="button" onClick={() => chooseImplantAction("tra")}
                className="rounded bg-red-600 px-3 py-1.5 text-sm text-white">Xóa và hoàn kho</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Lý do hẹn lại khi dời Hẹn giao */}
      {lyDoHenLaiModal.open && ReactDOM.createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setLyDoHenLaiModal({ open: false, value: "" })} />
          <div className="relative bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm mx-4">
            <h3 className="font-bold text-base mb-2 text-blue-700">Lý do hẹn lại</h3>
            <p className="text-base text-gray-500 mb-3">
              Hẹn giao được dời từ {dayjs(originalHenGiaoRef.current.split("T")[0]).format("DD/MM/YYYY")} sang{" "}
              {dayjs(formData.henGiao.split("T")[0]).format("DD/MM/YYYY")}.
            </p>
            <textarea
              autoFocus
              value={lyDoHenLaiModal.value}
              onChange={e => setLyDoHenLaiModal(s => ({ ...s, value: e.target.value }))}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleConfirmLyDoHenLai();
                }
              }}
              rows={3}
              className="w-full border border-gray-200 rounded outline-none py-1 px-2 text-base resize-none focus:ring-1 focus:ring-blue-400"
              placeholder="Nhập lý do hẹn lại..."
            />
            <div className="flex gap-2 mt-5 justify-end">
              <button onClick={() => setLyDoHenLaiModal({ open: false, value: "" })} className="px-4 py-1.5 text-base rounded border border-gray-300 text-gray-600 hover:bg-gray-50">Hủy</button>
              <button onClick={handleConfirmLyDoHenLai} disabled={isSubmitting} className="px-4 py-1.5 text-base rounded bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-50">
                Lưu
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

/* ===== Right side panel ===== */
const RightSidePanel = ({
  formData,
  setFormData,
  handleInputChange,
  phieuBaoHanhList = [],
  donHangId,
  onRefreshPhieuBaoHanh,
}) => {
  const [activeTab, setActiveTab] = useState("ghichu");

  // Filter only valid warranties
  const validWarranties = (phieuBaoHanhList || []).filter(
    (pbh) => pbh && pbh.danhSachBaoHanh && Array.isArray(pbh.danhSachBaoHanh) && pbh.danhSachBaoHanh.length > 0
  );

  return (
    <div className="w-full md:w-72 max-h-[280px] md:max-h-none border-t md:border-t-0 md:border-l bg-white flex flex-col shrink-0 overflow-hidden">
      {/* Tabs */}
      <div className="flex border-b shrink-0">
        {[
          { key: "sanxuat", label: "Sản xuất" },
          { key: "ghichu", label: "Ghi chú" },
          ...(validWarranties.length > 0 ? [{
            key: "baohanhc",
            label: "Bảo hành",
            badge: validWarranties.length,
          }] : []),
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 py-2.5 text-base font-medium transition border-b-2 relative ${activeTab === tab.key
              ? "border-blue-500 text-blue-700 bg-blue-50"
              : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
          >
            {tab.label}
            {tab.badge !== undefined && tab.badge > 0 && (
              <span className="absolute -top-1 -right-1 bg-orange-500 text-white text-base rounded-full w-5 h-5 flex items-center justify-center">
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto p-3">
        {activeTab === "sanxuat" && (
          <div className="flex flex-col gap-3">
            <h4 className="text-base font-semibold text-gray-700">
              Phụ kiện đi kèm
            </h4>
            <DanhSachPhuKien
              phuKienDaChon={formData.danhSachPhuKien}
              setPhuKienDaChon={(data) =>
                setFormData((prev) => ({ ...prev, danhSachPhuKien: data }))
              }
            />
          </div>
        )}

        {activeTab === "ghichu" && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-base text-gray-500 font-medium">
                Chỉ định của bác sĩ
              </label>
              <textarea
                name="chiDinhBacSi"
                value={formData.chiDinhBacSi}
                onChange={handleInputChange}
                rows={3}
                className="w-full border rounded p-2 text-base outline-none resize-none focus:ring-1 focus:ring-blue-400"
                placeholder="Nhập chỉ định..."
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-base text-gray-500 font-medium">
                Ghi chú chung
              </label>
              <textarea
                name="ghiChuChung"
                value={formData.ghiChuChung}
                onChange={handleInputChange}
                rows={4}
                className="w-full border rounded p-2 text-base outline-none resize-none focus:ring-1 focus:ring-blue-400"
                placeholder="Nhập ghi chú..."
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-base text-gray-500 font-medium">
                Ghi chú tài chính
              </label>
              <textarea
                name="ghiChuTaiChinh"
                value={formData.ghiChuTaiChinh}
                onChange={handleInputChange}
                rows={3}
                className="w-full border rounded p-2 text-base outline-none resize-none focus:ring-1 focus:ring-blue-400"
                placeholder="Nhập ghi chú tài chính..."
              />
            </div>
          </div>
        )}

        {activeTab === "baohanhc" && (
          <div className="flex flex-col gap-2">
            <PhieuBaoHanhList
              phieuBaoHanhList={validWarranties}
              donHangId={donHangId}
              onDelete={onRefreshPhieuBaoHanh}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default DonHangForm;
