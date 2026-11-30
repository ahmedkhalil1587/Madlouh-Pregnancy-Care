export const pregnancyFields = `id, patient_name as patientName, medical_record_number as medicalRecordNumber,
  age, doctor_name as doctorName, date_of_birth as dateOfBirth, nationality, blood_type as bloodType, rh_factor as rhFactor, height_cm as heightCm,
  pre_pregnancy_weight_kg as prePregnancyWeightKg, allergies, chronic_diseases as chronicDiseases,
  current_medications as currentMedications, gravida, para, abortions, living_children as livingChildren,
  previous_pregnancy_notes as previousPregnancyNotes, past_surgical_history as pastSurgicalHistory, last_menstrual_period as lastMenstrualPeriod,
  estimated_due_date as estimatedDueDate, edd_ultrasound as eddUltrasound, fetus_count as fetusCount, pregnancy_risk as pregnancyRisk, package_code as packageCode, created_at as createdAt`;

export const visitFields = `id, pregnancy_id as pregnancyId, visit_type as visitType, visit_date as visitDate,
  gestational_week as gestationalWeek, visit_number as visitNumber, b_value as bValue, weight_kg as weightKg, blood_pressure as bloodPressure, pulse, temperature,
  symptoms, fetal_heart_rate as fetalHeartRate, fetal_movement as fetalMovement, fundal_height_cm as fundalHeightCm,
  fetal_presentation as fetalPresentation, ultrasound_summary as ultrasoundSummary, lab_results as labResults,
  assessment, plan, medications, emergency_reason as emergencyReason, emergency_outcome as emergencyOutcome,
  next_visit_date as nextVisitDate, edd_ultrasound as eddUltrasound, created_at as createdAt`;

export const labFields = `id, pregnancy_id as pregnancyId, investigation, examination, result_date as resultDate, created_at as createdAt`;
