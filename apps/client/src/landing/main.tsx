import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applyAppearance, installThemeStyles } from "../ui";
import { Landing } from "./Landing";

installThemeStyles();
applyAppearance();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Landing />
  </StrictMode>,
);
