-- 0008: automatic daily attendance closure and national holiday calendar.
CREATE TABLE IF NOT EXISTS attendance_national_holidays (
  holiday_date TEXT PRIMARY KEY,
  holiday_name TEXT NOT NULL,
  holiday_year INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS attendance_session_closures (
  session_date TEXT PRIMARY KEY,
  result TEXT NOT NULL CHECK(result IN ('closed','holiday')),
  processed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO attendance_national_holidays (holiday_date, holiday_name, holiday_year) VALUES
  ('2026-01-01', 'Tahun Baru Masehi', 2026),
  ('2026-01-16', 'Isra Mikraj Nabi Muhammad SAW', 2026),
  ('2026-02-17', 'Tahun Baru Imlek 2577 Kongzili', 2026),
  ('2026-03-19', 'Hari Suci Nyepi', 2026),
  ('2026-03-21', 'Idulfitri 1447 Hijriah', 2026),
  ('2026-03-22', 'Idulfitri 1447 Hijriah', 2026),
  ('2026-04-03', 'Wafat Yesus Kristus', 2026),
  ('2026-04-05', 'Kebangkitan Yesus Kristus (Paskah)', 2026),
  ('2026-05-01', 'Hari Buruh Internasional', 2026),
  ('2026-05-14', 'Kenaikan Yesus Kristus', 2026),
  ('2026-05-27', 'Iduladha 1447 Hijriah', 2026),
  ('2026-05-31', 'Hari Raya Waisak 2570 BE', 2026),
  ('2026-06-01', 'Hari Lahir Pancasila', 2026),
  ('2026-06-16', '1 Muharam 1448 Hijriah', 2026),
  ('2026-08-17', 'Proklamasi Kemerdekaan RI', 2026),
  ('2026-08-25', 'Maulid Nabi Muhammad SAW', 2026),
  ('2026-12-25', 'Kelahiran Yesus Kristus (Natal)', 2026),
  ('2027-01-01', 'Tahun Baru Masehi', 2027),
  ('2027-01-05', 'Isra Mikraj Nabi Muhammad SAW 1448 Hijriah', 2027),
  ('2027-02-06', 'Tahun Baru Imlek 2578 Kongzili', 2027),
  ('2027-03-08', 'Hari Suci Nyepi', 2027),
  ('2027-03-10', 'Idulfitri 1448 Hijriah', 2027),
  ('2027-03-11', 'Idulfitri 1448 Hijriah', 2027),
  ('2027-03-26', 'Wafat Yesus Kristus', 2027),
  ('2027-03-28', 'Kebangkitan Yesus Kristus (Paskah)', 2027),
  ('2027-05-01', 'Hari Buruh Internasional', 2027),
  ('2027-05-06', 'Kenaikan Yesus Kristus', 2027),
  ('2027-05-17', 'Iduladha 1448 Hijriah', 2027),
  ('2027-05-20', 'Hari Raya Waisak 2571 BE', 2027),
  ('2027-06-01', 'Hari Lahir Pancasila', 2027),
  ('2027-06-06', '1 Muharam 1449 Hijriah', 2027),
  ('2027-08-15', 'Maulid Nabi Muhammad SAW', 2027),
  ('2027-08-17', 'Proklamasi Kemerdekaan RI', 2027),
  ('2027-12-25', 'Kelahiran Yesus Kristus (Natal)', 2027),
  ('2027-12-26', 'Isra Mikraj Nabi Muhammad SAW 1449 Hijriah', 2027);
