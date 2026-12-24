import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { pool } from './db.js';

dotenv.config();

const patterns = [
  ['Hash Map', 'Trade memory for O(1) lookups. Store what you have seen, then query it.'],
  ['Two Pointers', 'Move two indexes from opposite ends or the same side to avoid nested loops.'],
  ['Sliding Window', 'Grow a window while it is valid and shrink it when it breaks the rule.'],
  ['Binary Search', 'Halve the search space every step. Needs a sorted range or a monotonic check.'],
  ['Dynamic Programming', 'Build the answer from smaller answers you already computed.'],
  ['Stack', 'Match pairs or keep the latest unresolved item on top.'],
];

const questions = [
  {
    title: 'Two Sum',
    lc_number: 1,
    difficulty: 'Easy',
    url: 'https://leetcode.com/problems/two-sum/',
    language: 'C++',
    patterns: ['Hash Map'],
    summary: 'Find two indexes in an array that add up to a target. Each input has exactly one answer.',
    core_trick: 'Store number -> index in a map and look for target - current before inserting.',
    approach_steps: ['Loop over the array once.', 'Check if target - nums[i] is already in the map.', 'If yes, return both indexes.', 'Otherwise store nums[i] -> i and move on.'],
    common_mistakes: ['Inserting before checking, which lets an element match itself.', 'Using the value instead of the index in the answer.'],
    time_complexity: 'O(n)',
    space_complexity: 'O(n)',
    my_code: `vector<int> twoSum(vector<int>& nums, int target) {
    unordered_map<int, int> seen;
    for (int i = 0; i < (int)nums.size(); i++) {
        int need = target - nums[i];
        if (seen.count(need)) return {seen[need], i};
        seen[nums[i]] = i;
    }
    return {};
}`,
    my_notes: 'Classic warm-up. The one-pass form is cleaner than the two-pass form.',
    confidence: 'Solid',
  },
  {
    title: 'Best Time to Buy and Sell Stock',
    lc_number: 121,
    difficulty: 'Easy',
    url: 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/',
    language: 'C++',
    patterns: ['Two Pointers'],
    summary: 'Pick one day to buy and a later day to sell to get the largest profit.',
    core_trick: 'Track the cheapest price so far and update the best profit at each day.',
    approach_steps: ['Keep minPrice starting at the first price.', 'At each day, profit = price - minPrice.', 'Keep the maximum profit seen.', 'Update minPrice if the current price is lower.'],
    common_mistakes: ['Sorting the array and buying after selling.', 'Starting minPrice at 0, which forces a wrong answer for all-decreasing prices.'],
    time_complexity: 'O(n)',
    space_complexity: 'O(1)',
    my_code: `int maxProfit(vector<int>& prices) {
    int minPrice = INT_MAX, best = 0;
    for (int price : prices) {
        minPrice = min(minPrice, price);
        best = max(best, price - minPrice);
    }
    return best;
}`,
    my_notes: 'Kadane-style single pass. Next variant is unlimited transactions.',
    confidence: 'Okay',
  },
  {
    title: 'Longest Substring Without Repeating Characters',
    lc_number: 3,
    difficulty: 'Medium',
    url: 'https://leetcode.com/problems/longest-substring-without-repeating-characters/',
    language: 'C++',
    patterns: ['Sliding Window', 'Hash Map'],
    summary: 'Return the length of the longest substring that has no repeated character.',
    core_trick: 'Store the last index of each character and jump the left edge past it.',
    approach_steps: ['Keep a map of character -> last index.', 'Extend right over the string.', 'If the character was seen at or after left, move left to last + 1.', 'Update the answer with right - left + 1.'],
    common_mistakes: ['Moving left backwards when the old index is before the current window.', 'Forgetting to update the stored index after each step.'],
    time_complexity: 'O(n)',
    space_complexity: 'O(min(n, 128))',
    my_code: `int lengthOfLongestSubstring(string s) {
    vector<int> last(128, -1);
    int left = 0, best = 0;
    for (int right = 0; right < (int)s.size(); right++) {
        left = max(left, last[s[right]] + 1);
        last[s[right]] = right;
        best = max(best, right - left + 1);
    }
    return best;
}`,
    my_notes: 'The max() on left is the part I used to get wrong.',
    confidence: 'Okay',
  },
  {
    title: 'Binary Search',
    lc_number: 704,
    difficulty: 'Easy',
    url: 'https://leetcode.com/problems/binary-search/',
    language: 'C++',
    patterns: ['Binary Search'],
    summary: 'Find a target in a sorted array and return its index, or -1 if it is missing.',
    core_trick: 'Use low <= high with mid = low + (high - low) / 2 so the window always shrinks.',
    approach_steps: ['Set low = 0 and high = n - 1.', 'Compare the middle value with the target.', 'Move low or high past the middle.', 'Return -1 when the window is empty.'],
    common_mistakes: ['Integer overflow with (low + high) / 2.', 'Writing low < high and then missing the last element.'],
    time_complexity: 'O(log n)',
    space_complexity: 'O(1)',
    my_code: `int search(vector<int>& nums, int target) {
    int low = 0, high = (int)nums.size() - 1;
    while (low <= high) {
        int mid = low + (high - low) / 2;
        if (nums[mid] == target) return mid;
        if (nums[mid] < target) low = mid + 1;
        else high = mid - 1;
    }
    return -1;
}`,
    my_notes: 'Template I reuse for every lower/upper bound problem.',
    confidence: 'Solid',
  },
];

async function seed() {
  for (const [name, description] of patterns) {
    await pool.query('INSERT IGNORE INTO patterns (name, description) VALUES (?, ?)', [name, description]);
  }

  const email = 'demo@leetcode-digest.dev';
  let [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  let userId = rows[0]?.id;

  if (!userId) {
    const hash = await bcrypt.hash('demo1234', 10);
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password_hash, leetcode_username, github_repo, sync_token) VALUES (?, ?, ?, ?, ?, ?)',
      ['Demo User', email, hash, 'leetcode', null, crypto.randomBytes(32).toString('hex')],
    );
    userId = result.insertId;
    console.log('Created demo user:', email, '/ password: demo1234');
  } else {
    console.log('Demo user already exists:', email);
  }

  for (const [index, item] of questions.entries()) {
    const [existing] = await pool.query('SELECT id FROM questions WHERE user_id = ? AND title = ?', [
      userId,
      item.title,
    ]);
    if (existing[0]) {
      console.log('Skipping existing question:', item.title);
      continue;
    }

    const [result] = await pool.query(
      `INSERT INTO questions
         (user_id, lc_number, title, difficulty, url, source, summary, core_trick, approach_steps,
          common_mistakes, time_complexity, space_complexity, language, my_code, my_notes,
          confidence, review_count, next_review_date, solved_at)
       VALUES (?, ?, ?, ?, ?, 'manual', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURDATE(), DATE_SUB(NOW(), INTERVAL ? DAY))`,
      [
        userId,
        item.lc_number,
        item.title,
        item.difficulty,
        item.url,
        item.summary,
        item.core_trick,
        JSON.stringify(item.approach_steps),
        JSON.stringify(item.common_mistakes),
        item.time_complexity,
        item.space_complexity,
        item.language,
        item.my_code,
        item.my_notes,
        item.confidence,
        index + 1,
        index,
      ],
    );

    const [patternRows] = await pool.query('SELECT id, name FROM patterns WHERE name IN (?)', [item.patterns]);
    for (const pattern of patternRows) {
      await pool.query('INSERT IGNORE INTO question_patterns (question_id, pattern_id) VALUES (?, ?)', [
        result.insertId,
        pattern.id,
      ]);
    }

    await pool.query('INSERT INTO revision_logs (user_id, question_id, confidence, reviewed_at) VALUES (?, ?, ?, DATE_SUB(NOW(), INTERVAL ? DAY))', [
      userId,
      result.insertId,
      item.confidence,
      index,
    ]);

    console.log('Seeded question:', item.title);
  }

  await pool.end();
  console.log('Seed done.');
}

seed().catch(async (error) => {
  console.error('Seed failed:', error.message);
  await pool.end();
  process.exit(1);
});
