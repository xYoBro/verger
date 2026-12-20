"""Make a small-on-disk fixture with 256 MiB of additional expanded text."""
import shutil, sys, zipfile
shutil.copyfile(sys.argv[1],sys.argv[2])
with zipfile.ZipFile(sys.argv[2], "a", compression=zipfile.ZIP_DEFLATED) as archive:
    with archive.open("pages/appendix.txt", "w") as attachment:
        block = b"x" * (1024 * 1024)
        for _ in range(256):
            attachment.write(block)
    print("ZIP expanded bytes",sum(entry.file_size for entry in archive.infolist()))
