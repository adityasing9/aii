# AII — AI Terminal Assistant

A lightweight, zero-dependency Node.js CLI assistant for students, programmers, and everyday learning. Launch it anywhere with `npx ask-aii` — no API key setup or account creation required while anonymous provider access is available.

> **Disclaimer:** AII is an independent open-source CLI tool. It is **not** an official OpenAI, Google, or Pollinations product. Prompts are sent to an external anonymous AI provider (`https://text.pollinations.ai/`).

---

## Features

- **Zero-config startup:** Run immediately via `npx ask-aii` or `npx -y ask-aii`.
- **Study Assistant (`/study`, `--study`):** Tailored for AI, ML, Data Science, Math, Computer Networks, Operating Systems, DBMS, Data Structures, Algorithms, Software Engineering, and General Knowledge (supports 2/5/10-mark exam answers, definitions, step-by-step solutions, revision notes, and practice questions).
- **Programming Assistant (`/code`, `--code`):** Generates and explains code in Python, C, C++, Java, JavaScript, TypeScript, SQL, HTML, CSS, Bash, and PowerShell without automatically executing code or modifying your files.
- **Interactive & Single-Shot Modes:** Chat interactively with session memory, run one-off CLI queries, or pipe input in scripts and notebooks.
- **Clean Terminal UI:** Word-wrapped responses, readable code blocks, automatic color/Unicode detection, `--plain` ASCII mode, and graceful `Ctrl+C` / `Ctrl+D` handling.
- **Zero Runtime Dependencies:** Built strictly on native Node.js (`>=22`) APIs.

---

## Quick Start

```bash
npx -y ask-aii
```

Or install globally:

```bash
npm install -g ask-aii
aii
```

---

## Usage Examples

### Interactive Mode

```text
╔══════════════════════════════════════╗
║                 AII                  ║
║       Your AI Terminal Assistant     ║
╚══════════════════════════════════════╝

  Study • Code • Learn • Explore

  Type /help for available commands.
  Type /exit to quit.

You > Explain Naive Bayes algorithm

AII > Naive Bayes is a probabilistic classification algorithm
      based on Bayes' theorem...
```

### Single-Question & Piped Modes

```bash
npx ask-aii "Explain machine learning"
npx ask-aii --code "Write a Python calculator"
npx ask-aii --study "Explain DBMS normalization"
npx ask-aii --short "What is an operating system?"
echo "Explain HTTP status codes" | npx ask-aii --short
```

---

## Interactive Commands

| Command | Function |
|---|---|
| `/help` | Show available commands |
| `/exit` | Exit application (also `exit` or `quit`) |
| `/clear` | Clear terminal |
| `/new` | Start a new conversation (clears session memory) |
| `/history` | Show current session conversation history |
| `/study` | Enable study mode |
| `/code` | Enable programming mode |
| `/general` | Enable general mode |
| `/short` | Enable concise answers |
| `/normal` | Enable normal answers |
| `/detail` | Enable detailed answers |
| `/model` | Show or select supported model aliases |
| `/about` | Display application & privacy information |
| `/version` | Display installed version |

---

## CLI Options

| Flag | Description |
|---|---|
| `--study` | Enable study mode |
| `--code` | Enable programming mode |
| `--general` | Use general assistant mode (default) |
| `--short` | Request concise answers |
| `--normal` | Request balanced answers (default) |
| `--detail` | Request detailed step-by-step explanations |
| `--model <alias>` | Select model alias (default: `openai`) |
| `--plain` | Plain-text output without banners, colors, or spinners |
| `--no-color` | Disable colored output |
| `-h`, `--help` | Show help message |
| `-v`, `--version` | Show version number |

---

## Supported Environments

- Windows CMD, Windows PowerShell, Windows Terminal
- Linux & macOS terminals
- SSH remote sessions
- VS Code integrated terminal
- Jupyter Terminal & non-interactive Jupyter Notebook shell commands (`!npx -y ask-aii --short "..."`)

Requires **Node.js 22 or newer**.

---

## Running in Jupyter (Windows, Linux, macOS, Android Termux)

### 1. Jupyter Notebook / JupyterLab Cells (Non-Interactive)

Use `!` in any Python notebook cell to ask a single question (prints clean plain-text output without banners or spinners):

```python
!npx -y ask-aii --short "Explain DBMS normalization"
!npx -y ask-aii --code "Write a Python binary search"
!npx -y ask-aii --study "Explain Bayes theorem for 5 marks"
```

Or capture the response in Python:

```python
import subprocess

answer = subprocess.check_output(
    ["npx", "-y", "ask-aii", "--short", "What is TCP/IP?"],
    text=True
)
print(answer)
```

### 2. Jupyter Terminal (Interactive Chat)

In JupyterLab (**File → New → Terminal**) or Classic Notebook (**New → Terminal**), launch the full interactive session:

```bash
npx -y ask-aii
```

### 3. Platform Setup Notes

- **Windows:**
  1. Install Node.js 22+ (e.g., `winget install OpenJS.NodeJS.LTS` or from nodejs.org).
  2. Restart Jupyter so its `PATH` picks up `node` and `npx`.
  3. In notebook cells (`cmd.exe`), wrap prompts in double quotes: `!npx -y ask-aii --short "Explain HTTP"`.

- **Linux:**
  1. Install Node.js 22+ (via `nvm install 22` or NodeSource/distro packages) and verify `node -v`.
  2. Start `jupyter lab` or `jupyter notebook` from that shell so `npx` is on `PATH`.
  3. Use `!npx -y ask-aii --short "..."` in cells, `%%bash` with piped input, or `npx -y ask-aii` in Jupyter Terminal.

- **macOS:**
  1. Install Node.js 22+ (e.g., `brew install node` or `nvm install 22`) and verify `node -v`.
  2. Start Jupyter from Terminal and run `!npx -y ask-aii --short "..."` in a cell or `npx -y ask-aii` in Jupyter Terminal.

- **Android (Termux):**
  1. Install Termux (from F-Droid or GitHub Releases) and update packages:
     ```bash
     pkg update && pkg upgrade -y
     pkg install -y nodejs-lts python
     pip install notebook
     ```
  2. Confirm Node.js is 22+ with `node -v`.
  3. Start Jupyter without a browser and open the printed `http://localhost:8888/...` URL in your Android browser:
     ```bash
     jupyter notebook --no-browser
     ```
  4. Run `!npx -y ask-aii --short "Explain Big-O notation"` in a notebook cell, or open **New → Terminal** in Jupyter (or another Termux session) and run `npx -y ask-aii` (add `--plain` if you prefer ASCII-only formatting on mobile).

---

## API Limitations & Privacy

- **External Provider:** Prompts (along with bounded in-session conversation context) are sent over HTTPS to `https://text.pollinations.ai/`.
- **Do Not Share Sensitive Data:** Never submit passwords, API keys, private source code, or personal/confidential information.
- **No Persistent Disk Storage:** Session conversation history stays in memory only and is cleared when you run `/new` or exit.
- **Availability & Rate Limits:** Free anonymous access is subject to provider availability, rate limits (`HTTP 429`), and quota/tier policies (`HTTP 402`). AII does not guarantee unlimited free access or a specific underlying model.

---

## Troubleshooting

- **`Native fetch is unavailable` / Node version error:** Upgrade to Node.js 22+ (`node -v`).
- **Garbled box characters on older terminals:** Run `aii --plain` or set `AII_ASCII=1`.
- **HTTP 429 (Rate Limited):** Wait a few seconds before sending another prompt.
- **HTTP 402 / 503:** The anonymous provider has temporarily restricted quota or is unavailable; try again later.

---

## Contributing

1. Fork the repository and create a feature branch.
2. Run `npm test` to ensure all automated tests pass.
3. Submit a pull request with a clear description of your changes.

---

## License

MIT — see [LICENSE](./LICENSE).
