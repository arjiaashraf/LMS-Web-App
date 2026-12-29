// Nayi features ki tables. Server start hone par khud ban jati hain.
const STATEMENTS = [
  // Fee lock aur finance: code in ko use karta hai, is liye na hon to ban jayen.
  "ALTER TABLE users ADD COLUMN lms_locked TINYINT NOT NULL DEFAULT 0",
  "ALTER TABLE users ADD COLUMN lms_lock_reason VARCHAR(255) NULL",
  "ALTER TABLE users ADD COLUMN lms_locked_at DATETIME NULL",
  `CREATE TABLE IF NOT EXISTS finance_settings (
    id INT PRIMARY KEY, auto_lock_enabled TINYINT NOT NULL DEFAULT 0,
    institute_timezone VARCHAR(64) DEFAULT 'Asia/Karachi', default_due_time VARCHAR(8) DEFAULT '23:59:59',
    reminder_days_before VARCHAR(50) DEFAULT '3,1')`,
  "INSERT IGNORE INTO finance_settings (id) VALUES (1)",
  `CREATE TABLE IF NOT EXISTS finance_audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY, student_id INT NULL, invoice_id INT NULL, actor_id INT NULL,
    action VARCHAR(50) NOT NULL, reason VARCHAR(500) NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
  "ALTER TABLE users ADD COLUMN timezone VARCHAR(64) NULL",
  "ALTER TABLE users ADD COLUMN staff_role VARCHAR(20) NULL",
  `CREATE TABLE IF NOT EXISTS reminder_log (
    kind VARCHAR(30) NOT NULL, ref VARCHAR(120) NOT NULL,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (kind, ref))`,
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
  `CREATE TABLE IF NOT EXISTS contact_messages (
    id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL, email VARCHAR(150) NOT NULL,
    message VARCHAR(2000) NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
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
  "ALTER TABLE certificates ADD COLUMN gender VARCHAR(6) NULL",
  "ALTER TABLE certificates ADD COLUMN reg_no VARCHAR(30) NULL",
  "ALTER TABLE certificates ADD COLUMN photo MEDIUMTEXT NULL",
  "ALTER TABLE trial_requests ADD COLUMN grade VARCHAR(40) NULL",
  "ALTER TABLE trial_requests ADD COLUMN gender VARCHAR(10) NULL",
  "ALTER TABLE trial_requests ADD COLUMN state VARCHAR(60) NULL",
  "ALTER TABLE trial_requests ADD COLUMN city VARCHAR(60) NULL",
  "ALTER TABLE trial_requests ADD COLUMN parent_name VARCHAR(100) NULL",
  "ALTER TABLE trial_requests ADD COLUMN student_email VARCHAR(150) NULL",
  "ALTER TABLE trial_requests ADD COLUMN student_phone VARCHAR(30) NULL",
  "ALTER TABLE trial_requests ADD COLUMN is_adult TINYINT NULL",
  "ALTER TABLE users ADD COLUMN parent_name VARCHAR(100) NULL",
  "ALTER TABLE users ADD COLUMN parent_email VARCHAR(150) NULL",
  "ALTER TABLE users ADD COLUMN parent_phone VARCHAR(30) NULL",
  "ALTER TABLE users ADD COLUMN age INT NULL",
  "ALTER TABLE users ADD COLUMN grade VARCHAR(40) NULL",
  "ALTER TABLE users ADD COLUMN gender VARCHAR(10) NULL",
  "ALTER TABLE users ADD COLUMN state VARCHAR(60) NULL",
  "ALTER TABLE users ADD COLUMN city VARCHAR(60) NULL",
  `CREATE TABLE IF NOT EXISTS class_plans (
    id INT AUTO_INCREMENT PRIMARY KEY, student_id INT NOT NULL, teacher_id INT NOT NULL, course_id INT NOT NULL,
    days VARCHAR(20) NOT NULL, start_time VARCHAR(8) NOT NULL, duration INT NOT NULL, meeting_link VARCHAR(500) NULL,
    start_date DATE NOT NULL, end_date DATE NOT NULL, active TINYINT NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS class_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY, plan_id INT NULL, student_id INT NOT NULL, teacher_id INT NOT NULL,
    course_id INT NOT NULL, course_type VARCHAR(10) NOT NULL, session_date DATE NOT NULL, start_time VARCHAR(8) NOT NULL,
    duration INT NOT NULL, meeting_link VARCHAR(500) NULL, status VARCHAR(20) NOT NULL DEFAULT 'Pending',
    actual_minutes INT NULL, lesson VARCHAR(300) NULL, progress VARCHAR(300) NULL, homework VARCHAR(500) NULL,
    remarks VARCHAR(500) NULL, replacement_of INT NULL, created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY by_date (session_date), KEY by_student (student_id), KEY by_teacher (teacher_id))`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id INT AUTO_INCREMENT PRIMARY KEY, category VARCHAR(80) NULL, description VARCHAR(500) NULL,
    amount DECIMAL(12,2) NOT NULL, currency VARCHAR(5) NOT NULL DEFAULT 'PKR', payment_date DATE NOT NULL,
    payment_method VARCHAR(40) NULL, created_by INT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
  "ALTER TABLE expenses ADD COLUMN category VARCHAR(80) NULL",
  "ALTER TABLE expenses ADD COLUMN description VARCHAR(500) NULL",
  "ALTER TABLE expenses ADD COLUMN payment_method VARCHAR(40) NULL",
  "ALTER TABLE expenses ADD COLUMN created_by INT NULL",
];

// Purane Attendance module ke liye: lesson, duration aur Leave/Holiday status.
// Ye na chalein to sirf log hota hai, baqi LMS band nahi hota.
const OPTIONAL = [
  "ALTER TABLE courses ADD COLUMN deleted_at DATETIME NULL",
  // Testing ke 4 courses hata do (soft delete; id aur title dono milein tab hi)
  `UPDATE courses SET deleted_at = NOW(), status = 'Draft' WHERE deleted_at IS NULL AND (
     (id = 210010 AND title = 'temp') OR (id = 180010 AND title = 'temporary') OR
     (id = 150010 AND title = 'Math') OR (id = 120010 AND title = 'Tajweed Of Holy Quran Course'))`,
  "ALTER TABLE class_schedules ADD COLUMN lesson_topic VARCHAR(255) NULL",
  "ALTER TABLE attendance_records ADD COLUMN lesson_topic VARCHAR(255) NULL",
  "ALTER TABLE attendance_records ADD COLUMN actual_minutes INT NULL",
  "ALTER TABLE attendance_records MODIFY COLUMN status VARCHAR(20) NOT NULL",
];

let ready = null;

module.exports = function ensureSchema(query) {
  if (!ready) {
    ready = (async () => {
      let failed = null;
      for (const sql of STATEMENTS) {
        try {
          await query(sql);
        } catch (error) {
          if (error.code !== "ER_DUP_FIELDNAME") {
            console.error("Schema statement failed:", error.message);
            failed = error;
          }
        }
      }
      for (const sql of OPTIONAL) {
        try {
          await query(sql);
        } catch (error) {
          if (error.code !== "ER_DUP_FIELDNAME") console.error("Optional schema change skipped:", error.message);
        }
      }
      if (failed) throw failed;
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
};
