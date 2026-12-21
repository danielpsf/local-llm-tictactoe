"""Builds a results JSON for one machine from the files that tools/bench-machine.sh writes.
Usage (repo root): python3 tools/summarize.py <run-dir> <out.json> "<machine title>"
Generation time and token counts come from the llama.cpp lines in the LM Studio server log.
Power is the mean macmon all_power (the metric the Mac Studio dashboard uses) between the
first and last llama.cpp timing line of the run. Test: tools/test_summarize.py
"""
import json, re, sys, datetime as dt
from pathlib import Path

run, out, title = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
NAMES = {"qwen4": "Qwen4 35B-A3B", "muse": "Muse Glimmer", "inkling": "Inkling 2 Mini"}
SIZE_GB = {"qwen4": 30.5, "muse": 18.2, "inkling": 18.1}


def read(p):
    return p.read_text(errors="replace") if p.exists() else ""


models = []
for tag, name in NAMES.items():
    log = read(run / f"{tag}.server.log")
    m = re.findall(r"(?<!prompt )eval time =\s*([\d.]+) ms /\s*(\d+) tokens", log)
    if not m:
        models.append({"id": tag, "name": name, "status": "no result"})
        continue
    gen_s, toks = float(m[-1][0]) / 1000, int(m[-1][1])
    p = re.findall(r"prompt eval time =\s*([\d.]+) ms", log)
    stamps = [dt.datetime.strptime(t, "%Y-%m-%d %H:%M:%S")
              for t in re.findall(r"^\[(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\]\[DEBUG\].*print_timing", log, re.M)]
    t0, t1 = stamps[0] - dt.timedelta(seconds=5), stamps[-1]
    watts, gpu = [], []
    for line in read(run / f"{tag}.power.jsonl").splitlines():
        try:
            s = json.loads(line)
        except ValueError:
            continue
        ts = dt.datetime.fromisoformat(s["timestamp"]).astimezone().replace(tzinfo=None)
        if t0 <= ts <= t1:
            watts.append(s["all_power"]); gpu.append(s["gpu_power"])
    load = re.search(r"load_s ([\d.]+)", read(run / f"{tag}.metrics"))
    avg_w = sum(watts) / len(watts) if watts else None
    models.append({
        "id": tag, "name": name, "gen_s": round(gen_s, 1), "tokens": toks, "tps": round(toks / gen_s, 1),
        "ttft_s": round(float(p[-1]) / 1000, 2) if p else None,
        "load_s": round(float(load.group(1)), 1) if load else None, "mem_gb": SIZE_GB[tag],
        "avg_w": round(avg_w, 1) if avg_w else None,
        "avg_gpu_w": round(sum(gpu) / len(gpu), 1) if gpu else None,
        "energy_wh": round(avg_w * gen_s / 3600, 1) if avg_w else None, "power_samples": len(watts),
    })
out.write_text(json.dumps({
    "title": title,
    "subtitle": "LM Studio, llama.cpp, GGUF builds, 32K context. One model in memory at a time.",
    "footnote": "Times and speeds come from the llama.cpp engine log. Size is the model weights in memory.",
    "models": models}, indent=2))
print(json.dumps(models, indent=1))
