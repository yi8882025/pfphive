-- Turso/SQLite. Rolling registration cohorts, outcomes observed up to query time.
-- Counts are accounts. No email addresses or individual domains leave the database.
WITH windows(days) AS (VALUES(14),(30),(45)),
accounts AS (
 SELECT u.id, u.created_at, u.email_verified, lower(substr(u.email,instr(u.email,'@')+1)) AS domain
 FROM user u
 WHERE u.created_at >= (unixepoch()-45*86400)*1000
 AND lower(u.email) NOT LIKE 'e2e+%' AND lower(u.email) NOT LIKE '%@example.%'
 AND lower(u.email) NOT LIKE '%@ghostmannequintool.com'
 AND lower(u.utm_source) NOT IN ('qa','plausible-check')
), outcomes AS (
 SELECT a.*, CASE WHEN domain IN ('gmail.com','googlemail.com') THEN 'gmail'
 WHEN domain IN ('outlook.com','hotmail.com','live.com','msn.com','icloud.com','me.com','mac.com','yahoo.com','yahoo.co.uk','yahoo.fr','yahoo.co.jp','aol.com','proton.me','protonmail.com','gmx.de','gmx.net','web.de','qq.com','163.com','126.com','mail.ru','yandex.ru','yandex.com','naver.com','hanmail.net') THEN 'known_personal'
 ELSE 'unclassified_domain' END AS segment,
 EXISTS(SELECT 1 FROM ai_task t WHERE t.user_id=a.id AND t.status='success' AND t.scene LIKE 'apparel-%') AS generated,
 EXISTS(SELECT 1 FROM user_event e WHERE e.user_id=a.id AND e.kind='download') AS downloaded,
 (SELECT count(*) FROM "order" o WHERE o.user_id=a.id AND o.payment_environment='prod' AND o.paid_at IS NOT NULL) AS payments,
 EXISTS(SELECT 1 FROM "order" o WHERE o.user_id=a.id AND o.payment_environment='prod') AS checkout
 FROM accounts a
)
SELECT days,segment,count(*) AS registered,sum(email_verified) AS verified,sum(generated) AS first_result,
 sum(checkout) AS checkout,sum(payments>0) AS paid,sum(downloaded) AS downloaded,sum(payments>1) AS repeat_paid
FROM outcomes JOIN windows ON created_at >= (unixepoch()-days*86400)*1000
GROUP BY days,segment ORDER BY days,segment;
