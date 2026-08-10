import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App.tsx";
import "./styles.css";

// Perform DOM manipulation to safely select and mount the React application root
const rootElement = document.getElementById("root");

if (rootElement) {
  if (!rootElement.innerHTML) {
    const root = ReactDOM.createRoot(rootElement);
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  }
} else {
  console.error("Failed to find root DOM element '#root'. Ensure index.html contains <div id='root'></div>.");
}
