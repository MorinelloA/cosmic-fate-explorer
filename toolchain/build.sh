#!/bin/bash
# Compiles Rattle from its pinned source, with upstream's own steps in upstream's order (rattle/bootstrap.sh).
# One thing is added: a stage that an earlier run finished is not repeated. The whole takes about five hours, and a
# GitHub job ends after six, so it has to be able to go on in another one.
#
# Runs in the `builder` image. /src/rattle/build has to outlast the container. At the end build/out holds the programs
# rattle, antt and antt-core.
set -euo pipefail
shopt -s inherit_errexit
cd /src/rattle

stage() { # NUMBER COMMAND
  if [ -e "build/finished/$1" ]; then echo "== stage $1: finished by an earlier run"; return; fi
  echo "== stage $1: begins"
  local began=$SECONDS
  "$2" "$1"
  touch "build/finished/$1"
  echo "== stage $1: finished in $((SECONDS - began)) s"
}

antt_itself() { build_antt; generate_sources; bootstrap/mounts/generate.sh; }
without_prover() { compile_with_antt build/stage1/bootstrap; }
with_prover() {
  compile_with_prover build/stage1/bootstrap build/stage2
  build_image
  link build/stage1/bootstrap build/stage2 rattle --image "$image"
}
quick() {
  optimize build/stage2/rattle build/stage3
  link build/stage2/rattle build/stage3 rattle --image "$image"
}
optimized() {
  optimize "build/stage$(($1 - 1))/rattle" "build/stage$1" -O3 --profile compiler/cli/rattle/profile.txt
  link "build/stage$(($1 - 1))/rattle" "build/stage$1" rattle --image "$image"
}
# AnTT's second kernel. It is no part of the compiler, so upstream's steps leave it out.
second_kernel() {
  env --unset=RUSTFLAGS --unset=RUSTC_WRAPPER --chdir=../antt \
    cargo build --release --locked --package antt-core --target-dir "$PWD/build/second-kernel"
}

mkdir -p build/finished build/out build/stage{1..5}
source bootstrap/steps.sh
export ANTT_CACHE_DIR=$PWD/build/stage1/antt-cache

stage 0 antt_itself
stage 1 without_prover
stage 2 with_prover
stage 3 quick
stage 4 optimized
stage 5 optimized
stage 6 second_kernel

# Upstream's own test: the compiler that was compiled by itself compiles itself to the same bytes.
diff --recursive --brief build/stage4 build/stage5
install build/stage5/rattle build/cargo/release/antt build/second-kernel/release/antt-core build/out/
sha256sum build/out/*
