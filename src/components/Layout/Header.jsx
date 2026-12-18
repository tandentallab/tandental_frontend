import React, { useState, useEffect, useRef } from "react";
import {
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  InputBase,
  Box,
  Paper,
  CircularProgress,
  Button,
  List,
  ListItem,
  ListItemText,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import LoginModal from "../Login/LoginModal";
import HeaderUser from "./HeaderUser";
import QuickAddMenu from "./QuickAddMenu";
import { useSelector } from "react-redux";
import { getAuthSelector } from "../../redux/selector";
import { useNavigate } from "react-router-dom";
import { api, API_URL } from "../../config/api";
import AddIcon from "@mui/icons-material/Add";
import CheckIcon from "@mui/icons-material/Check";
import FilterListIcon from "@mui/icons-material/FilterList";
import NoteAddIcon from "@mui/icons-material/NoteAdd";
import { hasRouteAccess } from "../../config/permissions";
import { toast } from "sonner";
import GhiChuAddModal from "../GhiChu/GhiChuAddModal";

const noteCategories = [
  { label: "Lấy hàng", pattern: /lấy hàng/iu, color: "bg-blue-50 text-blue-900" },
  { label: "Gửi hàng", pattern: /gửi hàng/iu, color: "bg-slate-100 text-slate-800" },
  { label: "Giao nhận", pattern: /giao hàng|giao lại|nhận hàng/iu, color: "bg-amber-100 text-amber-900" },
  { label: "Công nợ", pattern: /công nợ|thu tiền|phiếu thu/iu, color: "bg-red-50 text-red-800" },
  { label: "Mượn đồ", pattern: /mượn/iu, color: "bg-indigo-50 text-indigo-900" },
];

const Header = ({ company, onToggleSidebar }) => {
  const { isAuthenticated, user } = useSelector(getAuthSelector);
  const navigate = useNavigate();

  // States
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const getAvatarUrl = (avatar) => {
    if (!avatar) return "";
    if (avatar.startsWith("data:") || avatar.startsWith("http")) return avatar;
    let baseUrl = API_URL ? API_URL.replace(/\/$/, "") : "";
    const path = avatar.startsWith("/") ? avatar : `/${avatar}`;
    if (path.startsWith("/api") && baseUrl.endsWith("/api")) {
      baseUrl = baseUrl.slice(0, -4);
    }
    return `${baseUrl}${path}`;
  };

  // Khởi tạo state chỉ chứa donHang
  const [results, setResults] = useState({
    donHang: [],
  });
  const [isSearching, setIsSearching] = useState(false);

  const [openTodoPopover, setOpenTodoPopover] = useState(false);
  const [todoList, setTodoList] = useState([]);
  const [selectedTodoIds, setSelectedTodoIds] = useState([]);
  const [showTodoFilter, setShowTodoFilter] = useState(false);
  const [todoCategory, setTodoCategory] = useState("");
  const [completingTodos, setCompletingTodos] = useState(false);
  const [openGhiChuAddModal, setOpenGhiChuAddModal] = useState(false);

  const searchContainerRef = useRef(null);

  // Đóng dropdown khi click ra ngoài vùng tìm kiếm
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target)
      ) {
        setIsDropdownOpen(false);
        if (window.innerWidth < 600) {
          setSearchOpen(false);
        }
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const latestSearch = useRef("");

  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) return;

    const controller = new AbortController();
    const isCurrent = () => !controller.signal.aborted && latestSearch.current === searchQuery;
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get("/search", {
          params: { q: query, types: "donhang" },
          signal: controller.signal,
        });
        if (isCurrent()) setResults({ donHang: data?.data?.donHang || [] });
      } catch (error) {
        if (isCurrent()) console.error("Lỗi tìm kiếm:", error);
      } finally {
        if (isCurrent()) setIsSearching(false);
      }
    }, 500);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handleSearchChange = (e) => {
    const value = e.target.value;
    if (value !== searchQuery) {
      latestSearch.current = value;
      setResults({ donHang: [] });
      setIsSearching(Boolean(value.trim()));
      setSearchQuery(value);
    }
    setIsDropdownOpen(true);
  };

  const fetchTodos = async () => {
    try {
      const res = await api.get("/ghi-chu");
      if (res.data?.success) {
        const sorted = [...res.data.data].sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        );
        setTodoList(sorted);
      }
    } catch (error) {
      console.error("Lỗi lấy danh sách ghi chú:", error);
    }
  };


  const runTodoToastFlow = async () => {
    try {
      const res = await api.get("/ghi-chu");
      if (res.data?.success && res.data.data?.length > 0) {
        const todos = res.data.data;

        // Dọn dẹp hàng đợi cũ nếu đang chạy dở
        if (toastIntervalRef.current) {
          clearInterval(toastIntervalRef.current);
          toastIntervalRef.current = null;
        }

        let currentIndex = 0;

        const showNextTodo = () => {
          if (currentIndex >= todos.length) {
            if (toastIntervalRef.current) {
              clearInterval(toastIntervalRef.current);
              toastIntervalRef.current = null;
            }
            return;
          }

          const note = todos[currentIndex];
          const labelText = note.maDonHang
            ? `[Mã ĐH: ${note.maDonHang}] Ghi chú cần xử lý:`
            : "Ghi chú công việc chung:";

          // Đẩy toast hiển thị với duration: Infinity để tự kiểm soát đóng
          const toastId = toast.info(labelText, {
            description: note.noiDung,
            duration: Infinity,
            action: {
              label: "Xem",
              onClick: () => {
                if (note.donHang) {
                  navigate(`/donhang/${note.donHang._id}/edit`);
                } else {
                  navigate("/ghi-chu");
                }
                toast.dismiss(toastId);
              }
            }
          });

          // Tự động tắt sau đúng 15 giây
          setTimeout(() => {
            toast.dismiss(toastId);
          }, 15000);

          currentIndex++;
        };

        // Hiện ghi chú đầu tiên ngay lập tức
        showNextTodo();

        // Cứ mỗi 5 giây thì hiện ghi chú tiếp theo (staggered display)
        // Với thời gian sống 15s của mỗi toast, trên màn hình sẽ hiển thị tối đa 3 toast cùng lúc
        toastIntervalRef.current = setInterval(() => {
          showNextTodo();
        }, 5000);
      }
    } catch (error) {
      console.error("Lỗi khi chạy luồng toast ghi chú:", error);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      sessionStorage.removeItem("has_shown_initial_toast");
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated && hasRouteAccess(user, "/ghi-chu")) {
      fetchTodos();
    }
  }, [isAuthenticated, user]);

  const coQuyenGhiChu = isAuthenticated && hasRouteAccess(user, "/ghi-chu");

  const activeTodoList = React.useMemo(() => {
    return todoList.filter((todo) => todo.trangThai === "Chưa hoàn thành");
  }, [todoList]);

  const visibleTodos = activeTodoList
    .map((todo) => ({
      todo,
      category: noteCategories.find(({ pattern }) => pattern.test(todo.noiDung)),
    }))
    .filter(({ category }) =>
      !todoCategory || (category?.label ?? "Khác") === todoCategory
    );
  const selectedVisibleIds = visibleTodos
    .map(({ todo }) => todo._id)
    .filter((id) => selectedTodoIds.includes(id));

  useEffect(() => {
    const handleRefresh = () => {
      if (isAuthenticated && hasRouteAccess(user, "/ghi-chu")) {
        fetchTodos();
      }
    };
    window.addEventListener("refresh-ghi-chu", handleRefresh);
    return () => {
      window.removeEventListener("refresh-ghi-chu", handleRefresh);
    };
  }, [isAuthenticated, user]);

  const closeTodoPopover = () => {
    setOpenTodoPopover(false);
    setSelectedTodoIds([]);
    setShowTodoFilter(false);
    setTodoCategory("");
  };

  const handleToggleTodoPopover = () => {
    if (openTodoPopover) {
      closeTodoPopover();
    } else {
      fetchTodos();
      setOpenTodoPopover(true);
    }
  };

  const openAddNote = () => {
    closeTodoPopover();
    setOpenGhiChuAddModal(true);
  };

  const completeTodos = async (ids) => {
    if (completingTodos || !ids.length) return;

    setCompletingTodos(true);
    const completed = new Set();
    try {
      for (let offset = 0; offset < ids.length; offset += 5) {
        const results = await Promise.allSettled(
          ids.slice(offset, offset + 5).map(async (id) => {
            const res = await api.patch(`/ghi-chu/${id}/trang-thai`, {
              trangThai: "Đã hoàn thành",
            });
            if (res.data?.success) completed.add(id);
          })
        );
        if (results.some((result) => result.status === "rejected" && result.reason?.response?.status === 401)) {
          break;
        }
      }
      if (completed.size) {
        setTodoList((current) =>
          current.map((todo) => completed.has(todo._id)
            ? { ...todo, trangThai: "Đã hoàn thành" }
            : todo)
        );
        setSelectedTodoIds((current) => current.filter((id) => !completed.has(id)));
        toast.success(`Đã hoàn thành ${completed.size} ghi chú.`);
        window.dispatchEvent(new CustomEvent("refresh-ghi-chu"));
      }
      if (completed.size < ids.length) {
        toast.error(`Chưa cập nhật được ${ids.length - completed.size} ghi chú.`);
      }
    } finally {
      setCompletingTodos(false);
    }
  };

  const formatDateTime = (value) => {
    if (!value) return "---";
    return new Date(value).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <>
      <AppBar position="fixed" sx={{ zIndex: 1201, background: "#1DA1F2" }}>
        <Toolbar
          sx={{
            display: "flex",
            justifyContent: "space-between",
            gap: 2,
            minHeight: { xs: 64, sm: 70 },
            px: { xs: 1, sm: 2 },
            position: "relative",
          }}
        >
          {/* LEFT BRANDING */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              minWidth: 0,
              flexShrink: 0,
            }}
          >
            <IconButton color="inherit" onClick={onToggleSidebar}>
              <MenuIcon />
            </IconButton>

            <Box
              onClick={() => navigate("/")}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                cursor: "pointer",
                userSelect: "none",
                "&:hover": { opacity: 0.85 }
              }}
            >
              <div className="w-10 h-10 p-1 rounded-full shadow-md bg-white flex items-center justify-center overflow-hidden">
                {company?.Avatar ? (
                  <img className="w-full h-full object-cover" src={getAvatarUrl(company.Avatar)} alt={company?.Ten || "Logo"} />
                ) : (
                  <img className="w-full h-full object-cover" src="/icon.png" alt="Logo" />
                )}
              </div>

              <p className="hidden sm:block font-medium text-xl tracking-wide">{company?.Ten || ""}</p>
            </Box>
          </Box>

          {/* 👉 THANH TÌM KIẾM CHO CẢ PC & MOBILE */}
          <Box
            ref={searchContainerRef}
            sx={{
              position: {
                xs: searchOpen ? "absolute" : "relative",
                sm: "relative",
              },
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: { xs: searchOpen ? "flex" : "none", sm: "flex" },
              width: { xs: "100%", sm: "40%", md: "45%" },
              maxWidth: { xs: "100%", sm: 600 },
              height: { xs: searchOpen ? "100%" : "auto", sm: "auto" },
              backgroundColor: {
                xs: searchOpen ? "#1DA1F2" : "transparent",
                sm: "transparent",
              },
              px: { xs: searchOpen ? 2 : 0, sm: 0 },
              alignItems: "center",
              zIndex: { xs: 1202, sm: "auto" },
            }}
          >
            {searchOpen && (
              <IconButton
                color="inherit"
                onClick={() => {
                  setSearchOpen(false);
                  setIsDropdownOpen(false);
                }}
                sx={{ display: { xs: "inline-flex", sm: "none" }, mr: 1 }}
              >
                <CloseIcon />
              </IconButton>
            )}

            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                backgroundColor: "white",
                borderRadius: "999px",
                px: 2,
                py: 0.5,
                width: "100%",
              }}
            >
              <SearchIcon sx={{ color: "#666" }} />
              <InputBase
                placeholder="Tìm kiếm đơn hàng nhanh..."
                value={searchQuery}
                onChange={handleSearchChange}
                onFocus={() => setIsDropdownOpen(true)}
                autoFocus={searchOpen}
                sx={{ ml: 1, width: "100%", fontSize: "16px" }}
              />
              {isSearching && (
                <CircularProgress size={20} sx={{ color: "#1DA1F2" }} />
              )}
            </Box>

            {/* DROPDOWN KẾT QUẢ TÌM KIẾM */}
            {isDropdownOpen && (
              <Paper
                sx={{
                  position: "absolute",
                  top: { xs: "100%", sm: "45px" },
                  left: 0,
                  right: 0,
                  backgroundColor: "white",
                  borderRadius: { xs: 0, sm: 2 },
                  boxShadow: 3,
                  overflow: "hidden",
                  zIndex: 999,
                  maxHeight: { xs: "calc(100vh - 70px)", sm: 400 },
                  overflowY: "auto",
                }}
              >
                {/* THANH CÔNG CỤ */}
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    p: 1,
                    bgcolor: "#f8fafc",
                    borderBottom: "1px solid #e2e8f0",
                    alignItems: "center",
                  }}
                >
                  <Typography variant="body2" sx={{ fontSize: "13px", fontWeight: "bold", color: "#64748b", pl: 1 }}>
                    KẾT QUẢ ĐƠN HÀNG
                  </Typography>
                </Box>

                {/* DANH SÁCH HIỂN THỊ */}
                <Box sx={{ p: 1 }}>
                  {!searchQuery ? (
                    <Typography
                      variant="body2"
                      color="textSecondary"
                      sx={{ p: 2, textAlign: "center" }}
                    >
                      Gõ để bắt đầu tìm kiếm...
                    </Typography>
                  ) : (
                    <>
                      {results?.donHang?.length > 0 && (
                        <Box mb={1}>
                          <List dense disablePadding>
                            {results.donHang.map((dh) => (
                              <ListItem
                                button
                                key={dh._id}
                                sx={{ borderRadius: 1, mb: 0.5, "&:hover": { bgcolor: "#f1f5f9" } }}
                                onClick={() => {
                                  setIsDropdownOpen(false);
                                  setSearchOpen(false);
                                  navigate(`/donhang/${dh._id}/edit`);
                                }}
                              >
                                <ListItemText
                                  primary={
                                    <Typography variant="body2" sx={{ fontWeight: "bold", color: "#0f172a" }}>
                                      Mã ĐH: {dh.maDonHang || `TAN${dh._id.slice(-8).toUpperCase()}`}
                                    </Typography>
                                  }
                                  secondary={
                                    <Box
                                      sx={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        width: "100%",
                                        mt: 0.5,
                                      }}
                                    >
                                      <Typography
                                        variant="caption"
                                        color="textSecondary"
                                      >
                                        Nha khoa:{" "}
                                        {dh.nhaKhoa?.hoVaTen ||
                                          dh.nhaKhoa?.tenGiaoDich ||
                                          "Trống"}
                                      </Typography>
                                      <Typography
                                        variant="caption"
                                        color="textSecondary"
                                      >
                                        Bệnh nhân:{" "}
                                        {dh.benhNhan?.hoVaTen || "Trống"}
                                      </Typography>
                                    </Box>
                                  }
                                />
                              </ListItem>
                            ))}
                          </List>
                        </Box>
                      )}

                      {!isSearching &&
                        (!results.donHang || results.donHang.length === 0) && (
                          <Typography
                            variant="body2"
                            color="textSecondary"
                            sx={{ p: 2, textAlign: "center" }}
                          >
                            Không tìm thấy kết quả nào.
                          </Typography>
                        )}
                    </>
                  )}
                </Box>
              </Paper>
            )}
          </Box>

          {/* RIGHT CONTROL PANEL */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: { xs: 0.5, sm: 1.5 },
              flexShrink: 0,
            }}
          >
            <IconButton
              color="inherit"
              onClick={() => setSearchOpen(true)}
              sx={{ display: { xs: "inline-flex", sm: "none" } }}
            >
              <SearchIcon />
            </IconButton>

            {isAuthenticated ? (
              <>
                {coQuyenGhiChu && (
                  <div className="relative">
                    <button
                      onClick={handleToggleTodoPopover}
                      title="Ghi chú cần xử lý"
                      aria-expanded={openTodoPopover}
                      aria-controls={openTodoPopover ? "header-notes" : undefined}
                      className="flex items-center justify-center w-10 h-10 bg-white text-blue-600 rounded-lg border border-gray-200 hover:bg-gray-50 transition shadow-sm relative shrink-0"
                    >
                      <NoteAddIcon className="!w-6 !h-6" />
                      {activeTodoList.length > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 bg-white text-blue-700 ring-1 ring-blue-100 rounded-full min-w-5 h-5 px-1 text-[10px] flex items-center justify-center font-bold shadow-sm">
                          {activeTodoList.length}
                        </span>
                      )}
                    </button>

                    {/* Popover overlay click to close */}
                    {openTodoPopover && (
                      <div
                        className="fixed inset-0 z-[1190]"
                        onClick={closeTodoPopover}
                      />
                    )}

                    {openTodoPopover && (
                      <Paper
                        id="header-notes"
                        component="section"
                        aria-labelledby="header-notes-title"
                        onKeyDown={(event) => {
                          if (event.key === "Escape") closeTodoPopover();
                        }}
                        className="fixed md:absolute top-[60px] md:top-[48px] left-4 md:left-auto right-4 md:right-0 w-[calc(100vw-32px)] md:w-[680px] z-[1200] flex flex-col overflow-hidden text-slate-900"
                        sx={{
                          maxHeight: "min(650px, calc(100dvh - 84px))",
                          borderRadius: 2,
                          border: "1px solid #e2e8f0",
                        }}
                        elevation={8}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-200 px-4 py-3 shrink-0">
                          <h2 id="header-notes-title" className="flex items-center gap-2 text-base font-semibold">
                            Ghi chú cần xử lý
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-sm text-indigo-700">
                              {activeTodoList.length}
                            </span>
                          </h2>
                          <div className="flex flex-wrap items-center gap-1 text-blue-700">
                            <button
                              type="button"
                              disabled={!activeTodoList.length || completingTodos}
                              onClick={() => {
                                if (window.confirm(`Đánh dấu đã xong tất cả ${activeTodoList.length} ghi chú?`)) {
                                  completeTodos(activeTodoList.map((todo) => todo._id));
                                }
                              }}
                              className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm hover:bg-blue-50 disabled:opacity-50"
                            >
                              <CheckIcon fontSize="small" />
                              Đánh dấu đã xong tất cả
                            </button>
                            <IconButton
                              aria-label="Lọc ghi chú"
                              aria-expanded={showTodoFilter}
                              size="small"
                              onClick={() => setShowTodoFilter((open) => !open)}
                              color={todoCategory ? "primary" : "default"}
                            >
                              <FilterListIcon fontSize="small" />
                            </IconButton>
                            <button
                              type="button"
                              onClick={openAddNote}
                              className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm hover:bg-blue-50"
                            >
                              <AddIcon fontSize="small" />
                              Thêm nhanh
                            </button>
                          </div>
                        </div>

                        {showTodoFilter && (
                          <label className="flex shrink-0 items-center gap-2 border-b border-slate-200 px-4 py-2 text-sm text-slate-600">
                            Loại ghi chú
                            <select
                              className="rounded-md border border-slate-300 bg-white px-2 py-1"
                              value={todoCategory}
                              onChange={(event) => {
                                setTodoCategory(event.target.value);
                                setSelectedTodoIds([]);
                              }}
                            >
                              <option value="">Tất cả</option>
                              {noteCategories.map(({ label }) => <option key={label}>{label}</option>)}
                              <option>Khác</option>
                            </select>
                          </label>
                        )}

                        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain divide-y divide-slate-100">
                          {visibleTodos.map(({ todo, category }) => {
                            const orderLabel = todo.donHang?._id
                              ? `BN: ${todo.donHang.benhNhan?.hoVaTen || "Trống"} - NK: ${todo.donHang.nhaKhoa?.tenGiaoDich || todo.donHang.nhaKhoa?.hoVaTen || "Trống"}`
                              : todo.maDonHang;
                            return (
                              <li key={todo._id} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                                <input
                                  type="checkbox"
                                  aria-label={`Chọn ghi chú: ${todo.noiDung}`}
                                  checked={selectedTodoIds.includes(todo._id)}
                                  disabled={completingTodos}
                                  onChange={(event) => {
                                    const checked = event.target.checked;
                                    setSelectedTodoIds((current) => checked
                                      ? [...current, todo._id]
                                      : current.filter((id) => id !== todo._id));
                                  }}
                                  className="h-4 w-4 shrink-0 cursor-pointer accent-blue-600"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="whitespace-pre-wrap break-words text-sm font-medium leading-snug">
                                    {todo.noiDung}
                                  </p>
                                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs leading-relaxed text-slate-600">
                                    {todo.donHang?._id ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          closeTodoPopover();
                                          navigate(`/donhang/${todo.donHang._id}/edit`);
                                        }}
                                        className="break-words text-left hover:text-blue-700 hover:underline"
                                      >
                                        {orderLabel}
                                      </button>
                                    ) : orderLabel && <span>{orderLabel}</span>}
                                    {orderLabel && <span aria-hidden="true">·</span>}
                                    <time dateTime={todo.createdAt}>{formatDateTime(todo.createdAt)}</time>
                                  </div>
                                </div>
                                {category && (
                                  <span className={`max-w-[25%] self-end rounded-md px-2 py-0.5 text-center text-xs ${category.color}`}>
                                    {category.label}
                                  </span>
                                )}
                              </li>
                            );
                          })}
                          {!visibleTodos.length && (
                            <li className="px-4 py-8 text-center text-sm text-slate-500">
                              {todoCategory ? "Không có ghi chú phù hợp" : "Không có ghi chú nào cần xử lý"}
                            </li>
                          )}
                        </ul>

                        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm text-slate-600" aria-live="polite">
                              Đã chọn {selectedVisibleIds.length}/{visibleTodos.length}
                            </span>
                            {selectedVisibleIds.length > 0 && (
                              <button
                                type="button"
                                disabled={completingTodos}
                                onClick={() => completeTodos(selectedVisibleIds)}
                                className="rounded-md px-2 py-1 text-sm text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                              >
                                Đánh dấu đã xong
                              </button>
                            )}
                          </div>
                          <div className="ml-auto flex flex-wrap items-center gap-2">
                            <Button
                              size="small"
                              onClick={() => {
                                closeTodoPopover();
                                navigate("/ghi-chu");
                              }}
                              variant="outlined"
                              sx={{ textTransform: "none", color: "#475569", borderColor: "#cbd5e1" }}
                            >
                              Mở rộng
                            </Button>
                            <Button
                              size="small"
                              onClick={openAddNote}
                              variant="contained"
                              startIcon={<AddIcon />}
                              disableElevation
                              sx={{ textTransform: "none", backgroundColor: "#2563eb" }}
                            >
                              Thêm ghi chú
                            </Button>
                          </div>
                        </div>
                      </Paper>
                    )}
                  </div>
                )}
                <QuickAddMenu />
                <HeaderUser />
              </>
            ) : (
              <LoginModal />
            )}
          </Box>
        </Toolbar>
      </AppBar>

      <GhiChuAddModal
        open={openGhiChuAddModal}
        onClose={() => setOpenGhiChuAddModal(false)}
      />
    </>
  );
};

export default Header;
