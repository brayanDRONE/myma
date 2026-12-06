import "./theme.css";
import "./styles.css";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { BRAND } from "./config/brand";

if (BRAND.images.formBackground) {
  document.body.style.backgroundImage = `url(${BRAND.images.formBackground})`;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
