import os, runpy, pathlib
os.environ["PAGES"] = "maze,jungle"
runpy.run_path(str(pathlib.Path(__file__).resolve().parent / "kidplay.py"), run_name="__main__")
