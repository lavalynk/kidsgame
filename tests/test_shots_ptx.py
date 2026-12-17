import os, runpy, pathlib
os.environ["PAGES"] = "maze,space,ski"
runpy.run_path(str(pathlib.Path(__file__).resolve().parent / "kidplay.py"), run_name="__main__")
