import os, runpy, pathlib
os.environ["PART"] = "3/6"
runpy.run_path(str(pathlib.Path(__file__).resolve().parent / "kidplay.py"), run_name="__main__")
