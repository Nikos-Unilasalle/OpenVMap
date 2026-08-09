import { describe, expect, test } from "vitest";
import { parseCableIndexHtml } from "./cablePatch";

describe("parseCableIndexHtml", () => {
  test("reads scripts in load order from a standard export", () => {
    const html = `
      <html><body>
        <canvas id="glcanvas"></canvas>
        <script type="text/javascript" src="js/libs.core.min.js"></script>
        <script type="text/javascript" src="js/cables.min.js"></script>
        <script type="text/javascript" src="js/ops.js"></script>
        <script type="text/javascript" src="js/patch.js"></script>
      </body></html>`;

    expect(parseCableIndexHtml(html).scripts).toEqual([
      "js/libs.core.min.js",
      "js/cables.min.js",
      "js/ops.js",
      "js/patch.js",
    ]);
  });

  test("extracts the patch file and asset prefix from the bootstrap call", () => {
    const html = `
      <script src="js/cables.min.js"></script>
      <script>
        patch = new CABLES.Patch({
          patchFile: 'js/city.json',
          prefixAssetPath: 'assets/',
          glCanvasId: 'glcanvas'
        });
      </script>`;
    const layout = parseCableIndexHtml(html);

    expect(layout.patchFile).toBe("js/city.json");
    expect(layout.assetPrefix).toBe("assets/");
  });

  test("tolerates arbitrary file names rather than assuming cables.min.js", () => {
    const html = `<script src="js/mypatch.bundle.js"></script>`;

    expect(parseCableIndexHtml(html).scripts).toEqual(["js/mypatch.bundle.js"]);
  });

  test("ignores remote scripts, which cannot be loaded from disk", () => {
    const html = `
      <script src="https://cdn.example.com/analytics.js"></script>
      <script src="js/cables.min.js"></script>`;

    expect(parseCableIndexHtml(html).scripts).toEqual(["js/cables.min.js"]);
  });

  test("reports no patch file when the export inlines its patch", () => {
    const html = `
      <script src="js/patch.js"></script>
      <script>new CABLES.Patch({ glCanvasId: 'glcanvas', prefixAssetPath: '' });</script>`;
    const layout = parseCableIndexHtml(html);

    expect(layout.patchFile).toBeNull();
    expect(layout.assetPrefix).toBe("");
  });

  test("handles double quotes and extra attributes on the script tag", () => {
    const html = `<script defer type="text/javascript" src="js/cables.min.js" crossorigin></script>`;

    expect(parseCableIndexHtml(html).scripts).toEqual(["js/cables.min.js"]);
  });

  test("defaults the asset prefix to empty when absent", () => {
    expect(parseCableIndexHtml("<script src='a.js'></script>").assetPrefix).toBe("");
  });

  test("handles a real single-file export, which inlines its patch", () => {
    // Trimmed from a cables.gl "Floating navigation" HTML export.
    const html = `
      <div id="canvascontainer" style="width:100%;height: 100%;overflow: hidden;">
          <canvas id="glcanvas" width="100vw" height="100vh" tabindex="1"></canvas>
      </div>
      <script type="text/javascript" src="js/patch.js" async></script>
      <script type="text/javascript">
        document.addEventListener("CABLES.jsLoaded", function (event) {
            CABLES.patch = new CABLES.Patch({
            patch: CABLES.exportedPatch,
            "prefixAssetPath": "",
            "assetPath": "assets/",
            "jsPath": "js/",
            "glCanvasId": "glcanvas",
            "glCanvasResizeToWindow": true,
            "canvas": {"alpha":true, "premultipliedAlpha":true }
        });
        });
      </script>`;
    const layout = parseCableIndexHtml(html);

    expect(layout.scripts).toEqual(["js/patch.js"]);
    expect(layout.canvasId).toBe("glcanvas");
    // The graph lives inside patch.js, so there is no patch file to fetch.
    expect(layout.patchFile).toBeNull();
    expect(layout.assetPrefix).toBe("");
    expect(layout.assetPath).toBe("assets/");
    expect(layout.jsPath).toBe("js/");
  });

  test("defaults the js and asset folders when the bootstrap omits them", () => {
    const layout = parseCableIndexHtml("<script src='js/patch.js'></script>");

    expect(layout.assetPath).toBe("assets/");
    expect(layout.jsPath).toBe("js/");
  });

  test("reads the canvas id the export's own bootstrap expects", () => {
    const html = `<canvas id="myCanvas" class="full"></canvas><script src="js/cables.min.js"></script>`;

    expect(parseCableIndexHtml(html).canvasId).toBe("myCanvas");
  });

  test("falls back to the conventional canvas id when none is declared", () => {
    expect(parseCableIndexHtml("<script src='a.js'></script>").canvasId).toBe("glcanvas");
  });
});
