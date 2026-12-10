import { describe, expect, it } from "vitest";
import { classifyUpload, MAX_UPLOAD_BYTES, mediaKindFromUrl, SERVER_IMAGE_MAX_BYTES } from "./media";

describe("classifyUpload", () => {
  it.each([
    ["video/mp4", "clip.mp4", "video", ".mp4"],
    ["video/quicktime", "IMG_0001.MOV", "video", ".mov"],
    ["video/webm", "screen.webm", "video", ".webm"],
    ["audio/mpeg", "song.mp3", "audio", ".mp3"],
    ["audio/x-m4a", "Voice Memo.m4a", "audio", ".m4a"],
    ["audio/mp4", "memo.m4a", "audio", ".m4a"],
    ["audio/wav", "take.wav", "audio", ".wav"],
    ["audio/webm", "recording.webm", "audio", ".weba"],
    ["audio/ogg; codecs=opus", "note.ogg", "audio", ".ogg"],
  ])("maps %s to %s", (type, name, kind, extension) => {
    expect(classifyUpload(type, name)).toEqual({ kind, extension });
  });

  it("falls back to the file name when the browser reports no type", () => {
    expect(classifyUpload("", "talk.opus")).toEqual({ kind: "audio", extension: ".opus" });
    expect(classifyUpload("", "set.FLAC")).toEqual({ kind: "audio", extension: ".flac" });
    expect(classifyUpload("application/octet-stream", "trip.mov")).toEqual({
      kind: "video",
      extension: ".mov",
    });
  });

  it("keeps the old image behaviour", () => {
    expect(classifyUpload("image/png", "a.png")).toEqual({ kind: "image", extension: ".png" });
    expect(classifyUpload("image/jpeg", "a.jpeg")).toEqual({ kind: "image", extension: ".jpg" });
    expect(classifyUpload("image/x-icon", "favicon.ico")).toEqual({ kind: "image", extension: ".ico" });
    expect(classifyUpload("image/unknown", "noext")).toEqual({ kind: "image", extension: ".png" });
  });

  it("never lets the file name inject a path or an unknown extension", () => {
    expect(classifyUpload("", "../../evil.sh")).toBeNull();
    expect(classifyUpload("video/mp4", "x.mp4/../../a.sh")).toEqual({ kind: "video", extension: ".mp4" });
  });

  it.each([
    ["video/x-matroska", "movie.mkv"],
    ["video/x-msvideo", "old.avi"],
    ["application/pdf", "doc.pdf"],
    ["text/plain", "notes.mp4"],
    ["", "archive.zip"],
  ])("rejects %s (%s)", (type, name) => {
    expect(classifyUpload(type, name)).toBeNull();
  });

  it("allows GitHub's 100 MB for everything, with small images still via the server", () => {
    for (const kind of ["image", "video", "audio"] as const) {
      expect(MAX_UPLOAD_BYTES[kind]).toBe(100 * 1024 * 1024);
    }
    expect(SERVER_IMAGE_MAX_BYTES).toBe(10 * 1024 * 1024);
  });
});

describe("mediaKindFromUrl", () => {
  const raw = "https://raw.githubusercontent.com/me/tinymind-blog/abc123/assets";

  it.each([
    [`${raw}/videos/2026-12-10/1.mp4`, "video"],
    [`${raw}/videos/2026-12-10/1.MOV`, "video"],
    [`${raw}/audio/2026-12-10/1.m4a`, "audio"],
    [`${raw}/audio/2026-12-10/1.weba`, "audio"],
    [`${raw}/images/2026-12-10/1.png`, "image"],
    ["https://example.com/a.mp3?download=1", "audio"],
    ["https://example.com/a.webm#t=3", "video"],
    ["https://github.com/me/repo/blob/main/a.mp4?raw=true", "video"],
    ["https://example.com/mp4", "image"],
    ["https://example.com/video.mp4.png", "image"],
    [undefined, "image"],
  ])("%s is %s", (src, kind) => {
    expect(mediaKindFromUrl(src)).toBe(kind);
  });
});
