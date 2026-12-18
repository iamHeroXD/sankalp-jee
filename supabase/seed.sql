-- Sankalp JEE Competitive Focus Platform
-- Seed Data: JEE Subjects, Chapters, Achievements, Challenges, and Configs

-- 1. Platform Configuration (server-controlled weights and XP rules)
INSERT INTO public.platform_configs (key, value)
VALUES
  (
    'ranking_weights',
    '{"focus_activity": 0.40, "daily_consistency": 0.30, "challenge_completion": 0.20, "subject_balance": 0.10}'::jsonb
  ),
  (
    'xp_rules',
    '{"xp_per_minute": 1, "min_session_minutes": 1, "daily_eligible_cap_minutes": 960, "suspicious_session_minutes": 360, "daily_goal_bonus_xp": 40}'::jsonb
  )
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();

-- 2. Subjects
INSERT INTO public.subjects (slug, name, short_code, accent_token, display_order)
VALUES
  ('physics', 'Physics', 'PHY', '#D6A45C', 1),
  ('chemistry', 'Chemistry', 'CHEM', '#8EA99A', 2),
  ('mathematics', 'Mathematics', 'MATH', '#95A7C7', 3)
ON CONFLICT (slug) DO UPDATE
SET name = EXCLUDED.name, short_code = EXCLUDED.short_code, accent_token = EXCLUDED.accent_token, display_order = EXCLUDED.display_order;

-- 3. Physics Chapters
WITH phy AS (SELECT id FROM public.subjects WHERE slug = 'physics')
INSERT INTO public.chapters (subject_id, slug, name, branch, exam_scope, display_order)
SELECT phy.id, c.slug, c.name, NULL, 'Both', c.ord
FROM phy, (VALUES
  ('units-and-measurements', 'Units and Measurements', 1),
  ('kinematics', 'Kinematics', 2),
  ('laws-of-motion', 'Laws of Motion', 3),
  ('work-energy-and-power', 'Work, Energy and Power', 4),
  ('rotational-motion', 'Rotational Motion', 5),
  ('gravitation', 'Gravitation', 6),
  ('properties-of-solids-and-liquids', 'Properties of Solids and Liquids', 7),
  ('thermodynamics', 'Thermodynamics', 8),
  ('oscillations-and-waves', 'Oscillations and Waves', 9),
  ('electrostatics', 'Electrostatics', 10),
  ('current-electricity', 'Current Electricity', 11),
  ('magnetism', 'Magnetism', 12),
  ('electromagnetic-induction', 'Electromagnetic Induction', 13),
  ('alternating-current', 'Alternating Current', 14),
  ('optics', 'Optics', 15),
  ('modern-physics', 'Modern Physics', 16),
  ('semiconductor-electronics', 'Semiconductor Electronics', 17)
) AS c(slug, name, ord)
ON CONFLICT (subject_id, slug) DO UPDATE
SET name = EXCLUDED.name, display_order = EXCLUDED.display_order;

-- 4. Chemistry Chapters (Physical, Organic, Inorganic)
WITH chem AS (SELECT id FROM public.subjects WHERE slug = 'chemistry')
INSERT INTO public.chapters (subject_id, slug, name, branch, exam_scope, display_order)
SELECT chem.id, c.slug, c.name, c.branch, c.scope, c.ord
FROM chem, (VALUES
  -- Physical Chemistry
  ('some-basic-concepts-of-chemistry', 'Some Basic Concepts of Chemistry', 'Physical Chemistry', 'Both', 1),
  ('atomic-structure', 'Atomic Structure', 'Physical Chemistry', 'Both', 2),
  ('chemical-thermodynamics', 'Chemical Thermodynamics', 'Physical Chemistry', 'Both', 3),
  ('solutions', 'Solutions', 'Physical Chemistry', 'Both', 4),
  ('equilibrium', 'Equilibrium', 'Physical Chemistry', 'Both', 5),
  ('redox-and-electrochemistry', 'Redox Reactions and Electrochemistry', 'Physical Chemistry', 'Both', 6),
  ('chemical-kinetics', 'Chemical Kinetics', 'Physical Chemistry', 'Both', 7),
  -- Inorganic Chemistry
  ('classification-and-periodicity', 'Classification of Elements and Periodicity', 'Inorganic Chemistry', 'Both', 8),
  ('chemical-bonding', 'Chemical Bonding and Molecular Structure', 'Inorganic Chemistry', 'Both', 9),
  ('p-block-elements', 'p-Block Elements', 'Inorganic Chemistry', 'Both', 10),
  ('d-and-f-block-elements', 'd and f Block Elements', 'Inorganic Chemistry', 'Both', 11),
  ('coordination-compounds', 'Coordination Compounds', 'Inorganic Chemistry', 'Both', 12),
  -- Organic Chemistry
  ('purification-and-goc', 'General Organic Chemistry & Principles', 'Organic Chemistry', 'Both', 13),
  ('hydrocarbons', 'Hydrocarbons', 'Organic Chemistry', 'Both', 14),
  ('haloalkanes-and-haloarenes', 'Organic Compounds Containing Halogens', 'Organic Chemistry', 'Both', 15),
  ('alcohols-phenols-ethers', 'Alcohols, Phenols and Ethers', 'Organic Chemistry', 'Both', 16),
  ('aldehydes-ketones-carboxylic-acids', 'Aldehydes, Ketones and Carboxylic Acids', 'Organic Chemistry', 'Both', 17),
  ('amines-and-biomolecules', 'Amines and Biomolecules', 'Organic Chemistry', 'Both', 18)
) AS c(slug, name, branch, scope, ord)
ON CONFLICT (subject_id, slug) DO UPDATE
SET name = EXCLUDED.name, branch = EXCLUDED.branch, display_order = EXCLUDED.display_order;

-- 5. Mathematics Chapters
WITH math AS (SELECT id FROM public.subjects WHERE slug = 'mathematics')
INSERT INTO public.chapters (subject_id, slug, name, branch, exam_scope, display_order)
SELECT math.id, c.slug, c.name, NULL, 'Both', c.ord
FROM math, (VALUES
  ('sets-and-functions', 'Sets and Functions', 1),
  ('complex-numbers', 'Complex Numbers', 2),
  ('matrices-and-determinants', 'Matrices and Determinants', 3),
  ('permutations-and-combinations', 'Permutations and Combinations', 4),
  ('binomial-theorem', 'Binomial Theorem', 5),
  ('sequences-and-series', 'Sequences and Series', 6),
  ('coordinate-geometry', 'Coordinate Geometry', 7),
  ('limits-and-derivatives', 'Limits and Derivatives', 8),
  ('integral-calculus', 'Integral Calculus', 9),
  ('differential-equations', 'Differential Equations', 10),
  ('vectors-and-3d-geometry', 'Vectors and 3D Geometry', 11),
  ('probability', 'Probability', 12),
  ('statistics', 'Statistics', 13),
  ('trigonometry', 'Trigonometry', 14)
) AS c(slug, name, ord)
ON CONFLICT (subject_id, slug) DO UPDATE
SET name = EXCLUDED.name, display_order = EXCLUDED.display_order;

-- 6. Achievements
INSERT INTO public.achievements (slug, title, description, icon_name, criteria_type, criteria_value, xp_reward, display_order)
VALUES
  ('first-session', 'First Session', 'Complete your very first validated focus session.', 'Flame', 'total_sessions', 1, 25, 1),
  ('first-5-sessions', 'First 5 Sessions', 'Build momentum with 5 completed focus sessions.', 'Layers', 'total_sessions', 5, 60, 2),
  ('consistent-aspirant', 'Consistent Aspirant', 'Maintain a 7-day daily preparation streak.', 'CalendarCheck', 'streak_days', 7, 150, 3),
  ('physics-explorer', 'Physics Explorer', 'Accumulate 300 validated minutes in Physics.', 'Atom', 'physics_minutes', 300, 120, 4),
  ('chemistry-specialist', 'Chemistry Specialist', 'Accumulate 300 validated minutes in Chemistry.', 'FlaskConical', 'chemistry_minutes', 300, 120, 5),
  ('mathematics-master', 'Mathematics Master', 'Accumulate 300 validated minutes in Mathematics.', 'Sigma', 'mathematics_minutes', 300, 120, 6),
  ('weekly-champion', 'Weekly Champion', 'Complete 1,000+ validated focus minutes overall.', 'Trophy', 'total_minutes', 1000, 200, 7),
  ('challenge-conqueror', 'Challenge Conqueror', 'Complete 5 daily or weekly challenges.', 'Target', 'completed_challenges', 5, 175, 8)
ON CONFLICT (slug) DO UPDATE
SET title = EXCLUDED.title, description = EXCLUDED.description, criteria_type = EXCLUDED.criteria_type, criteria_value = EXCLUDED.criteria_value, xp_reward = EXCLUDED.xp_reward;

-- 7. Active Daily & Weekly Challenges (long-running recurring definitions tracked per period_key)
INSERT INTO public.challenges (slug, title, description, challenge_type, metric_type, subject_slug, activity_type, goal_value, xp_reward, start_date, end_date)
VALUES
  ('daily-physics-sprint', 'Physics Double Session', 'Complete 2 validated Physics focus sessions today.', 'daily', 'subject_sessions', 'physics', NULL, 2, 75, '2025-01-01', '2035-12-31'),
  ('daily-chemistry-revision', 'Chemistry Revision Block', 'Complete a Chemistry revision session today.', 'daily', 'subject_sessions', 'chemistry', 'Revision', 1, 60, '2025-01-01', '2035-12-31'),
  ('daily-math-practice', 'Mathematics Problem Drill', 'Complete 45 minutes of Mathematics today.', 'daily', 'subject_minutes', 'mathematics', NULL, 45, 80, '2025-01-01', '2035-12-31'),
  ('daily-personal-target', 'Personal Daily Goal', 'Reach your configured daily focus target today.', 'daily', 'daily_goal_met', NULL, NULL, 1, 100, '2025-01-01', '2035-12-31'),
  ('weekly-10-sessions', 'Ten-Session Cadence', 'Complete 10 validated focus sessions this week.', 'weekly', 'total_sessions', NULL, NULL, 10, 200, '2025-01-01', '2035-12-31'),
  ('weekly-pcm-trifecta', 'PCM Balance', 'Study Physics, Chemistry, and Mathematics this week.', 'weekly', 'all_subjects_studied', NULL, NULL, 3, 220, '2025-01-01', '2035-12-31'),
  ('weekly-5-day-streak', 'Five-Day Discipline', 'Log validated focus sessions on 5 distinct days this week.', 'weekly', 'active_days', NULL, NULL, 5, 250, '2025-01-01', '2035-12-31')
ON CONFLICT (slug) DO UPDATE
SET title = EXCLUDED.title, description = EXCLUDED.description, goal_value = EXCLUDED.goal_value, xp_reward = EXCLUDED.xp_reward;
