import { PassThrough } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import App from "./App";

/** One page as HTML. Used only while building, by first-view.ts in the main folder. */
export function firstView(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let html = "";
    const text = new PassThrough();
    text.setEncoding("utf8");
    text.on("data", (part: string) => { html += part; });
    text.on("end", () => resolve(html));
    const page = renderToPipeableStream(<App router={({ children }) => <StaticRouter location={path}>{children}</StaticRouter>} />, {
      progressiveChunkSize: Infinity, // one piece, no script needed to put it together
      onAllReady: () => { page.pipe(text); },
      onShellError: reject,
      onError: reject,
    });
  });
}
