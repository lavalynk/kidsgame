import os, runpy, pathlib
os.environ["SEED"] = "4"
runpy.run_path(str(pathlib.Path(__file__).resolve().parent / "hubprobe.py"), run_name="__main__")
