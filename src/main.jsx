import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { AlertsBadgeProvider } from "./context/AlertsBadgeContext.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import "./styles/tokens.css";
import "./styles/global.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <AlertsBadgeProvider>
          <App />
        </AlertsBadgeProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
