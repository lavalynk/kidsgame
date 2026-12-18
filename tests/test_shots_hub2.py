import os, runpy, pathlib
os.environ["PAGES"] = "index,jungle,maze,ski"
runpy.run_path(str(pathlib.Path(__file__).resolve().parent / "kidplay.py"), run_name="__main__")
