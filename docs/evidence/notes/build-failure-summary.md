# Build Failure Summary

Generated from `upstream-probe/scripts/summarize_build_failures.py`.

Both upstream probes fail first in `mio` while building for `wasm32-unknown-unknown`:

```text
error: This wasm target is unsupported by mio. If using Tokio, disable the net feature.
```

This indicates that the naive upstream build pulls native Tokio networking into the browser target before reaching higher-level task client code.

