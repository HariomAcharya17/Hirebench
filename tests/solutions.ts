// Known-good solutions used to check the problem bank and the sandbox end to end.
export const SOLUTIONS: Record<string, { javascript: string; python: string }> = {
  "two-sum": {
    javascript: `function twoSum(nums, target) { const m = new Map(); for (let i = 0; i < nums.length; i++) { if (m.has(target - nums[i])) return [m.get(target - nums[i]), i]; m.set(nums[i], i); } }`,
    python: `def two_sum(nums, target):\n    seen = {}\n    for i, n in enumerate(nums):\n        if target - n in seen:\n            return [seen[target - n], i]\n        seen[n] = i\n`,
  },
  "valid-parentheses": {
    javascript: `function isValid(s) { const st = []; const p = { ")": "(", "]": "[", "}": "{" }; for (const c of s) { if (p[c]) { if (st.pop() !== p[c]) return false; } else st.push(c); } return st.length === 0; }`,
    python: `def is_valid(s):\n    st = []\n    p = {")": "(", "]": "[", "}": "{"}\n    for c in s:\n        if c in p:\n            if not st or st.pop() != p[c]:\n                return False\n        else:\n            st.append(c)\n    return not st\n`,
  },
  "max-subarray": {
    javascript: `function maxSubArray(nums) { let b = nums[0], c = 0; for (const n of nums) { c = Math.max(n, c + n); b = Math.max(b, c); } return b; }`,
    python: `def max_sub_array(nums):\n    b = nums[0]; c = 0\n    for n in nums:\n        c = max(n, c + n); b = max(b, c)\n    return b\n`,
  },
  "merge-intervals": {
    javascript: `function merge(iv) { iv.sort((a, b) => a[0] - b[0]); const o = []; for (const x of iv) { const l = o[o.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else o.push(x); } return o; }`,
    python: `def merge(iv):\n    iv.sort()\n    o = []\n    for a, b in iv:\n        if o and a <= o[-1][1]:\n            o[-1][1] = max(o[-1][1], b)\n        else:\n            o.append([a, b])\n    return o\n`,
  },
  "longest-unique": {
    javascript: `function lengthOfLongestSubstring(s) { const m = new Map(); let b = 0, st = 0; for (let i = 0; i < s.length; i++) { const p = m.get(s[i]); if (p !== undefined && p >= st) st = p + 1; m.set(s[i], i); b = Math.max(b, i - st + 1); } return b; }`,
    python: `def length_of_longest_substring(s):\n    last = {}; b = 0; st = 0\n    for i, c in enumerate(s):\n        if c in last and last[c] >= st:\n            st = last[c] + 1\n        last[c] = i\n        b = max(b, i - st + 1)\n    return b\n`,
  },
  "product-except-self": {
    javascript: `function productExceptSelf(nums) { const n = nums.length, o = new Array(n).fill(1); let l = 1; for (let i = 0; i < n; i++) { o[i] = l; l *= nums[i]; } let r = 1; for (let i = n - 1; i >= 0; i--) { o[i] *= r; r *= nums[i]; } return o.map(x => x === 0 ? 0 : x); }`,
    python: `def product_except_self(nums):\n    n = len(nums); o = [1] * n; l = 1\n    for i in range(n):\n        o[i] = l; l *= nums[i]\n    r = 1\n    for i in range(n - 1, -1, -1):\n        o[i] *= r; r *= nums[i]\n    return o\n`,
  },
  "top-k-frequent": {
    javascript: `function topKFrequent(nums, k) { const c = new Map(); for (const n of nums) c.set(n, (c.get(n) || 0) + 1); return [...c].sort((a, b) => b[1] - a[1]).slice(0, k).map(e => e[0]); }`,
    python: `from collections import Counter\ndef top_k_frequent(nums, k):\n    return [v for v, _ in Counter(nums).most_common(k)]\n`,
  },
  "count-islands": {
    javascript: `function numIslands(g) { let c = 0; for (let i = 0; i < g.length; i++) for (let j = 0; j < g[0].length; j++) { if (g[i][j] !== "1") continue; c++; const st = [[i, j]]; g[i][j] = "0"; while (st.length) { const [a, b] = st.pop(); for (const [x, y] of [[a+1,b],[a-1,b],[a,b+1],[a,b-1]]) if (x >= 0 && y >= 0 && x < g.length && y < g[0].length && g[x][y] === "1") { g[x][y] = "0"; st.push([x, y]); } } } return c; }`,
    python: `def num_islands(g):\n    c = 0\n    for i in range(len(g)):\n        for j in range(len(g[0])):\n            if g[i][j] != "1":\n                continue\n            c += 1\n            st = [(i, j)]; g[i][j] = "0"\n            while st:\n                a, b = st.pop()\n                for x, y in ((a+1,b),(a-1,b),(a,b+1),(a,b-1)):\n                    if 0 <= x < len(g) and 0 <= y < len(g[0]) and g[x][y] == "1":\n                        g[x][y] = "0"; st.append((x, y))\n    return c\n`,
  },
};
