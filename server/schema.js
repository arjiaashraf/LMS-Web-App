// Nayi features ki tables. Server start hone par khud ban jati hain.
const STATEMENTS = [
  "ALTER TABLE users ADD COLUMN timezone VARCHAR(64) NULL",
  "ALTER TABLE users ADD COLUMN staff_role VARCHAR(20) NULL",
  `CREATE TABLE IF NOT EXISTS reminder_log (
    kind VARCHAR(30) NOT NULL, ref VARCHAR(120) NOT NULL,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (kind, ref))`,
  `CREATE TABLE IF NOT EXISTS teacher_slots (
    id INT AUTO_INCREMENT PRIMARY KEY, teacher_id INT NOT NULL,
    weekday TINYINT NOT NULL, start_time TIME NOT NULL, end_time TIME NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS trial_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL, email VARCHAR(150) NOT NULL, phone VARCHAR(30) NOT NULL,
    age INT NULL, country VARCHAR(60) NULL, timezone VARCHAR(64) NULL,
    course_id INT NULL, course_title VARCHAR(200) NOT NULL,
    preferred_date DATE NOT NULL, preferred_time TIME NOT NULL,
    heard_from VARCHAR(100) NULL, message VARCHAR(500) NULL, consent TINYINT NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'New',
    teacher_id INT NULL, meeting_link VARCHAR(500) NULL,
    reason VARCHAR(200) NULL, admin_notes TEXT NULL, follow_up DATE NULL,
    student_id INT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS study_materials (
    id INT AUTO_INCREMENT PRIMARY KEY, course_id INT NOT NULL, title VARCHAR(200) NOT NULL,
    url VARCHAR(500) NOT NULL, note VARCHAR(500) NULL, created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS certificates (
    id INT AUTO_INCREMENT PRIMARY KEY, student_id INT NOT NULL, course_id INT NOT NULL,
    issued_on DATE NOT NULL, UNIQUE KEY one_per_course (student_id, course_id))`,
  `CREATE TABLE IF NOT EXISTS activity_log (
    id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, user_name VARCHAR(100) NULL,
    action VARCHAR(200) NOT NULL, detail VARCHAR(600) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
];

let ready = null;

module.exports = function ensureSchema(query) {
  if (!ready) {
    ready = (async () => {
      for (const sql of STATEMENTS) {
        try {
          await query(sql);
        } catch (error) {
          if (error.code !== "ER_DUP_FIELDNAME") throw error;
        }
      }
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
};
