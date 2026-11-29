-- Mature 48-hour cohorts only. This site sells in USD. Missing fee data is unknown.
WITH exposed AS (
 SELECT user_id,created_at,json_extract(detail,'$.variant') AS arm
 FROM user_event WHERE kind='catalog_support_exposure' AND created_at <= (unixepoch()-48*3600)*1000
), visitor AS (
 SELECT e.arm,e.user_id,count(o.order_no) AS orders,
 sum(COALESCE(o.payment_amount,0)-COALESCE(o.refund_amount,0)) AS cents
 FROM exposed e LEFT JOIN "order" o ON o.user_id=e.user_id AND o.payment_environment='prod'
 AND upper(o.payment_currency)='USD' AND o.paid_at BETWEEN e.created_at AND e.created_at+48*3600000
 GROUP BY e.arm,e.user_id
)
SELECT arm,count(*) AS exposed_accounts,sum(orders>0) AS buyers,sum(orders) AS orders,
 round(sum(cents)/100.0/count(*),4) AS usd_per_exposed_after_refunds_before_fees
FROM visitor GROUP BY arm;
