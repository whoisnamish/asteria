import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./tailwind.css";
import "./styles.css";
import "./cards.css";
import { App } from "./App.tsx";
import { registerWorker } from "./ui/push.ts";

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
registerWorker();
