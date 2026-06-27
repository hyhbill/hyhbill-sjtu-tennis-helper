$ErrorActionPreference = "Stop"
$Node = "C:\Users\27085\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
$NodeModules = "C:\Users\27085\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules"
$PnpmModules = "C:\Users\27085\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules\.pnpm\node_modules"
$env:NODE_PATH = "$NodeModules;$PnpmModules"
& $Node ".\book.js" @args
