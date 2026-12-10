import LoginPage from "./components/Pages/LoginPage";
import { useSelector, useDispatch } from "react-redux";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { restoreAuth } from "./redux/slices/authSlice";
import { CircularProgress, Box } from "@mui/material";
import { matchPath, Routes, Route, useLocation } from "react-router-dom";

const CheckPhieuBaoHanhCuPage = lazy(() => import("./components/CheckPhieuBaoHanh"));
const CheckPhieuBaoHanhPage = lazy(() => import("./components/CheckPhieuBaoHanh/CheckPhieuBaoHanhPage"));

const loadingScreen = (
  <Box className="min-h-screen flex items-center justify-center bg-gray-100">
    <CircularProgress />
  </Box>
);

function App() {
  const { isAuthenticated, loading } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const publicRoute = Boolean(matchPath("/warranty", pathname) || matchPath("/tra-cuu-bao-hanh", pathname));
  const [Dashboard, setDashboard] = useState(null);
  const [dashboardLoadFailed, setDashboardLoadFailed] = useState(false);

  const loadDashboard = useCallback(() => {
    import("./components/Pages/Dashboard")
      .then(({ default: View }) => setDashboard(() => View))
      .catch(() => setDashboardLoadFailed(true));
  }, []);

  // Warm the code while restoring a saved session. Mounting the protected
  // layout (which starts API requests) still requires successful authentication.
  useEffect(() => {
    if (!publicRoute && !Dashboard && !dashboardLoadFailed &&
        (isAuthenticated || localStorage.getItem("token"))) {
      loadDashboard();
    }
  }, [publicRoute, isAuthenticated, Dashboard, dashboardLoadFailed, loadDashboard]);

  // Restore auth state khi app mount
  useEffect(() => {
    dispatch(restoreAuth());
  }, [dispatch]);

  // Loading state
  if (loading) return loadingScreen;

  if (!publicRoute && isAuthenticated && !Dashboard) {
    if (!dashboardLoadFailed) return loadingScreen;
    return (
      <div className="grid min-h-screen place-content-center gap-3 bg-gray-100 text-center">
        <p>Không thể tải màn hình.</p>
        <button type="button" className="text-blue-700 underline" onClick={() => window.location.reload()}>
          Tải lại
        </button>
      </div>
    );
  }

  return (
    <Suspense fallback={loadingScreen}>
      <Routes>
        <Route path="/warranty" element={<CheckPhieuBaoHanhCuPage />} />
        <Route path="/tra-cuu-bao-hanh" element={<CheckPhieuBaoHanhPage />} />
        <Route path="*" element={isAuthenticated ? <Dashboard /> : <LoginPage onStartLogin={loadDashboard} />} />
      </Routes>
    </Suspense>
  );
}

export default App;
