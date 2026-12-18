import os, runpy, pathlib
os.environ["SEED"] = "2"
runpy.run_path(str(pathlib.Path(__file__).resolve().parent / "hubprobe.py"), run_name="__main__")
