CREATE DATABASE IF NOT EXISTS leetcode_digest
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE leetcode_digest;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  leetcode_username VARCHAR(100) NULL,
  github_repo VARCHAR(255) NULL,
  sync_token VARCHAR(64) NOT NULL UNIQUE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  lc_number INT NULL,
  title VARCHAR(255) NOT NULL,
  difficulty ENUM('Easy', 'Medium', 'Hard') DEFAULT 'Medium',
  url VARCHAR(500),
  source ENUM('manual', 'extension', 'leetcode_sync', 'github_sync') DEFAULT 'manual',
  summary TEXT,
  core_trick TEXT,
  approach_steps JSON,
  common_mistakes JSON,
  time_complexity VARCHAR(50),
  space_complexity VARCHAR(50),
  language VARCHAR(30) DEFAULT 'C++',
  my_code LONGTEXT,
  my_notes TEXT,
  confidence ENUM('Forgot', 'Okay', 'Solid') DEFAULT 'Okay',
  review_count INT DEFAULT 0,
  next_review_date DATE,
  solved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_user_title (user_id, title),
  CONSTRAINT fk_questions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS patterns (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE IF NOT EXISTS question_patterns (
  question_id INT NOT NULL,
  pattern_id INT NOT NULL,
  PRIMARY KEY (question_id, pattern_id),
  CONSTRAINT fk_qp_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
  CONSTRAINT fk_qp_pattern FOREIGN KEY (pattern_id) REFERENCES patterns(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS revision_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  question_id INT NOT NULL,
  confidence ENUM('Forgot', 'Okay', 'Solid') NOT NULL,
  reviewed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_logs_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
);

CREATE INDEX idx_questions_due ON questions (user_id, next_review_date);
CREATE INDEX idx_logs_recent ON revision_logs (user_id, reviewed_at);
