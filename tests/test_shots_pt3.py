import os, runpy, pathlib
os.environ["PAGES"] = "jukebox"
os.environ["ONLY"] = ""
runpy.run_path(str(pathlib.Path(__file__).resolve().parent / "kidplay.py"), run_name="__main__")
