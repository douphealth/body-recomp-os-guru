import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { startOffline } from "./lib/offline";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
startOffline();
