import { useState } from "react";
import { useProjectStore } from "../shared/store";
import { createEmptyProject } from "../shared/types";
import { pickAndLoadProject, pickSavePath, writeProject } from "../shared/project";

export function ProjectPanel() {
  const project = useProjectStore((s) => s.project);
  const setProject = useProjectStore((s) => s.setProject);
  const [filePath, setFilePath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    try {
      const path = filePath ?? (await pickSavePath(project.name));
      if (!path) return;
      await writeProject(path, project);
      setFilePath(path);
      setError(null);
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleSaveAs() {
    try {
      const path = await pickSavePath(project.name);
      if (!path) return;
      await writeProject(path, project);
      setFilePath(path);
      setError(null);
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleOpen() {
    try {
      const result = await pickAndLoadProject();
      if (!result) return;
      setProject(result.project);
      setFilePath(result.path);
      setError(null);
    } catch (err) {
      setError(String(err));
    }
  }

  function handleNew() {
    setProject(createEmptyProject("Untitled"));
    setFilePath(null);
    setError(null);
  }

  return (
    <div className="project-panel">
      <img src="/apex.png" alt="" className="project-logo" />
      <span className="project-name">{project.name}{filePath ? "" : " (unsaved)"}</span>
      <div className="project-panel-actions">
        <button onClick={handleNew}>New</button>
        <button onClick={handleOpen}>Open</button>
        <button onClick={handleSave}>Save</button>
        <button onClick={handleSaveAs}>Save As</button>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
