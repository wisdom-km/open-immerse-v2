CREATE TABLE set_egress_consents_v3 (
  vendor_id TEXT NOT NULL,
  capability TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('granted', 'refused')),
  host TEXT NOT NULL,
  sends TEXT NOT NULL,
  answered_at TEXT NOT NULL,
  PRIMARY KEY (vendor_id, capability, host)
);

INSERT INTO set_egress_consents_v3 (
  vendor_id,
  capability,
  decision,
  host,
  sends,
  answered_at
)
SELECT
  vendor_id,
  capability,
  decision,
  host,
  sends,
  answered_at
FROM set_egress_consents;

DROP TABLE set_egress_consents;

ALTER TABLE set_egress_consents_v3 RENAME TO set_egress_consents;
