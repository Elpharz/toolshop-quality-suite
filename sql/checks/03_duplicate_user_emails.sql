-- Emails must be unique ignoring case and surrounding spaces (the DB index is exact-match only).
-- Returns violating rows; zero rows = pass.
SELECT LOWER(TRIM(email)) AS email_normalised, COUNT(*) AS accounts
FROM users
GROUP BY LOWER(TRIM(email))
HAVING COUNT(*) > 1;
