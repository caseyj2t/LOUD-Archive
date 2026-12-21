import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import AdminPanel from "./components/AdminPanel";
import ResetPasswordPage from "./components/ResetPasswordPage";

const pathname = window.location.pathname.replace(/\/+$/, "");
const page =
  pathname === "/admin/reset-password" ? (
    <ResetPasswordPage />
  ) : pathname === "/admin" ? (
    <AdminPanel />
  ) : (
    <App />
  );

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {page}
  </StrictMode>
);
