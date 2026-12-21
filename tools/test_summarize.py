"""Self-check for tools/summarize.py. Run (repo root): python3 tools/test_summarize.py"""
import json, subprocess, sys, tempfile
from pathlib import Path

d = Path(tempfile.mkdtemp())
(d / "qwen4.metrics").write_text("load_s 6.7\ngen_wall_s 70.1\n")
(d / "qwen4.server.log").write_text(
    "[2026-12-21 12:19:00][DEBUG] x I slot print_timing: id 0 | task 0 | n_gen = 100, tg = 50 t/s\n"
    "[2026-12-21 12:20:00][DEBUG] x I slot print_timing: id 0 | task 0 | prompt eval time =     400.00 ms /   150 tokens\n"
    "x I slot print_timing: id 0 | task 0 |        eval time =   60000.00 ms /  3000 tokens (20 ms per token)\n")
# local time 12:19:30 inside the window, 12:30:00 outside it
inside = __import__("datetime").datetime(2026, 12, 21, 12, 19, 30).astimezone().isoformat()
outside = __import__("datetime").datetime(2026, 12, 21, 12, 30, 0).astimezone().isoformat()
(d / "qwen4.power.jsonl").write_text(
    json.dumps({"timestamp": inside, "all_power": 40.0, "gpu_power": 30.0}) + "\n" +
    json.dumps({"timestamp": outside, "all_power": 2.0, "gpu_power": 0.1}) + "\n")
out = d / "r.json"
subprocess.run([sys.executable, str(Path(__file__).with_name("summarize.py")), str(d), str(out), "T"], check=True, capture_output=True)
m = {x["id"]: x for x in json.loads(out.read_text())["models"]}
q = m["qwen4"]
assert q["gen_s"] == 60.0 and q["tokens"] == 3000 and q["tps"] == 50.0, q
assert q["ttft_s"] == 0.4 and q["load_s"] == 6.7, q
assert q["avg_w"] == 40.0 and q["energy_wh"] == round(40 * 60 / 3600, 1), q
assert m["muse"]["status"] == "no result", m["muse"]
print("ok")
