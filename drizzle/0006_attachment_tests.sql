-- ربط ملف التحاليل بالتحاليل التي تمت وتاريخ النتائج
ALTER TABLE attachments ADD tests text;
ALTER TABLE attachments ADD result_date text;
