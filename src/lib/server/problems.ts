import "server-only";

// The coding-round problem bank. Hidden tests are generated here on the
// server and their inputs never reach the browser. Expected answers come from
// the reference solutions below, so large tests are always correct.

export type Compare = "exact" | "sorted" | "float";

export interface TestCase {
  args: unknown[];
  expected: unknown;
}

export interface Problem {
  id: string;
  title: string;
  difficulty: "Easy" | "Medium";
  topics: string[];
  statement: string[];
  constraints: string[];
  params: string[];
  entry: { javascript: string; python: string };
  starter: { javascript: string; python: string };
  compare: Compare;
  samples: TestCase[];
  hidden: () => TestCase[];
  /** Per-test limit in the sandbox, generous enough for an efficient solution in either language. */
  perTestMs: number;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

// ── Reference solutions ──────────────────────────────────────────────

function twoSumRef(nums: number[], target: number) {
  const seen = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const j = seen.get(target - nums[i]!);
    if (j !== undefined) return [j, i];
    seen.set(nums[i]!, i);
  }
  return [];
}
function isValidRef(s: string) {
  const st: string[] = [];
  const pair: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  for (const c of s) {
    if (c in pair) {
      if (st.pop() !== pair[c]) return false;
    } else st.push(c);
  }
  return st.length === 0;
}
function maxSubRef(nums: number[]) {
  let best = nums[0]!;
  let cur = 0;
  for (const n of nums) {
    cur = Math.max(n, cur + n);
    best = Math.max(best, cur);
  }
  return best;
}
function mergeRef(iv: number[][]) {
  const s = [...iv].map((x) => [...x]).sort((a, b) => a[0]! - b[0]!);
  const out: number[][] = [];
  for (const x of s) {
    const last = out[out.length - 1];
    if (last && x[0]! <= last[1]!) last[1] = Math.max(last[1]!, x[1]!);
    else out.push(x);
  }
  return out;
}
function longestRef(s: string) {
  const last = new Map<string, number>();
  let best = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const p = last.get(s[i]!);
    if (p !== undefined && p >= start) start = p + 1;
    last.set(s[i]!, i);
    best = Math.max(best, i - start + 1);
  }
  return best;
}
function productRef(nums: number[]) {
  const n = nums.length;
  const out = new Array<number>(n).fill(1);
  let left = 1;
  for (let i = 0; i < n; i++) {
    out[i] = left;
    left *= nums[i]!;
  }
  let right = 1;
  for (let i = n - 1; i >= 0; i--) {
    out[i]! *= right;
    right *= nums[i]!;
  }
  return out.map((x) => (Object.is(x, -0) ? 0 : x));
}
function topKRef(nums: number[], k: number) {
  const c = new Map<number, number>();
  for (const n of nums) c.set(n, (c.get(n) ?? 0) + 1);
  return [...c.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, k)
    .map((e) => e[0]);
}
function islandsRef(grid: string[][]) {
  const g = grid.map((r) => [...r]);
  let count = 0;
  for (let i = 0; i < g.length; i++)
    for (let j = 0; j < g[0]!.length; j++) {
      if (g[i]![j] !== "1") continue;
      count++;
      const stack: [number, number][] = [[i, j]];
      g[i]![j] = "0";
      while (stack.length) {
        const [a, b] = stack.pop()!;
        for (const [da, db] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const x = a + da;
          const y = b + db;
          if (x >= 0 && y >= 0 && x < g.length && y < g[0]!.length && g[x]![y] === "1") {
            g[x]![y] = "0";
            stack.push([x, y]);
          }
        }
      }
    }
  return count;
}

const withExpected = (args: unknown[][], ref: (...a: never[]) => unknown): TestCase[] =>
  args.map((a) => ({ args: a, expected: ref(...(structuredClone(a) as never[])) }));

// Two-sum input with exactly one answer: every value is a multiple of 4 except
// the answer pair, which are both 1 more than a multiple of 4. Only that pair
// can sum to 2 (mod 4), so the target has one solution.
function twoSumInput(r: () => number, n: number): [number[], number] {
  const set = new Set<number>();
  while (set.size < n - 2) set.add(4 * int(r, -120_000_000, 120_000_000));
  const nums = [...set];
  const a = 4 * int(r, -120_000_000, 120_000_000) + 1;
  let b = 4 * int(r, -120_000_000, 120_000_000) + 1;
  if (b === a) b += 4;
  nums.splice(int(r, 0, nums.length), 0, a);
  nums.splice(int(r, 0, nums.length), 0, b);
  return [nums, a + b];
}

export const PROBLEMS: Problem[] = [
  {
    id: "two-sum",
    title: "Two Sum",
    difficulty: "Easy",
    topics: ["Arrays", "Hash map"],
    statement: [
      "Given an array of integers `nums` and an integer `target`, return the indices of the two numbers that add up to `target`.",
      "Each input has exactly one solution, and you may not use the same element twice. Return the two indices in any order.",
    ],
    constraints: ["2 ≤ nums.length ≤ 50,000", "-10⁹ ≤ nums[i], target ≤ 10⁹", "Aim for better than O(n²)."],
    params: ["nums", "target"],
    entry: { javascript: "twoSum", python: "two_sum" },
    starter: {
      javascript: "function twoSum(nums, target) {\n  // Return [i, j]\n}\n",
      python: "def two_sum(nums, target):\n    # Return [i, j]\n    pass\n",
    },
    compare: "sorted",
    samples: [
      { args: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { args: [[3, 2, 4], 6], expected: [1, 2] },
      { args: [[3, 3], 6], expected: [0, 1] },
    ],
    hidden: () => {
      const r = rng(11);
      const cases: unknown[][] = [
        [[-1, -2, -3, -4, -5], -8],
        [[0, 4, 3, 0], 0],
        [[1, 5, 1_000_000_000, -999_999_995], 5],
        twoSumInput(r, 30),
        twoSumInput(r, 1000),
        twoSumInput(r, 50_000),
      ];
      return withExpected(cases, twoSumRef as never);
    },
    perTestMs: 3000,
  },
  {
    id: "valid-parentheses",
    title: "Valid Brackets",
    difficulty: "Easy",
    topics: ["Stack", "Strings"],
    statement: [
      "Given a string `s` containing only the characters `()[]{}`, return `true` if every bracket is closed by the same type of bracket in the correct order, otherwise `false`.",
      "An empty string is valid.",
    ],
    constraints: ["0 ≤ s.length ≤ 100,000"],
    params: ["s"],
    entry: { javascript: "isValid", python: "is_valid" },
    starter: {
      javascript: "function isValid(s) {\n  \n}\n",
      python: "def is_valid(s):\n    pass\n",
    },
    compare: "exact",
    samples: [
      { args: ["()[]{}"], expected: true },
      { args: ["(]"], expected: false },
      { args: ["{[()]}"], expected: true },
    ],
    hidden: () => {
      const r = rng(22);
      const deep = "(".repeat(50_000) + ")".repeat(50_000);
      const random = (n: number, valid: boolean) => {
        const st: string[] = [];
        let s = "";
        const open = "([{";
        const close: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
        while (s.length < n) {
          if (st.length && (r() < 0.5 || s.length + st.length >= n)) s += close[st.pop()!];
          else {
            const c = open[int(r, 0, 2)]!;
            st.push(c);
            s += c;
          }
        }
        while (st.length) s += close[st.pop()!];
        if (!valid) {
          const i = int(r, 0, s.length - 1);
          s = s.slice(0, i) + (s[i] === ")" ? "]" : ")") + s.slice(i + 1);
        }
        return s;
      };
      const cases = [[""], ["]"], ["(("], ["([)]"], ["){"], [deep], [deep + "("], [random(80_000, true)], [random(80_000, false)]];
      return withExpected(cases, isValidRef as never);
    },
    perTestMs: 3000,
  },
  {
    id: "max-subarray",
    title: "Best Streak (Maximum Subarray)",
    difficulty: "Medium",
    topics: ["Arrays", "Dynamic programming"],
    statement: [
      "A trader logs the daily profit (positive) or loss (negative) in `nums`. Return the largest total of any run of consecutive days.",
      "The run must contain at least one day.",
    ],
    constraints: ["1 ≤ nums.length ≤ 100,000", "-10,000 ≤ nums[i] ≤ 10,000"],
    params: ["nums"],
    entry: { javascript: "maxSubArray", python: "max_sub_array" },
    starter: {
      javascript: "function maxSubArray(nums) {\n  \n}\n",
      python: "def max_sub_array(nums):\n    pass\n",
    },
    compare: "exact",
    samples: [
      { args: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], expected: 6 },
      { args: [[1]], expected: 1 },
      { args: [[5, 4, -1, 7, 8]], expected: 23 },
    ],
    hidden: () => {
      const r = rng(33);
      const arr = (n: number, lo: number, hi: number) => Array.from({ length: n }, () => int(r, lo, hi));
      const cases = [[[-3, -1, -2]], [[-5]], [[0, 0, 0]], [arr(20, -10, 10)], [arr(100_000, -10_000, 10_000)], [arr(100_000, -10_000, 9_000)]];
      return withExpected(cases, maxSubRef as never);
    },
    perTestMs: 3000,
  },
  {
    id: "merge-intervals",
    title: "Merge Meetings",
    difficulty: "Medium",
    topics: ["Sorting", "Intervals"],
    statement: [
      "Given a list of meetings `intervals` where each item is `[start, end]`, merge every pair of overlapping meetings and return the merged list sorted by start time.",
      "Meetings that touch (one ends exactly when another starts) count as overlapping.",
    ],
    constraints: ["1 ≤ intervals.length ≤ 20,000", "0 ≤ start ≤ end ≤ 10⁶"],
    params: ["intervals"],
    entry: { javascript: "merge", python: "merge" },
    starter: {
      javascript: "function merge(intervals) {\n  \n}\n",
      python: "def merge(intervals):\n    pass\n",
    },
    compare: "exact",
    samples: [
      {
        args: [
          [
            [1, 3],
            [2, 6],
            [8, 10],
            [15, 18],
          ],
        ],
        expected: [
          [1, 6],
          [8, 10],
          [15, 18],
        ],
      },
      {
        args: [
          [
            [1, 4],
            [4, 5],
          ],
        ],
        expected: [[1, 5]],
      },
    ],
    hidden: () => {
      const r = rng(44);
      const gen = (n: number, span: number) =>
        Array.from({ length: n }, () => {
          const a = int(r, 0, span);
          return [a, a + int(r, 0, Math.max(1, span / n) * 3)];
        });
      const cases = [
        [[[5, 5]]],
        [
          [
            [1, 10],
            [2, 3],
            [4, 5],
          ],
        ],
        [
          [
            [6, 8],
            [1, 2],
            [3, 4],
          ],
        ],
        [gen(50, 200)],
        [gen(20_000, 1_000_000)],
      ];
      return withExpected(cases, mergeRef as never);
    },
    perTestMs: 3000,
  },
  {
    id: "longest-unique",
    title: "Longest Unique Run",
    difficulty: "Medium",
    topics: ["Sliding window", "Strings"],
    statement: ["Given a string `s`, return the length of the longest substring that has no repeated characters."],
    constraints: ["0 ≤ s.length ≤ 100,000", "s contains printable ASCII characters."],
    params: ["s"],
    entry: { javascript: "lengthOfLongestSubstring", python: "length_of_longest_substring" },
    starter: {
      javascript: "function lengthOfLongestSubstring(s) {\n  \n}\n",
      python: "def length_of_longest_substring(s):\n    pass\n",
    },
    compare: "exact",
    samples: [
      { args: ["abcabcbb"], expected: 3 },
      { args: ["bbbbb"], expected: 1 },
      { args: ["pwwkew"], expected: 3 },
    ],
    hidden: () => {
      const r = rng(55);
      const str = (n: number, alphabet: string) => Array.from({ length: n }, () => alphabet[int(r, 0, alphabet.length - 1)]).join("");
      const printable = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
      const cases = [[""], [" "], ["dvdf"], ["abba"], [str(100_000, "abcdefghij")], [str(100_000, printable)]];
      return withExpected(cases, longestRef as never);
    },
    perTestMs: 3000,
  },
  {
    id: "product-except-self",
    title: "Product of Others",
    difficulty: "Medium",
    topics: ["Arrays", "Prefix products"],
    statement: [
      "Given an integer array `nums`, return an array `answer` where `answer[i]` is the product of every element of `nums` except `nums[i]`.",
      "Solve it in O(n) time without using division.",
    ],
    constraints: ["2 ≤ nums.length ≤ 100,000", "Every product fits in a 32-bit signed integer."],
    params: ["nums"],
    entry: { javascript: "productExceptSelf", python: "product_except_self" },
    starter: {
      javascript: "function productExceptSelf(nums) {\n  \n}\n",
      python: "def product_except_self(nums):\n    pass\n",
    },
    compare: "exact",
    samples: [
      { args: [[1, 2, 3, 4]], expected: [24, 12, 8, 6] },
      { args: [[-1, 1, 0, -3, 3]], expected: [0, 0, 9, 0, 0] },
    ],
    hidden: () => {
      const r = rng(66);
      const ones = (n: number, zeros: number) => {
        const a: number[] = Array.from({ length: n }, () => (r() < 0.5 ? -1 : 1));
        for (let z = 0; z < zeros; z++) a[int(r, 0, n - 1)] = 0;
        a[int(r, 0, n - 1)] = 2;
        a[int(r, 0, n - 1)] = -3;
        return a;
      };
      const cases = [[[0, 0]], [[2, 3]], [[0, 4, 5]], [ones(30, 0)], [ones(100_000, 0)], [ones(100_000, 1)], [ones(100_000, 2)]];
      return withExpected(cases, productRef as never);
    },
    perTestMs: 3000,
  },
  {
    id: "top-k-frequent",
    title: "Top K Frequent",
    difficulty: "Medium",
    topics: ["Hash map", "Heap", "Bucket sort"],
    statement: ["Given an integer array `nums` and an integer `k`, return the `k` most frequent values. You may return them in any order."],
    constraints: ["1 ≤ nums.length ≤ 100,000", "The answer is guaranteed to be unique."],
    params: ["nums", "k"],
    entry: { javascript: "topKFrequent", python: "top_k_frequent" },
    starter: {
      javascript: "function topKFrequent(nums, k) {\n  \n}\n",
      python: "def top_k_frequent(nums, k):\n    pass\n",
    },
    compare: "sorted",
    samples: [
      { args: [[1, 1, 1, 2, 2, 3], 2], expected: [1, 2] },
      { args: [[1], 1], expected: [1] },
    ],
    hidden: () => {
      const r = rng(77);
      // Distinct counts guarantee a unique answer.
      const gen = (distinct: number, k: number) => {
        const values = Array.from({ length: distinct }, (_, i) => i * 7 - 3000);
        const nums: number[] = [];
        values.forEach((v, i) => {
          for (let c = 0; c < i + 1; c++) nums.push(v);
        });
        for (let i = nums.length - 1; i > 0; i--) {
          const j = int(r, 0, i);
          [nums[i], nums[j]] = [nums[j]!, nums[i]!];
        }
        return [nums, k];
      };
      const cases = [[[4, 4, -1, -1, -1], 1], [[5, 5, 6], 2], gen(10, 3), gen(440, 25)];
      return withExpected(cases, topKRef as never);
    },
    perTestMs: 3000,
  },
  {
    id: "count-islands",
    title: "Count Islands",
    difficulty: "Medium",
    topics: ["Graphs", "BFS / DFS"],
    statement: [
      'Given a 2D grid of `"1"` (land) and `"0"` (water), return the number of islands.',
      "An island is land connected horizontally or vertically. The grid is surrounded by water.",
    ],
    constraints: ["1 ≤ rows, cols ≤ 250", "Deep recursion may overflow the stack on big grids. An explicit stack or queue is safer."],
    params: ["grid"],
    entry: { javascript: "numIslands", python: "num_islands" },
    starter: {
      javascript: "function numIslands(grid) {\n  \n}\n",
      python: "def num_islands(grid):\n    pass\n",
    },
    compare: "exact",
    samples: [
      {
        args: [
          [
            ["1", "1", "0", "0"],
            ["1", "0", "0", "1"],
            ["0", "0", "1", "1"],
          ],
        ],
        expected: 2,
      },
      { args: [[["0"]]], expected: 0 },
    ],
    hidden: () => {
      const r = rng(88);
      const grid = (h: number, w: number, p: number) =>
        Array.from({ length: h }, () => Array.from({ length: w }, () => (r() < p ? "1" : "0")));
      const cases = [[[["1"]]], [grid(1, 30, 0.5)], [grid(30, 1, 0.5)], [grid(40, 40, 0.45)], [grid(250, 250, 0.55)], [grid(250, 250, 0.3)]];
      return withExpected(cases, islandsRef as never);
    },
    perTestMs: 4000,
  },
];

export const getProblem = (id: string) => PROBLEMS.find((p) => p.id === id);

/** The part of a problem that is safe to send to the browser. */
export function publicProblem(p: Problem) {
  return {
    id: p.id,
    title: p.title,
    difficulty: p.difficulty,
    topics: p.topics,
    statement: p.statement,
    constraints: p.constraints,
    params: p.params,
    starter: p.starter,
    samples: p.samples.map((s) => ({ input: formatArgs(p, s.args), expected: JSON.stringify(s.expected) })),
    hiddenCount: p.hidden().length,
  };
}
export type PublicProblem = ReturnType<typeof publicProblem>;

export function formatArgs(p: Problem, args: unknown[]): string {
  return args.map((a, i) => `${p.params[i] ?? `arg${i}`} = ${JSON.stringify(a)}`).join(", ");
}
