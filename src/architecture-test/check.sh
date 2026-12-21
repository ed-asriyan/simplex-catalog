#!/bin/sh
# The project's architecture check: the rules of the method's *Components and glue*, on the source of every
# module of `src/` (each component's ports and implementation, and the apps), one check per language of the code.
set -e
cd "$(dirname "$0")"
(cd rust && cargo test --quiet)
(cd typescript && node --test architecture.test.ts)
