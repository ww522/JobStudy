import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { WorkspaceProvider } from "./store";
import { App } from "./App";
import { SessionGate } from "./Auth";
import "./styles.css";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <HashRouter>
    <SessionGate>
      <WorkspaceProvider>
        <App />
      </WorkspaceProvider>
    </SessionGate>
  </HashRouter>,
);
