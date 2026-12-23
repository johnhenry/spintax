# Spintax

> Previously published as `spintax` (last release 1.1.2, now deprecated).
> Renamed to `@johnhenry/spintax` and restarted at 0.0.0 on import into
> the @johnhenry family — a new address and era, not a maturity signal.

[![npm version](https://img.shields.io/npm/v/%40johnhenry%2Fspintax.svg)](https://www.npmjs.com/package/@johnhenry/spintax)
[![CI](https://github.com/johnhenry/spintax/actions/workflows/ci.yml/badge.svg)](https://github.com/johnhenry/spintax/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/%40johnhenry%2Fspintax.svg)](LICENSE)

<img src="https://raw.githubusercontent.com/johnhenry/spintax/main/logo.png" alt="Spintax Logo" style="width:256px; height:256px">

A combinatorial string generation library that creates all possible combinations from templates with variable elements.

Full documentation: [opensource.johnhenry.me/spintax](https://opensource.johnhenry.me/spintax/)

## Contents

- [Installation](#installation)
- [Key Features](#key-features)
- [Overview](#overview)
- [Basic Usage](#basic-usage)
- [Pattern Syntax](#pattern-syntax)
  - [Choices](#choices)
  - [Ranges](#ranges)
  - [Pattern Combinations](#pattern-combinations)
- [Whitespace Handling](#whitespace-handling)
- [Advanced Examples](#advanced-examples)
- [Iteration Order](#iteration-order)
- [Performance Considerations](#performance-considerations)
- [Best Practices](#best-practices)
- [Advanced API](#advanced-api)
- [Examples](#examples)
- [Browser Compatibility](#browser-compatibility)
- [License](#license)

## Installation

```bash
npm install @johnhenry/spintax
```

```javascript
import parse from "@johnhenry/spintax";
```

### Web Usage

You can also import the library directly in your HTML file using a CDN:

```html
<script type="module">
  import parse from "https://cdn.jsdelivr.net/npm/@johnhenry/spintax/src/index.mjs";
</script>
```

## Key Features

- **String pattern parsing**: Create string variations using intuitive pattern syntax
- **Combinatorial expansion**: Generate all possible combinations of variable elements
- **Memory-efficient**: Uses JavaScript iterators for lazy evaluation
- **Multiple variable types**: Choose from predefined options or numerical ranges

## Overview

Spintax is a JavaScript library for generating all possible combinations of template strings with variable elements. It uses a simple, intuitive pattern syntax (`{...}`) to define variables within templates.

## Basic Usage

```javascript
import parse from "@johnhenry/spintax";

// Basic usage with choices
const variations = parse("Hello, {world|friend|universe}!");

// Iterate through all combinations
for (const variation of variations) {
  console.log(variation);
}
// Output:
// Hello, world!
// Hello, friend!
// Hello, universe!

// With numerical ranges
const counts = parse("Count: {1,5}");
// Generates: "Count: 1", "Count: 2", "Count: 3", "Count: 4", "Count: 5"

// Multiple variables
const products = parse("{Product|Service} #{1,3} ({Standard|Premium})");
// Generates all combinations: "Product #1 (Standard)", "Product #1 (Premium)", etc.

// Back references
const associations = parse(
  "The {blue|straw|rasp}berries taste like {$0}berries"
);
// Generates all combinations with back references: "The blueberries taste like blueberries", "The strawberries taste like strawberries", "The raspberries taste like raspberries", etc.
```

## Pattern Syntax

### Choices

Define choices with the pipe (`|`) separator:

```javascript
parse("Color: {red|green|blue}");
// Generates: "Color: red", "Color: green", "Color: blue"
```

### Ranges

Define ranges with comma-separated numbers:

```javascript
parse("Value: {1,5}");
// Generates: "Value: 1", "Value: 2", "Value: 3", "Value: 4", "Value: 5"

// With step value
parse("Value: {0,10,2}");
// Generates: "Value: 0", "Value: 2", "Value: 4", "Value: 6", "Value: 8", "Value: 10"

// The end value is included even when the step overshoots it
parse("Value: {0,1,0.3}");
// Generates: "Value: 0", "Value: 0.3", "Value: 0.6", "Value: 0.9", "Value: 1"
```

Ranges only count up:

- A start greater than the end (`{5,1}`) is an empty range, so the whole
  template produces nothing.
- A step of zero or less, with the start not greater than the end
  (`{1,5,0}`, `{1,5,-1}`), throws a `RangeError`.

Each value is computed from its position (`start + i * step`) and rounded to
the number of decimal places in `start` and `step`.

### Pattern Combinations

Multiple patterns in a template will generate all possible combinations:

```javascript
parse("{small|large} {box|circle} in {red|blue}");
// Generates 8 combinations of size, shape and color
```

## Whitespace Handling

- In **range patterns** (containing numbers and commas), all whitespace is ignored
  - `{1,5}` is the same as `{ 1, 5 }`
- In **choices patterns** (with `|` separators), whitespace is preserved as part of the option
  - `{option1|option2}` is different from `{option1 |option2}`
  - In the second case, the first option is "option1 " (with a trailing space)

## Advanced Examples

### URL Generation

```javascript
parse("https://example.com/{products|users}/{1,5}");
// Generates:
// https://example.com/products/1
// https://example.com/products/2
// ...
// https://example.com/users/5
```

### API Testing

```javascript
parse("/api/v{1,3}/{users|items}/{1,100,10}");
// Generates:
// /api/v1/users/1
// /api/v1/users/11
// ...
// /api/v3/items/91
```

### Configuration Generation

Braces are structural everywhere and have no escape syntax, so JSON-shaped
templates need custom delimiters (otherwise the JSON's own `{`/`}` are
consumed as pattern markers):

```javascript
parse(
  '{"timeout": <1000,5000,1000>, "retries": <1,3>, "mode": "<strict|lenient>"}',
  { patternStart: "<", patternEnd: ">" }
);
// Generates valid JSON strings with all combinations of parameters
```

## Iteration Order

When multiple patterns are in a template, combinations are generated by iterating through the rightmost pattern first (inner loop), then the next one to the left, and so on:

```javascript
parse("The color is {red|green|blue}. The letter is {A|B|C}");

// Produces:
// The color is red. The letter is A
// The color is red. The letter is B
// The color is red. The letter is C
// The color is green. The letter is A
// The color is green. The letter is B
// The color is green. The letter is C
// The color is blue. The letter is A
// The color is blue. The letter is B
// The color is blue. The letter is C
```

## Performance Considerations

### Combinatorial Explosion

Be cautious when creating templates with many variable parts, as the number of combinations can grow exponentially:

- 3 variables with 4 options each: 4³ = 64 combinations
- 5 variables with 4 options each: 4⁵ = 1,024 combinations
- 10 variables with 4 options each: 4¹⁰ = 1,048,576 combinations

### Chunking for Large Result Sets

When dealing with extremely large sets of combinations, consider processing them in chunks:

```javascript
const template = parse("..."); // Large combination space
const iterator = template[Symbol.iterator]();
const chunkSize = 1000;

function processNextChunk() {
  let count = 0;
  let result;

  while (count < chunkSize && !(result = iterator.next()).done) {
    process(result.value);
    count++;
  }

  if (!result.done) {
    // Schedule next chunk processing
    setTimeout(processNextChunk, 0);
  }
}

processNextChunk();
```

## Best Practices

1. **Limit Pattern Count**: Keep the number of variable patterns reasonable to avoid combinatorial explosion
2. **Use Meaningful Options**: Create patterns that produce meaningful variations
3. **Process Lazily**: Process combinations lazily when dealing with large result sets

## Advanced API

While `parse` is the primary function exported from the library, there are additional utility functions available for more advanced use cases:

### Supporting Utilities

```javascript
import { parse, compile, range, count, choose } from "@johnhenry/spintax";
```

`parse` is also the default export. `parse` and `compile` return iterables,
not iterators: use `for...of` or spread, or call `[Symbol.iterator]()` to
step through by hand.

### Options

`parse`, `count` and `choose` accept an options object as their second
argument. Every value is matched literally.

| Option | Default | Controls |
| --- | --- | --- |
| `patternStart` | `{` | opening delimiter |
| `patternEnd` | `}` | closing delimiter (a pattern body cannot contain any of its characters) |
| `separatorRange` | `,` | separator between range bounds and step |
| `separatorChoices` | `\|` | separator between choices |
| `backReferenceMarker` | `$` | prefix of a back reference |

### `compile` Tagged Template Function

For programmatic template creation with JavaScript expressions:

```javascript
compile`Hello ${["world", "universe"]}!`;
```

Each expression can be an array, a `range()`, any object with a `values()`
method returning an iterable, or a single static value.

### `range(start, end, step = 1, includeEnd = true)`

Creates a numerical range generator:

```javascript
range(1, 5); // 1, 2, 3, 4, 5
range(0, 10, 2); // 0, 2, 4, 6, 8, 10
```

### `count(template)`

Counts the number of combinations a template would generate:

```javascript
count("Hello!"); // 1
count("Hello {world|people|nurse}!"); // 3
```

### `choose(template)`

Produces a function that returns a specific combination based on the indices passed to it, one per pattern (back references take none):

```javascript
const gen = choose("Hello {world|nurse}!");
gen(0); // "Hello world!"
gen(1); // "Hello nurse!"
```

Omitting the index returns a random combination:

```javascript
gen(); // "Hello world!" or "Hello nurse!"
```

Indices are not validated: an out-of-range index puts `undefined` in the
output. Ranges are read by index, so large ranges are not expanded.

## Examples

Runnable, commented examples live in [`examples/`](./examples/README.md) —
run them all with `npm run examples`:

1. [Generate every variation](./examples/01-generate-every-variation.mjs) — basic parsing, cross products, iteration order
2. [Step through number ranges](./examples/02-step-through-number-ranges.mjs) — steps, decimals, the always-included end value
3. [Echo choices with back references](./examples/03-echo-choices-with-backrefs.mjs) — `{$n}` semantics and edge cases
4. [Count and pick without expanding](./examples/04-count-and-pick-without-expanding.mjs) — `count`/`choose` on huge spaces
5. [Reuse compiled templates](./examples/05-reuse-compiled-templates.mjs) — `compile`, re-iteration, chunked draining

## Browser Compatibility

The library uses modern JavaScript features:

- Template literals
- Generator functions
- Iterable protocol

## License

MIT
