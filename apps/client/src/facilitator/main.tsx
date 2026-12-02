import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ConfirmProvider, installThemeStyles } from "../ui";
import { App } from "./App";
import { FacilitatorConnection } from "./connection";

installThemeStyles();
const conn = new FacilitatorConnection();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfirmProvider>
      <App conn={conn} />
    </ConfirmProvider>
  </StrictMode>,
);
