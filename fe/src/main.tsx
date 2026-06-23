import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthProvider } from "./auth/AuthProvider";
import { PreferencesProvider } from "./context/PreferencesContext";
import { FeatureAccessProvider } from "./context/FeatureAccessContext";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <PreferencesProvider>
        <FeatureAccessProvider>
          <App />
        </FeatureAccessProvider>
      </PreferencesProvider>
    </AuthProvider>
  </StrictMode>
);
