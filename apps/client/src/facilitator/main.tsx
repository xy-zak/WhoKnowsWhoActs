import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applyAppearance, ConfirmProvider, installThemeStyles } from "../ui";
import { App } from "./App";
import { FacilitatorConnection } from "./connection";

installThemeStyles();
applyAppearance();
const conn = new FacilitatorConnection();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfirmProvider>
      <App conn={conn} />
    </ConfirmProvider>
  </StrictMode>,
);
