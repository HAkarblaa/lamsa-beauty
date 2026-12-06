"""Download public catalog images referenced in a Lamsa workspace export."""
import argparse
import base64
import re
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen
import json
import hashlib

PREFIX = "/storage/v1/object/public/lamsa-catalog/"
MAX_BYTES = 4 * 1024 * 1024

def image_values(catalog):
    for category in catalog["categories"]:
        if len(category) > 2:
            yield category[2]
    for product in catalog["products"]:
        yield product.get("image")
        yield product.get("detail")
        yield from product.get("gallery") or []
    for banner in catalog["banners"]:
        yield banner.get("image")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("export", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--project-host", default="oqqpeqhsanhiflhlulfq.supabase.co")
    args = parser.parse_args()
    data = json.loads(args.export.read_bytes())
    if data.get("format") != "lamsa-workspace-backup":
        parser.error("Expected a Lamsa workspace export.")
    args.output.mkdir(parents=True, exist_ok=True)
    failed = 0
    count = 0
    manifest = {}
    for source in dict.fromkeys(value for value in image_values(data["catalog"]) if isinstance(value, str)):
        inline = re.fullmatch(r"data:image/(webp|png);base64,([a-zA-Z0-9+/=]+)", source)
        url = urlsplit(source)
        name = url.path.removeprefix(PREFIX)
        try:
            if inline:
                binary = base64.b64decode(inline[2], validate=True)
                name = hashlib.sha256(binary).hexdigest() + "." + inline[1]
            elif (url.scheme == "https" and url.netloc == args.project_host and url.path.startswith(PREFIX)
                  and re.fullmatch(r"[a-f0-9-]{36}\.(webp|png)", name)):
                with urlopen(source, timeout=20) as response:
                    if urlsplit(response.geturl()).netloc != args.project_host:
                        raise ValueError("Unexpected image host")
                    binary = response.read(MAX_BYTES + 1)
            else:
                continue
            if not binary or len(binary) > MAX_BYTES:
                raise ValueError("Invalid image size")
            (args.output / name).write_bytes(binary)
            key = source if not inline else "inline-sha256:" + name.split(".")[0]
            manifest[key] = name
            count += 1
        except (ValueError, OSError) as error:
            failed += 1
            print(f"Unable to copy {name}: {error}")
    (args.output / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Copied {count} images. Failed: {failed}.")
    return bool(failed)

if __name__ == "__main__":
    raise SystemExit(main())
