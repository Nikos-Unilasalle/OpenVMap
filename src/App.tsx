import { HashRouter, Routes, Route } from "react-router-dom";
import { MainWindow } from "./windows/MainWindow";
import { OutputWindow } from "./windows/OutputWindow";

function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<MainWindow />} />
        <Route path="/output" element={<OutputWindow />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
