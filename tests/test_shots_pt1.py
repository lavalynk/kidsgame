import os, runpy, pathlib
os.environ["PAGES"] = "index"
os.environ["ONLY"] = ""
os.environ["SEED"] = "8"
runpy.run_path(str(pathlib.Path(__file__).resolve().parent / "kidplay.py"), run_name="__main__")
