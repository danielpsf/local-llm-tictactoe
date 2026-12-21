# Five local models, one tic-tac-toe prompt

At Grover, a Mac Studio builds our mobile apps. We moved that work in-house from a hosted CI service to cut cost and build time. Renç Sarıdoğan describes the move in [this post](https://www.linkedin.com/posts/rencsaridogan_in-our-continuous-effort-to-enhance-cicd-ugcPost-7210920162999390209-G3oS).

The builds do not use the machine all day. We now study how to use the idle time for AI research with models that run on the machine itself. This repository holds the first comparison: 5 open-weight models got the same prompt, and we measured the speed, the cost in power and memory, and the quality of the result.

![How the comparison ran](media/diagram.png)

## The machine

- Mac Studio, Apple M2 Ultra, 128 GB unified memory.
- LM Studio 0.4.29 with the llama.cpp engine. All 5 models are GGUF builds.
- The same machine runs the mobile CI jobs. CI always has priority.

## The models

| Model | Maker | Type | Build | Size in memory |
| --- | --- | --- | --- | --- |
| Muse Glimmer | Meta | 28B dense | Q4_K_M | 18 GB |
| Qwen 3.8 Flash Next | Alibaba | Mixture of experts (MoE) | Q3_K_XL | 90 GB |
| Qwen4 35B-A3B | Alibaba | MoE, 3B active | Q4_K_M | 37 GB |
| Mistral 5 Nano (preview) | Mistral AI | MoE, 95B total, 7B active | GGUF preview | 63 GB |
| Inkling 2 Mini | Thinking Machines | 26B | Q4_K_M | 18 GB |

Each model reasons before it answers. We used the default sampling settings of each model.

## How we ran it

1. Each model got the same prompt. The prompt asks for one HTML file with a full tic-tac-toe game. The game must have 2 modes (2 players, and a computer opponent that never loses). It must also detect wins and draws, highlight the winning line, keep a score, and work with a mouse and a keyboard. The full prompt is in [`tools/run.sh`](tools/run.sh).
2. The models ran one after the other, with one model in memory at a time. Two models never shared the GPU, so no run slowed down another run.
3. Before each run, a script made sure that no CI job was active. A run with a CI job in progress would give wrong speed numbers and would slow down the build.
4. Each model got a context of 32 768 tokens.
5. LM Studio recorded the load time, the time to the first token, the tokens generated and the speed. The times in this report come from the engine log, so they exclude any time that the CLI spent before the prompt went to the model.
6. A Grafana dashboard recorded the power, GPU load and memory of the machine during each run.

## How we tested the games

A script ([`tools/test.js`](tools/test.js)) loads each game in a headless browser engine and plays it.

- It plays every possible sequence of human moves against the computer opponent. Then it counts the games that the computer loses.
- It also plays 3 000 games with random human moves against each computer. 3 games pick a random move when moves have equal value, so a replay of a fixed sequence does not always give the same board. For those 3 games, the random games are the reliable count.
- It presses Restart while the computer "thinks", and again just after a game ends. A correct game starts a clean board each time.

Claude Opus then read each file and reviewed the code, the accessibility and the user interface.

## Results

![Speed and size per model](media/charts.png)

| Model | Time to write the game | Tokens generated | Speed | Power during the run | Energy |
| --- | --- | --- | --- | --- | --- |
| Muse Glimmer | 179 s | 4 290 | 24.1 tok/s | 104 W | 5.2 Wh |
| Qwen 3.8 Flash Next | 670 s | 25 592 | 38.2 tok/s | 59 W | 11.0 Wh |
| Qwen4 35B-A3B | 62 s | 4 024 | 65.4 tok/s | 49 W | 0.8 Wh |
| Mistral 5 Nano | 546 s | 20 938 | 38.3 tok/s | 71 W | 10.8 Wh |
| Inkling 2 Mini | 4 075 s | 27 595 | 6.8 tok/s | 77 W | 87.2 Wh |

Power is the average draw of the whole machine during the generation. The idle draw is approximately 2 W. Energy is the average power multiplied by the generation time. Most tokens are the reasoning of the model before it writes the HTML.

### Game quality

| Model | Computer never loses | Restart during the computer turn | Keyboard | Opus score |
| --- | --- | --- | --- | --- |
| Muse Glimmer | Yes, 0 losses in 569 games | Defect: the computer moves 2 times | Keys 1 to 9 and R | 7 of 10 |
| Qwen 3.8 Flash Next | Yes, 0 losses in 521 games | Correct | Arrow keys, keys 1 to 9 | 9 of 10 |
| Qwen4 35B-A3B | No, 1 493 losses in 3 000 random games | Correct | Arrow keys | 4 of 10 |
| Mistral 5 Nano | Yes, 0 losses in 3 000 random games | Correct | Arrow keys, Home and End | 9 of 10 |
| Inkling 2 Mini | Yes, 0 losses in 3 000 random games | Correct | Arrow keys, Home and End, keys 1 to 9 | 9 of 10 |

#### Muse Glimmer

The game is complete and the computer plays perfectly. One defect remains: if you press Restart in the 350 ms before the computer moves, the old timer still fires. The computer then plays 2 moves on the new board.

![Muse Glimmer game](media/muse-play.gif)

#### Qwen 3.8 Flash Next

This game has the best structure of the set. A token cancels any old computer move after a restart. Each mode keeps its own score. Screen readers get a label for each cell and a live status line. The cost was the longest reasoning of all models: 25 592 tokens and 11 minutes.

![Qwen 3.8 Flash Next game](media/qwen-play.gif)

#### Qwen4 35B-A3B

Qwen4 was the fastest model by a large margin. Its game looks good, but the computer opponent can lose, so it fails the main requirement. The search stops early when it finds a line that loses, even on the computer turn, and the cache key ignores the search depth. A human can win with 3 moves: corner, center, opposite corner.

![Qwen4 35B-A3B game: the human wins](media/qwen4-play.gif)

#### Mistral 5 Nano

Mistral wrote the largest file of the set (1 041 lines) and one of the best games. It cancels the computer timer on restart and on mode change. The arrow keys move the focus between cells, and each cell has a full label for screen readers. The game draws X and O with CSS from a data attribute.

![Mistral 5 Nano game](media/mistral5-play.gif)

#### Inkling 2 Mini

Inkling made the most polished game. It draws the marks as SVG, animates the winning line and shows the result in an overlay. It also has optional sound and keeps a score for each mode. The computer never lost, and a restart always gives a clean board.

The cost was the highest of the set: 68 minutes and 87 Wh for one game. During the run, the GPU drew less than 15 W while the whole machine drew 77 W on average. This indicates that llama.cpp ran most of this model on the CPU, which explains the speed of 6.8 tok/s.

![Inkling 2 Mini game](media/inkling-play.gif)

### The machine during the runs

![Power of the Mac Studio during the comparison, from Grafana](media/grafana-power.png)

The green line is the power of the whole machine. The yellow line is the GPU. From left to right, the blocks are the runs in this order:

1. Muse Glimmer
2. Qwen 3.8 Flash Next
3. Qwen4 35B-A3B, the short spike at the start of the next block
4. Mistral 5 Nano
5. Inkling 2 Mini

The low block between Qwen 3.8 and Qwen4 is a model download, with no generation. The block between Mistral and the long Inkling run is a first Inkling attempt with the wrong context size (1 million tokens). We stopped that attempt and do not count it.

## What we learned

- The length of the reasoning decides the time more than the speed of the model. Qwen 3.8 Flash Next generates 1.6 times faster than Muse Glimmer, but it took 3.7 times longer because it wrote 6 times more tokens.
- The fastest result was not a usable result. Qwen4 finished in 62 s, and its game breaks the one rule that the prompt marks as a must.
- A small model is not always a fast model. Inkling 2 Mini has the same size in memory as Muse Glimmer (18 GB), but it ran mostly on the CPU and took 23 times longer.
- A test that plays the game finds defects that a code review can miss. The Muse defect and the Qwen4 defect both look correct in a quick read.
- One run per model is a small sample. The models use random sampling, so a second run can give different code.

## Files

| Path | Content |
| --- | --- |
| [`games/`](games) | The HTML file that each model wrote, unchanged. Open one in a browser to play. |
| [`results/transcripts/`](results/transcripts) | The full output of each model, with its reasoning. |
| [`tools/run.sh`](tools/run.sh) | Loads one model, sends the prompt and records the metrics. |
| [`tools/test.js`](tools/test.js) | Plays each game and counts the losses. Needs `jsdom`. |
| [`tools/gif.js`](tools/gif.js) | Records one game against the computer as a GIF. Needs Google Chrome and `ffmpeg`. |
| [`tools/charts.js`](tools/charts.js), [`tools/shot.js`](tools/shot.js) | Draw the charts and render them to PNG. |

To run the game tests:

```sh
npm install
node tools/test.js
```
