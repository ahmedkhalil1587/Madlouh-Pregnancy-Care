-- موعد الولادة حسب السونار (بجانب الموعد حسب الدورة) + مرفقات التحاليل
ALTER TABLE pregnancies ADD edd_ultrasound text;
ALTER TABLE visits ADD edd_ultrasound text;
CREATE TABLE IF NOT EXISTS attachments (id integer PRIMARY KEY AUTOINCREMENT NOT NULL, pregnancy_id integer NOT NULL, visit_id integer, filename text NOT NULL, content_type text NOT NULL, size integer NOT NULL, r2_key text NOT NULL, created_by text NOT NULL, created_at text NOT NULL);
CREATE INDEX IF NOT EXISTS idx_attachments_pregnancy ON attachments (pregnancy_id);
