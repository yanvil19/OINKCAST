import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

// The fonts are bundled with the app (not loaded from Google), so no visitor data goes to a font CDN.
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/geist-pixel";
import "./styles/index.css";

import { App } from "./App";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error('index.html is missing the <div id="root"> element.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
