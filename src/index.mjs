/**
 * Cartesian Template - Combinatorial String Generator
 *
 * A library for generating all possible combinations of template strings
 * with variable elements.
 */

/**
 * Base class for all generators
 * @typedef {import('../types').CartesianGenerator} CartesianGenerator
 */
class Generator {
  /**
   * Returns an iterable of all possible values
   * @returns {Iterable<any>}
   */
  values() {
    throw new Error("Method not implemented");
  }
  [Symbol.iterator]() {
    return this.values();
  }

  /**
   * Returns the number of values this generator produces, without
   * materializing them. Subclasses that can compute this analytically
   * should override it. The default falls back to full enumeration, which
   * is fine for generator types that are inherently bounded/cheap (e.g.
   * literal option lists) but should be avoided for anything that can
   * represent an arbitrarily large numeric range.
   * @returns {number}
   */
  size() {
    let count = 0;
    for (const _ of this.values()) count++;
    return count;
  }
}

/**
 * Generator for choices between multiple string or number options
 * @implements {CartesianGenerator<string|number>}
 */
class ChoicesGenerator extends Generator {
  /**
   * @param {Array<string|number>} options - The choices to select from
   * @example
   * new ChoicesGenerator(['red', 'green', 'blue'])
   */
  constructor(options) {
    super();
    this.options = options;
  }

  /**
   * Returns all possible values for this choice
   * @returns {Iterable<string|number>}
   */
  *values() {
    for (const option of this.options) {
      yield option;
    }
  }

  /**
   * @returns {number} The number of options (O(1))
   */
  size() {
    return this.options.length;
  }
}

/**
 * Number of digits after the decimal point in a number's shortest form
 * @param {number} value
 * @returns {number}
 * @private
 */
function decimalPlaces(value) {
  const [, fraction = "", exponent = "0"] = /(?:\.(\d+))?(?:e([+-]\d+))?$/.exec(
    String(value)
  );
  return Math.max(0, fraction.length - Number(exponent));
}

/**
 * Generator for numerical ranges
 * @implements {CartesianGenerator<number>}
 */
class RangeGenerator extends Generator {
  /**
   * @param {number} start - Starting value (inclusive)
   * @param {number} end - Ending value (inclusive)
   * @param {number} step - Increment between values
   * @param {boolean} [includeEnd=true] - Always include the end value even if not divisible by step
   * @throws {RangeError} If step is zero or negative and start <= end, since
   * such a range would never finish
   * @example
   * new RangeGenerator(1, 10, 2) // 1, 3, 5, 7, 9, 10
   * new RangeGenerator(1, 10, 3, true) // 1, 4, 7, 10
   */
  constructor(start, end, step = 1, includeEnd = true) {
    super();
    if (step <= 0 && start <= end) {
      throw new RangeError(
        `Range step must be greater than 0, got ${step} (range ${start} to ${end})`
      );
    }
    this.start = start;
    this.end = end;
    this.step = step;
    this.includeEnd = includeEnd;
  }

  /**
   * Describes the range: how many values lie on the step grid, whether the
   * last of those is the end value, and whether the end must be appended.
   * Values are computed from their index (start + i * step), rounded to the
   * decimal places of start and step, so floating-point error does not
   * accumulate.
   * @private
   */
  grid() {
    const { start, end, step, includeEnd } = this;
    if (!(start <= end)) {
      return { length: 0, endsOnGrid: false, appendEnd: false };
    }

    const places = Math.max(decimalPlaces(start), decimalPlaces(step));
    const valueOf = (i) => {
      if (i === 0) return start;
      const value = start + i * step;
      return places > 0 && places <= 100
        ? Number(value.toFixed(places))
        : value;
    };

    const quotient = (end - start) / step;
    if (Number.isNaN(quotient)) {
      return { valueOf, length: 1, endsOnGrid: false, appendEnd: false };
    }

    // Allow a few units of floating-point error when deciding whether the
    // grid lands on the end (integer grids are exact).
    const tolerance =
      places === 0
        ? 0
        : Math.min(
            step / 2,
            4 * Number.EPSILON * Math.max(Math.abs(start), Math.abs(end))
          );
    let last = Math.round(quotient);
    const endsOnGrid = Math.abs(valueOf(last) - end) <= tolerance;
    if (!endsOnGrid && valueOf(last) > end) last--;

    return {
      valueOf,
      length: last + 1,
      endsOnGrid,
      appendEnd: includeEnd && !endsOnGrid,
    };
  }

  /**
   * Returns all values in this range
   * @returns {Iterable<number>}
   */
  *values() {
    const { valueOf, length, endsOnGrid, appendEnd } = this.grid();
    for (let i = 0; i < length; i++) {
      yield endsOnGrid && i === length - 1 ? this.end : valueOf(i);
    }

    // If includeEnd is true and the last value wasn't included due to step,
    // include the end value explicitly
    if (appendEnd) {
      yield this.end;
    }
  }

  /**
   * Computes the number of values this range produces analytically
   * (i.e. without enumerating them). This is what makes count() safe to call
   * on arbitrarily large ranges (e.g. {1,1000000000}) — it's O(1) instead
   * of O(range size).
   * @returns {number}
   */
  size() {
    const { length, appendEnd } = this.grid();
    return appendEnd ? length + 1 : length;
  }

  /**
   * Returns the value at an index without enumerating the range, or
   * undefined if the index is not an integer within it (the same result as
   * indexing an array)
   * @param {number} index
   * @returns {number|undefined}
   */
  at(index) {
    const i = Number(index);
    if (!Number.isInteger(i) || i < 0 || String(i) !== String(index)) {
      return undefined;
    }
    const { valueOf, length, endsOnGrid, appendEnd } = this.grid();
    if (i < length) {
      return endsOnGrid && i === length - 1 ? this.end : valueOf(i);
    }
    return appendEnd && i === length ? this.end : undefined;
  }
}

/**
 * Represents a non-generator placeholder for static values
 * @private
 */
class StaticGenerator {
  /**
   * @param {any} value - The static value
   */
  constructor(value) {
    this.value = value;
  }

  /**
   * @returns {Iterable<any>}
   */
  *values() {
    yield this.value;
  }

  /**
   * @returns {number} Always 1 (O(1))
   */
  size() {
    return 1;
  }
}

/**
 * Creates a cartesian product of all provided generators.
 *
 * This is a lazy, odometer-style implementation: each generator's iterator
 * is pulled forward-only, and values are cached per-position only as far as
 * they've actually been visited. Rewinding a position (the "carry" step of
 * the odometer) replays from that position's cache instead of re-invoking
 * `.values()` or re-enumerating. This means:
 *   - Getting the first combination only pulls ONE value from each
 *     generator, regardless of how large any individual generator is.
 *   - No generator is ever required to be fully materialized up front —
 *     only generators that are iterated all the way through end up fully
 *     cached, and only as a byproduct of actually visiting every value.
 *
 * @param {Array<CartesianGenerator>} generators - List of generators to combine
 * @returns {Generator<Array<any>>} Generator of all combinations
 * @private
 */
function* cartesianProduct(generators) {
  const n = generators.length;

  // For zero generators, yield an empty combination
  if (n === 0) {
    yield [];
    return;
  }

  // For one generator, yield each value as a single-element array
  if (n === 1) {
    for (const value of generators[0].values()) {
      yield [value];
    }
    return;
  }

  // Per-position lazy state: an iterator pulled forward-only, a cache of
  // values seen so far (so a position can be "rewound" via its index
  // without re-materializing anything), and whether it's been exhausted.
  const iterators = new Array(n);
  const caches = new Array(n);
  const exhausted = new Array(n).fill(false);
  for (let i = 0; i < n; i++) caches[i] = [];

  // Ensures caches[pos] has a value at `idx`, pulling from the generator's
  // iterator only as far as needed. Returns false if the generator has
  // fewer than idx + 1 values.
  function ensureIndex(pos, idx) {
    const cache = caches[pos];
    if (idx < cache.length) return true;
    if (exhausted[pos]) return false;
    if (!iterators[pos]) {
      iterators[pos] = generators[pos].values()[Symbol.iterator]();
    }
    while (cache.length <= idx) {
      const { value, done } = iterators[pos].next();
      if (done) {
        exhausted[pos] = true;
        return false;
      }
      cache.push(value);
    }
    return true;
  }

  const indices = new Array(n).fill(0);

  // If any generator is empty, there are no combinations at all.
  for (let pos = 0; pos < n; pos++) {
    if (!ensureIndex(pos, 0)) return;
  }

  while (true) {
    const combination = new Array(n);
    for (let pos = 0; pos < n; pos++) {
      combination[pos] = caches[pos][indices[pos]];
    }
    yield combination;

    // Advance like an odometer: bump the rightmost position (it varies
    // fastest, matching the original nested-loop order); if it overflows,
    // reset it to 0 and carry into the position to its left.
    let pos = n - 1;
    while (pos >= 0) {
      if (ensureIndex(pos, indices[pos] + 1)) {
        indices[pos]++;
        break;
      }
      indices[pos] = 0;
      pos--;
    }
    if (pos < 0) return; // Every position overflowed: fully enumerated.
  }
}

/**
 * Creates a generator that yields numbers within a specified range
 * @param {number} start - Starting value (inclusive)
 * @param {number} end - Ending value (inclusive)
 * @param {number} [step=1] - Increment between values
 * @param {boolean} [includeEnd=true] - Always include the end value even if not divisible by step
 * @returns {CartesianGenerator<number>}
 * @example
 * range(1, 5, 1) // yields 1, 2, 3, 4, 5
 * range(0, 10, 3, true) // yields 0, 3, 6, 9, 10 (note 10 is included)
 */
const range = (start, end, step = 1, includeEnd = true) =>
  new RangeGenerator(start, end, step, includeEnd);

/**
 * Tagged template function that processes template strings with embedded generators
 * @param {TemplateStringsArray} strings - String parts
 * @param {...any} expressions - Expressions that may contain generators
 * @returns {Iterable<string>}
 * @example
 * compile`Hello ${['world', 'universe']}!`
 */
function compile(strings, ...expressions) {
  const generators = expressions.map((expr) =>
    expr instanceof Generator || Array.isArray(expr)
      ? expr
      : typeof expr?.values === "function"
      ? expr
      : new StaticGenerator(expr)
  );

  return {
    /**
     * Iterator implementation
     */
    [Symbol.iterator]: function* () {
      for (const combination of cartesianProduct(generators)) {
        let result = strings[0];
        for (let i = 0; i < combination.length; i++) {
          result += combination[i] + strings[i + 1];
        }
        yield result;
      }
    },
  };
}

/**
 * Escapes a string so that it matches literally in a regular expression
 * @param {string} text
 * @returns {string}
 * @private
 */
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Escapes a string for use inside a regular expression character class
 * @param {string} text
 * @returns {string}
 * @private
 */
const escapeCharacterClass = (text) => text.replace(/[\]\\^-]/g, "\\$&");

/**
 * Matches the run of separators at the end of a pattern
 * @param {string} separator
 * @returns {RegExp}
 * @private
 */
function trailingSeparators(separator) {
  const literal = escapeRegExp(separator);
  // A group is only needed for longer separators, and is slower to match
  return new RegExp(separator.length === 1 ? `${literal}+$` : `(?:${literal})+$`);
}

/**
 * Determines if a pattern contains only numeric values and commas (a range pattern)
 * @param {string} pattern - The pattern to check
 * @param {string} separator - The separator character
 * @returns {boolean} True if the pattern is a range pattern, false otherwise
 * @private
 */
function isRangePattern(pattern, separator = ",") {
  // First, remove all whitespace for checking
  const noWhitespace = pattern.replace(/\s+/g, "");

  // Remove trailing commas if present
  const separatorPattern = trailingSeparators(separator);
  const trimmedPattern = noWhitespace.replace(separatorPattern, "");

  // Must have at least one comma to be a range
  if (!trimmedPattern.includes(separator)) {
    return false;
  }

  // Split by commas and check each part is a valid number
  const parts = trimmedPattern.split(separator);

  // Range patterns must have 2 or 3 parts
  if (parts.length < 2 || parts.length > 3) {
    return false;
  }

  // Each part must be a valid number
  return parts.every((part) => {
    // Empty parts (from multiple commas) are not valid
    if (part === "") return false;
    // Check if it's a valid number
    return !isNaN(parseFloat(part)) && isFinite(Number(part));
  });
}

/**
 * Parses a range pattern into start, end, and optional step values
 * @param {string} pattern - The range pattern to parse
 * @param {string} separator - The separator character
 * @returns {[number, number, number]} Array with [start, end, step]
 * @private
 */
function parseRangePattern(pattern, separator = ",") {
  // Remove all whitespace
  const noWhitespace = pattern.replace(/\s+/g, "");

  // Remove trailing commas
  const separatorPattern = trailingSeparators(separator);
  const trimmedPattern = noWhitespace.replace(separatorPattern, "");

  // Split by comma and convert to numbers
  const parts = trimmedPattern.split(separator).map((part) => Number(part));

  const start = parts[0];
  const end = parts[1];
  const step = parts.length > 2 ? parts[2] : 1;

  return [start, end, step];
}

/**
 * Parses a choices pattern, preserving whitespace in the options
 * @param {string} pattern - The choices pattern to parse
 * @param {string} separator - The separator character
 * @returns {string[]} Array of choice options
 * @private
 */
function parseChoicesPattern(pattern, separator = "|") {
  // Split by the pipe character, preserving whitespace
  return pattern.split(separator);
}

/**
 * Shared helper for parse and count functions
 * Extracts patterns from the template string
 * @param {string} template - The template string
 * @param {Object} options - Options for pattern extraction
 * @param {string} options.patternStart - Pattern start delimiter
 * @param {string} options.patternEnd - Pattern end delimiter
 * @returns {Object} Object containing patterns and string parts
 * @private
 */
function subHelper(template, { patternStart, patternEnd } = {}) {
  // Find all {...} patterns
  const patterns = [];
  const patternRegex = new RegExp(
    `${escapeRegExp(patternStart)}([^${escapeCharacterClass(
      patternEnd
    )}]+)${escapeRegExp(patternEnd)}`,
    "g"
  );
  const stringParts = [];
  let lastIndex = 0;
  let match;

  while ((match = patternRegex.exec(template)) !== null) {
    // Add the text before the pattern
    stringParts.push(template.substring(lastIndex, match.index));

    // Add the pattern itself
    patterns.push(match[1]);

    // Update the last index
    lastIndex = match.index + match[0].length;
  }

  // Add the remaining text after the last pattern
  stringParts.push(template.substring(lastIndex));

  return { patterns, stringParts };
}

/**
 * Parses a template string with special patterns and returns a generator
 *
 * Pattern formats:
 * - {1,10} - Range from 1 to 10 (whitespace ignored)
 * - {1,10,2} - Range from 1 to 10 with step 2 (whitespace ignored)
 * - {option1|option2|option3} - Choices between options (whitespace preserved)
 * - {singleOption} - Single choice (whitespace preserved)
 * - {$n} - Back reference to the nth choice (0-based index)
 *
 * @param {string} template - Template string with {...} patterns
 * @param {Object} options - Options for pattern parsing
 * @param {string} options.patternStart - Pattern start delimiter (default: '{')
 * @param {string} options.patternEnd - Pattern end delimiter (default: '}')
 * @param {string} options.separatorRange - Separator for range patterns (default: ',')
 * @param {string} options.separatorChoices - Separator for choices patterns (default: '|')
 * @param {string} options.backReferenceMarker - Marker for back references (default: '$')
 * @returns {Iterable<string>} Iterable of all pattern combinations
 * @example
 * parse('Count: {1,5}') // Equivalent to compile`Count: ${range(1, 5)}`
 * parse('Color: {red|green|blue}') // Equivalent to compile`Color: ${['red', 'green', 'blue']}`
 * parse('You {see|hear} that. Once you {$0}.') // Back references previous choice
 */
function parse(
  template,
  {
    patternStart = "{",
    patternEnd = "}",
    separatorRange = ",",
    separatorChoices = "|",
    backReferenceMarker = "$"
  } = {}
) {
  const { patterns, stringParts } = subHelper(template, {
    patternStart,
    patternEnd
  });

  // First pass: identify back references
  const backReferenceRegex = new RegExp(
    `${escapeRegExp(backReferenceMarker)}(\\d+)`
  );
  const backReferences = [];
  const generatorPatterns = [];
  
  // Separate back references from regular patterns
  for (const pattern of patterns) {
    const backRefMatch = pattern.match(backReferenceRegex);
    
    if (backRefMatch && backRefMatch[0] === pattern && pattern.trim() === backRefMatch[0]) {
      // This is a back reference pattern
      const refIndex = parseInt(backRefMatch[1], 10);
      backReferences.push(refIndex);
      generatorPatterns.push(null); // Placeholder
    } else {
      // Regular pattern
      backReferences.push(null);
      generatorPatterns.push(pattern);
    }
  }
  
  // Convert patterns to generators
  const generators = generatorPatterns.map((pattern) => {
    if (!pattern) {
      // Back reference placeholder - use a dummy generator with a single value
      // It will be replaced during iteration with actual referenced value
      return new StaticGenerator(""); // Just a placeholder
    } else if (isRangePattern(pattern, separatorRange)) {
      // It's a range pattern, parse ignoring whitespace
      const [start, end, step] = parseRangePattern(pattern, separatorRange);
      return range(start, end, step);
    } else {
      // It's a choices pattern, preserve whitespace
      return pattern.split(separatorChoices);
    }
  });

  // Create template strings array (needs to have a raw property)
  const templateStrings = Object.assign([...stringParts], {
    raw: [...stringParts],
  });
  
  // Custom generator to handle back references
  return {
    [Symbol.iterator]: function* () {
      // First, identify the actual choice patterns (non-back references)
      const actualChoicePatterns = [];
      const actualChoiceIndices = [];
      
      for (let i = 0; i < generatorPatterns.length; i++) {
        if (backReferences[i] === null) {
          // This is a regular pattern (not a back reference)
          actualChoicePatterns.push(generators[i]); // Keep the generator
          actualChoiceIndices.push(i); // Remember its original position
        }
      }
      
      // Generate all combinations of actual choices
      for (const actualCombination of cartesianProduct(actualChoicePatterns)) {
        // Create a combination with back references resolved
        const resolvedCombination = new Array(patterns.length);
        
        // First, place the actual choices in their original positions
        for (let i = 0; i < actualCombination.length; i++) {
          const originalIndex = actualChoiceIndices[i];
          resolvedCombination[originalIndex] = actualCombination[i];
        }
        
        // Then, resolve the back references
        for (let i = 0; i < patterns.length; i++) {
          if (backReferences[i] !== null) {
            // This is a back reference
            const refIndex = backReferences[i];
            
            // Find the actual value it refers to by finding the refIndex-th actual choice
            let actualChoicesSeen = 0;
            let refValue = null;
            
            for (let j = 0; j < i; j++) {
              if (backReferences[j] === null) {
                // This is an actual choice
                if (actualChoicesSeen === refIndex) {
                  // This is the one we want
                  refValue = resolvedCombination[j];
                  break;
                }
                actualChoicesSeen++;
              }
            }
            
            if (refValue !== null) {
              // Valid back reference
              resolvedCombination[i] = refValue;
            } else {
              // Invalid back reference
              resolvedCombination[i] = patternStart + patterns[i] + patternEnd;
            }
          }
        }
        
        // Build the result string
        let result = stringParts[0];
        for (let i = 0; i < resolvedCombination.length; i++) {
          result += resolvedCombination[i] + stringParts[i + 1];
        }
        
        yield result;
      }
    }
  };
}

/**
 * Counts the number of combinations for a given string template
 *
 * Pattern formats:
 * - see "parse" function above
 * @param {string} template - Template string with {...} patterns
 * @param {Object} options - Options for counting
 * @param {string} options.patternStart - Pattern start delimiter (default: '{')
 * @param {string} options.patternEnd - Pattern end delimiter (default: '}')
 * @param {string} options.separatorRange - Separator for range patterns (default: ',')
 * @param {string} options.separatorChoices - Separator for choices patterns (default: '|')
 * @param {string} options.backReferenceMarker - Marker for back references (default: '$')
 * @returns {number} Total number of combinations
 * @example
 * count('Count: {1,5}') // 5
 * count('Color: {red|green|blue}') // 3
 */
function count(
  template,
  {
    patternStart = "{",
    patternEnd = "}",
    separatorRange = ",",
    separatorChoices = "|",
    backReferenceMarker = "$"
  } = {}
) {
  // Use the same pattern extraction as parse
  const { patterns, stringParts } = subHelper(template, {
    patternStart,
    patternEnd,
  });

  // First pass: identify back references
  const backReferenceRegex = new RegExp(
    `${escapeRegExp(backReferenceMarker)}(\\d+)`
  );
  const actualChoicePatterns = [];
  
  // Separate back references from regular patterns
  for (const pattern of patterns) {
    const backRefMatch = pattern.match(backReferenceRegex);
    
    if (!(backRefMatch && backRefMatch[0] === pattern && pattern.trim() === backRefMatch[0])) {
      // This is a regular pattern (not a back reference)
      actualChoicePatterns.push(pattern);
    }
  }
  
  // Count is the product of the number of choices for each actual pattern
  let totalCount = 1;
  
  actualChoicePatterns.forEach((pattern) => {
    if (isRangePattern(pattern, separatorRange)) {
      // It's a range pattern, parse ignoring whitespace
      const [start, end, step] = parseRangePattern(pattern, separatorRange);
      // Calculate the number of values in the range analytically (O(1)),
      // rather than enumerating every value just to read `.length` — the
      // latter is an algorithmic DoS vector for huge ranges (see #7).
      const rangeCount = range(start, end, step).size();
      totalCount *= rangeCount;
    } else {
      // It's a choices pattern
      totalCount *= pattern.split(separatorChoices).length;
    }
  });
  
  return totalCount;
}

/**
 * Chooses one random or specified combination from the template
 * 
 * @param {string} template - Template string with {...} patterns
 * @param {Object} options - Options for choosing
 * @param {string} options.patternStart - Pattern start delimiter (default: '{')
 * @param {string} options.patternEnd - Pattern end delimiter (default: '}')
 * @param {string} options.separatorRange - Separator for range patterns (default: ',')
 * @param {string} options.separatorChoices - Separator for choices patterns (default: '|')
 * @param {string} options.backReferenceMarker - Marker for back references (default: '$')
 * @returns {Function} Function that returns a single combination
 * @example
 * const picker = choose("The {red|blue|green} {box|circle}");
 * picker() // Random combination like "The red box"
 * picker(0, 1) // Specific combination "The red circle"
 */
const choose = (
  template,
  {
    patternStart = "{",
    patternEnd = "}",
    separatorRange = ",",
    separatorChoices = "|",
    backReferenceMarker = "$"
  } = {}
) => {
  const { patterns, stringParts } = subHelper(template, {
    patternStart,
    patternEnd
  });

  // First pass: identify back references
  const backReferenceRegex = new RegExp(
    `${escapeRegExp(backReferenceMarker)}(\\d+)`
  );
  const backReferences = [];
  const generatorPatterns = [];
  
  // Separate back references from regular patterns
  for (const pattern of patterns) {
    const backRefMatch = pattern.match(backReferenceRegex);
    
    if (backRefMatch && backRefMatch[0] === pattern && pattern.trim() === backRefMatch[0]) {
      // This is a back reference pattern
      const refIndex = parseInt(backRefMatch[1], 10);
      backReferences.push(refIndex);
      generatorPatterns.push(null); // Placeholder
    } else {
      // Regular pattern
      backReferences.push(null);
      generatorPatterns.push(pattern);
    }
  }
  
  // Convert patterns to arrays of options, or to ranges (read by index so
  // that a large range is never materialized)
  const generators = generatorPatterns.map((pattern) => {
    if (!pattern) {
      // Back reference placeholder (will be replaced during resolution)
      return [""]; // Dummy placeholder
    } else if (isRangePattern(pattern, separatorRange)) {
      // It's a range pattern, parse ignoring whitespace
      const [start, end, step] = parseRangePattern(pattern, separatorRange);
      return range(start, end, step);
    } else {
      // It's a choices pattern, preserve whitespace
      return pattern.split(separatorChoices);
    }
  });

  // Create the picker function
  return (...inputChoices) => {
    // Create an array for all resolved values
    const resolvedValues = new Array(patterns.length);
    let inputChoiceIndex = 0; // Track position in inputChoices
    
    // First, resolve actual pattern choices
    for (let i = 0; i < patterns.length; i++) {
      if (backReferences[i] === null) {
        // This is a regular pattern (not a back reference)
        const values = generators[i];
        
        const isRange = values instanceof RangeGenerator;
        const size = isRange ? values.size() : values.length;

        // Get the choice index (provided or random)
        const choiceIndex = inputChoices[inputChoiceIndex] !== undefined
          ? inputChoices[inputChoiceIndex]
          : Math.floor(Math.random() * size);
        
        // Store the selected value
        resolvedValues[i] = isRange
          ? values.at(choiceIndex)
          : values[choiceIndex];
        inputChoiceIndex++; // Move to next input choice
      }
    }
    
    // Then, resolve all back references
    for (let i = 0; i < patterns.length; i++) {
      if (backReferences[i] !== null) {
        // This is a back reference
        const refIndex = backReferences[i];
        
        // Count up to the nth actual choice
        let actualChoiceCount = 0;
        let refValue = null;
        
        for (let j = 0; j < i; j++) {
          if (backReferences[j] === null) {
            // This is an actual choice
            if (actualChoiceCount === refIndex) {
              // Found the referenced choice
              refValue = resolvedValues[j];
              break;
            }
            actualChoiceCount++;
          }
        }
        
        if (refValue !== null) {
          // Valid back reference
          resolvedValues[i] = refValue;
        } else {
          // Invalid back reference
          resolvedValues[i] = patternStart + patterns[i] + patternEnd;
        }
      }
    }
    
    // Build the result string
    let result = stringParts[0];
    for (let i = 0; i < resolvedValues.length; i++) {
      result += resolvedValues[i] + stringParts[i + 1];
    }
    
    return result;
  };
};

export { range, compile, parse, count, choose };
export default parse;
