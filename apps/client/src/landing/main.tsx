import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { installThemeStyles } from "../ui";
import { Landing } from "./Landing";

installThemeStyles();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Landing />
  </StrictMode>,
);
