import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applyAppearance, installThemeStyles } from "../ui";
import { App } from "./App";
import { browserDeps, PlayerConnection } from "./connection";

installThemeStyles();
applyAppearance();
const conn = new PlayerConnection(browserDeps());
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App conn={conn} />
  </StrictMode>,
);
