CREATE OR REPLACE FUNCTION get_proposals(
  p_is_package BOOLEAN DEFAULT NULL,
  p_parent_id UUID DEFAULT NULL,
  p_is_reservation BOOLEAN DEFAULT NULL
)
RETURNS SETOF JSONB
LANGUAGE sql
STABLE
AS $$
  SELECT (get_proposal_by_id(p.id, FALSE, FALSE) - 'payments')
    || jsonb_build_object(
      'totalPayment', COALESCE((
        SELECT SUM(pay.payment)
        FROM payments pay
        WHERE pay.proposal_id = p.id
      ), 0),
      'specialBadge', CASE
        WHEN badge.has_hotel THEN
          CASE
            WHEN badge.hotel_nights IS NULL THEN 'hotel'
            WHEN badge.hotel_nights = 1 THEN '1 noche de hotel'
            ELSE badge.hotel_nights || ' noches de hotel'
          END || CASE WHEN badge.has_tickets THEN ' + ticket(s)' ELSE '' END
        WHEN badge.has_tickets THEN 'ticket(s)'
      END
    )
  FROM proposals p
  LEFT JOIN catalog status_catalog ON status_catalog.id = p.status_id
  CROSS JOIN LATERAL (
    SELECT
      BOOL_OR(LOWER(TRIM(pt.name)) = 'hoteles') AS has_hotel,
      MAX(pp.to_date - pp.from_date) FILTER (
        WHERE LOWER(TRIM(pt.name)) = 'hoteles' AND pp.to_date >= pp.from_date
      ) AS hotel_nights,
      BOOL_OR(LOWER(TRIM(pt.name)) = 'tickets') AS has_tickets
    FROM proposal_products pp
    JOIN products pr ON pr.id = pp.product_id
    JOIN product_types pt ON pt.id = pr.product_type_id
    WHERE pp.proposal_id = p.id
  ) badge
  WHERE (p_is_package IS NULL OR p.is_package = p_is_package)
    AND (p_parent_id IS NULL OR p.parent_id = p_parent_id)
    AND (
      p_is_reservation IS NULL
      OR p_is_reservation = (
        p.parent_id IS NOT NULL
        OR COALESCE(
          LOWER(TRIM(status_catalog.label)) IN ('reservado', 'terminado'),
          FALSE
        )
        OR EXISTS (
          SELECT 1
          FROM payments pay
          WHERE pay.proposal_id = p.id
            AND pay.payment <> 0
        )
      )
    )
  ORDER BY p.created_at DESC;
$$;
