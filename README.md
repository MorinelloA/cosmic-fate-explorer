# Cosmic Fate Explorer

Does the universe expand forever, or does it end? The answer depends on a few measured numbers. This project will let you move them, and its answers will come with a proof: a small kernel, written in [Rattle](https://github.com/anthropics/rattle), checks each one, and a proof checker confirms that the kernel does what it claims.

**Under construction.** There is no web page yet, and no proved statement about cosmology. What exists is the ground to build on: a toolchain that is compiled from its pinned source, and checks that refuse a build without a real proof behind it.

| Folder | What is in it |
|---|---|
| [`kernel/`](kernel) | The verified part. Start with [`kernel/specs/Lib.antt`](kernel/specs/Lib.antt), which says what is claimed |
| [`toolchain/`](toolchain) | How Rattle and its proof checker AnTT are compiled, and the hashes that the result must have |
| [`.github/workflows/`](.github/workflows) | What runs on GitHub |

A proof here is about a model of the universe. It is never evidence about the real one.

## Licence

[Apache 2.0](LICENSE)
