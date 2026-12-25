import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App.tsx";
import { startOffline } from "./lib/offline";
import "./index.css";

// Most pages stand in the HTML already (first-view.ts). React takes them over instead of building them again.
const root = document.getElementById("root")!;
if (root.firstElementChild) hydrateRoot(root, <App />);
else createRoot(root).render(<App />);
startOffline();
