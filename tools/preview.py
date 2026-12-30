"""Serve the local viewer on its existing storage origin. No build required."""
import gzip
import io
import re
import subprocess
import sys
from functools import lru_cache, partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory


@lru_cache(maxsize=16)
def compressed(path, version):
    result = io.BytesIO()
    with gzip.GzipFile(fileobj=result, mode="wb", compresslevel=3, mtime=0) as archive:
        archive.write(path.read_bytes())
    return result.getvalue()


class Viewer(SimpleHTTPRequestHandler):
    def send_head(self):
        path = Path(self.translate_path(self.path))
        if path == Path(self.directory):
            path /= "index.html"
        if path.suffix not in {".html", ".css", ".js"} or not path.is_file():
            return super().send_head()
        encodings = self.headers.get("Accept-Encoding", "").split(",")
        packed = "gzip" in [value.strip() for value in encodings]
        stat = path.stat()
        tag = f'"{stat.st_mtime_ns:x}-{stat.st_size:x}-{int(packed)}"'
        cached = self.headers.get("If-None-Match") == tag
        self.send_response(304 if cached else 200)
        self.send_header("ETag", tag)
        self.send_header("Vary", "Accept-Encoding")
        versioned = path.suffix in {".css", ".js"} and re.search(r"\?v=[0-9a-f]{16}$", self.path)
        self.send_header("Cache-Control", "private, max-age=31536000, immutable" if versioned else "no-cache")
        if cached:
            self.end_headers()
            return None
        data = compressed(path, tag) if packed else path.read_bytes()
        if packed:
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Type", self.guess_type(str(path)) + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        return io.BytesIO(data)


def main():
    project = Path(__file__).resolve().parents[1]
    with TemporaryDirectory(prefix="tianqiong-") as tmp:
        root = Path(tmp)
        (root / "docs").mkdir()
        for p in ["index.html", "Tianqiong-CAD.html", "Tianqiong-Interior.html", "app", "assets"]:
            (root / p).symlink_to(project / p)
        for p in (project / "docs").glob("p[0-9]*"):
            (root / "docs" / p.name).symlink_to(p)
        try:
            http = ThreadingHTTPServer(("127.0.0.1", 8186), partial(Viewer, directory=tmp))
        except OSError as error:
            raise SystemExit(f"本机 8186 端口无法启动，请检查端口占用。{error}")
        with http:
            print("网页已启动，使用期间请保留此窗口。按 Ctrl+C 停止。")
            if "--open" in sys.argv:
                subprocess.run(["open", "http://127.0.0.1:8186/"], check=False)
            try:
                http.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == "__main__":
    main()
